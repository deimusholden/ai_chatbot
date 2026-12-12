package org.zerock.chatbot.service;

import com.fasterxml.jackson.databind.JsonNode;
import lombok.RequiredArgsConstructor;
import lombok.extern.log4j.Log4j2;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.zerock.chatbot.dto.ChatMessageDTO;
import org.zerock.chatbot.dto.ChatRequestDTO;
import org.zerock.chatbot.dto.ChatResponseDTO;
import org.zerock.chatbot.entity.ChatMessage;
import org.zerock.chatbot.entity.ChatRoom;
import org.zerock.chatbot.entity.MessageRole;
import org.zerock.chatbot.entity.Persona;
import org.zerock.chatbot.repository.ChatMessageRepository;
import org.zerock.chatbot.repository.ChatRoomRepository;

import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Log4j2
public class ChatServiceImpl implements ChatService {

    private final ChatRoomRepository roomRepository;
    private final ChatMessageRepository messageRepository;
    private final OpenAiClient openAiClient;
    private final PromptFactory promptFactory;
    private final ImageStorage imageStorage;

    @Value("${chat.memory-size:10}")
    private int memorySize;

    @Override
    public List<ChatMessageDTO> getMessages(Long rno) {
        ChatRoom room = ChatRoom.builder().rno(rno).build();
        return messageRepository.getMessagesByRoomOrderByMno(room).stream()
                .map(this::entityToDTO)
                .collect(Collectors.toList());
    }

    // AI 호출이 실패하면 예외로 전체가 롤백되어 질문도 저장되지 않는다
    @Transactional
    @Override
    public ChatResponseDTO send(Long rno, ChatRequestDTO request) {

        ChatRoom room = roomRepository.findById(rno).orElseThrow();
        String text = request.getMessage() == null ? "" : request.getMessage().trim();
        String image = blankToNull(request.getImageData());
        if (text.isEmpty() && image != null) {
            text = "이 이미지에 무엇이 있는지 자세히 설명해줘.";
        }
        if (text.isEmpty()) {
            throw new IllegalArgumentException("메시지를 입력하세요.");
        }

        // 1) [대화 메모리] 이번 질문 이전의 최근 대화 N개
        List<ChatMessage> history = new ArrayList<>(
                messageRepository.findRecent(rno, PageRequest.of(0, memorySize)));
        Collections.reverse(history); // 오래된 순서로
        boolean firstMessage = history.isEmpty();

        // 2) 프롬프트 구성 : system(페르소나 + 공통 규칙) + 메모리 + 이번 질문
        Persona persona = room.getPersona() == null ? Persona.TUTOR : room.getPersona();
        List<Map<String, Object>> messages = new ArrayList<>();
        messages.add(Map.of("role", "system", "content", promptFactory.systemPrompt(persona)));
        for (ChatMessage h : history) {
            // 이전 대화의 이미지는 저해상도(low)로 보내 토큰을 절약
            messages.add(toApiMessage(h.getRole(), h.getContent(), imageStorage.readAsDataUrl(h.getImageUrl()), "low"));
        }
        // [영어 회화] 언어는 코드로 판정해 이번 질문 바로 앞에 지시문으로 넣는다
        boolean englishTeacher = persona == Persona.ENGLISH;
        boolean english = englishTeacher && promptFactory.isEnglish(text);
        if (englishTeacher) {
            messages.add(Map.of("role", "system", "content", promptFactory.englishTurnInstruction(english)));
        }
        messages.add(toApiMessage(MessageRole.USER, text, image, "auto"));

        // 3) LLM 호출이 성공한 뒤에 질문(이미지는 파일로 저장)과 답변을 저장
        AiResult result = openAiClient.chat(messages, persona.getTemperature());
        String content = (englishTeacher && !english)
                ? promptFactory.removeCorrection(result.getContent())   // 한국어 질문엔 교정 섹션 제거
                : result.getContent();
        String imageUrl = image == null ? null : imageStorage.save(image, System.currentTimeMillis());
        ChatMessage question = messageRepository.save(ChatMessage.builder()
                .room(room).role(MessageRole.USER).content(text)
                .imageUrl(imageUrl).imageName(imageUrl == null ? null : imageName(request, imageUrl)).build());
        ChatMessage answer = messageRepository.save(ChatMessage.builder()
                .room(room).role(MessageRole.ASSISTANT)
                .content(content).tokens(result.getTokens()).build());

        // 4) [추가 기능] 후속 질문 추천 + (첫 질문이면) 대화방 제목 자동 생성
        List<String> suggestions = new ArrayList<>();
        String newTitle = null;
        JsonNode json = openAiClient.chatJson(
                promptFactory.followUpInstruction(firstMessage, englishTeacher),
                promptFactory.followUpInput(text, image != null, content));
        if (json != null) {
            json.path("suggestions").forEach(n -> suggestions.add(n.asText()));
            if (firstMessage && json.hasNonNull("title")) newTitle = json.get("title").asText().trim();
        }
        if (newTitle != null && !newTitle.isBlank()) {
            room.changeTitle(newTitle);
            roomRepository.save(room);
        }

        return ChatResponseDTO.builder()
                .question(entityToDTO(question))
                .answer(entityToDTO(answer))
                .suggestions(suggestions)
                .title(newTitle)
                .build();
    }

    // [멀티모달] 이미지가 있으면 content 를 [text, image_url] 배열로 보낸다
    private Map<String, Object> toApiMessage(MessageRole role, String text, String image, String detail) {
        if (image == null || role != MessageRole.USER) {
            return Map.of("role", role.apiName(), "content", text == null ? "" : text);
        }
        List<Map<String, Object>> content = List.of(
                Map.of("type", "text", "text", text),
                Map.of("type", "image_url", "image_url", Map.of("url", image, "detail", detail)));
        return Map.of("role", role.apiName(), "content", content);
    }

    @Transactional
    @Override
    public void feedback(Long mno, int value) {
        ChatMessage message = messageRepository.findById(mno).orElseThrow();
        message.changeFeedback(Integer.signum(value));
        messageRepository.save(message);
    }

    @Override
    public void remove(Long mno) {
        messageRepository.deleteById(mno);
    }

    // 업로드한 원본 파일명 (경로 문자 제거), 없으면 저장된 파일명
    private String imageName(ChatRequestDTO request, String imageUrl) {
        String name = request.getImageName() == null ? "" : request.getImageName().replaceAll("[\\\\/:*?\"<>|]", "").trim();
        if (name.isEmpty()) name = imageUrl.substring(imageUrl.lastIndexOf('/') + 1);
        return name.length() > 100 ? name.substring(0, 100) : name;
    }

    private String blankToNull(String s) {
        return (s == null || s.isBlank()) ? null : s;
    }
}
