package org.zerock.chatbot.service;

import org.zerock.chatbot.dto.ChatMessageDTO;
import org.zerock.chatbot.dto.ChatRequestDTO;
import org.zerock.chatbot.dto.ChatResponseDTO;
import org.zerock.chatbot.entity.ChatMessage;

import java.util.List;

public interface ChatService {

    List<ChatMessageDTO> getMessages(Long rno);

    // 질문 저장 -> LLM 호출(메모리 포함) -> 답변 저장
    ChatResponseDTO send(Long rno, ChatRequestDTO request);

    void feedback(Long mno, int value);

    void remove(Long mno);

    default ChatMessageDTO entityToDTO(ChatMessage m) {
        return ChatMessageDTO.builder()
                .mno(m.getMno())
                .rno(m.getRoom() == null ? null : m.getRoom().getRno())
                .role(m.getRole().apiName())
                .content(m.getContent())
                .imageUrl(m.getImageUrl())
                .imageName(m.getImageName())
                .feedback(m.getFeedback())
                .tokens(m.getTokens())
                .regDate(m.getRegDate())
                .build();
    }
}
