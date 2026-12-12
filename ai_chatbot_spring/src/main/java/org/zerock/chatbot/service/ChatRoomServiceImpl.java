package org.zerock.chatbot.service;

import com.querydsl.core.BooleanBuilder;
import lombok.RequiredArgsConstructor;
import lombok.extern.log4j.Log4j2;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.zerock.chatbot.dto.ChatRoomDTO;
import org.zerock.chatbot.dto.PageRequestDTO;
import org.zerock.chatbot.dto.PageResultDTO;
import org.zerock.chatbot.entity.*;
import org.zerock.chatbot.repository.ChatMessageRepository;
import org.zerock.chatbot.repository.ChatRoomRepository;
import org.zerock.chatbot.repository.MemberRepository;

import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Log4j2
public class ChatRoomServiceImpl implements ChatRoomService {

    private final ChatRoomRepository repository;
    private final ChatMessageRepository messageRepository;
    private final MemberRepository memberRepository;
    private final OpenAiClient openAiClient;
    private final PromptFactory promptFactory;

    @Transactional
    @Override
    public Long register(ChatRoomDTO dto) {
        log.info(dto);

        // 처음 사용하는 이메일이면 회원을 자동 등록
        String email = dto.getWriterEmail();
        if (!memberRepository.existsById(email)) {
            memberRepository.save(Member.builder()
                    .email(email)
                    .name(email.contains("@") ? email.substring(0, email.indexOf('@')) : email)
                    .build());
        }
        if (dto.getTitle() == null || dto.getTitle().isBlank()) {
            dto.setTitle("새 대화");
        }

        ChatRoom room = dtoToEntity(dto);
        repository.save(room);
        return room.getRno();
    }

    @Override
    public PageResultDTO<ChatRoomDTO, ChatRoom> getList(PageRequestDTO requestDTO) {

        BooleanBuilder predicate = getSearch(requestDTO); // QueryDSL 동적 검색 조건
        Page<ChatRoom> result = repository.findAll(predicate, requestDTO.getPageable(Sort.by("rno").descending()));

        return new PageResultDTO<>(result,
                room -> entityToDTO(room, room.getWriter(), messageRepository.countByRoom(room)));
    }

    // 검색 조건 : type 에 t(제목), w(작성자), p(페르소나) 를 조합
    private BooleanBuilder getSearch(PageRequestDTO requestDTO) {
        String type = requestDTO.getType();
        String keyword = requestDTO.getKeyword();

        BooleanBuilder builder = new BooleanBuilder();
        QChatRoom qRoom = QChatRoom.chatRoom;
        builder.and(qRoom.rno.gt(0L));

        if (type == null || type.isBlank() || keyword == null || keyword.isBlank()) {
            return builder;
        }

        BooleanBuilder condition = new BooleanBuilder();
        if (type.contains("t")) condition.or(qRoom.title.contains(keyword));
        if (type.contains("w")) {
            condition.or(qRoom.writer.email.contains(keyword));
            condition.or(qRoom.writer.name.contains(keyword));
        }
        if (type.contains("p")) {
            List<Persona> matched = Arrays.stream(Persona.values())
                    .filter(p -> p.getLabel().contains(keyword))
                    .collect(Collectors.toList());
            if (!matched.isEmpty()) condition.or(qRoom.persona.in(matched));
        }
        builder.and(condition);
        return builder;
    }

    @Override
    public ChatRoomDTO get(Long rno) {
        Object result = repository.getRoomWithWriter(rno);
        if (result == null) {
            throw new NoSuchElementException("대화방이 없습니다: " + rno);
        }
        Object[] arr = (Object[]) result;
        ChatRoomDTO dto = entityToDTO((ChatRoom) arr[0], (Member) arr[1], (Long) arr[2]);
        dto.setTotalTokens(messageRepository.sumTokens(rno));
        return dto;
    }

    @Transactional
    @Override
    public void modify(ChatRoomDTO dto) {
        ChatRoom room = repository.getReferenceById(dto.getRno());
        room.changeTitle(dto.getTitle());
        if (dto.getPersona() != null) {
            room.changePersona(Persona.valueOf(dto.getPersona()));
        }
        repository.save(room);
    }

    @Transactional
    @Override
    public void remove(Long rno) {
        messageRepository.deleteByRno(rno); // 메시지 먼저 삭제 (FK)
        repository.deleteById(rno);
    }

    @Transactional
    @Override
    public String summarize(Long rno) {
        ChatRoom room = repository.findById(rno).orElseThrow();
        List<ChatMessage> messages = messageRepository.getMessagesByRoomOrderByMno(room);

        String summary;
        if (messages.isEmpty()) {
            summary = "아직 대화 내용이 없습니다.";
        } else {
            List<Map<String, Object>> req = List.of(
                    Map.of("role", "system", "content", promptFactory.summaryInstruction()),
                    Map.of("role", "user", "content", promptFactory.conversationText(messages)));
            summary = openAiClient.chat(req, 0.3).getContent().trim();
        }
        room.changeSummary(summary);
        repository.save(room);
        return summary;
    }
}
