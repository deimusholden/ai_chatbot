package org.zerock.chatbot.service;

import org.zerock.chatbot.dto.ChatRoomDTO;
import org.zerock.chatbot.dto.PageRequestDTO;
import org.zerock.chatbot.dto.PageResultDTO;
import org.zerock.chatbot.entity.ChatRoom;
import org.zerock.chatbot.entity.Member;
import org.zerock.chatbot.entity.Persona;

public interface ChatRoomService {

    Long register(ChatRoomDTO dto);

    PageResultDTO<ChatRoomDTO, ChatRoom> getList(PageRequestDTO requestDTO);

    ChatRoomDTO get(Long rno);

    void modify(ChatRoomDTO dto);

    void remove(Long rno);

    // [추가 기능] 대화 내용을 AI 로 3줄 요약해서 저장
    String summarize(Long rno);

    default ChatRoom dtoToEntity(ChatRoomDTO dto) {

        Member member = Member.builder().email(dto.getWriterEmail()).build();

        return ChatRoom.builder()
                .rno(dto.getRno())
                .title(dto.getTitle())
                .persona(dto.getPersona() == null ? Persona.TUTOR : Persona.valueOf(dto.getPersona()))
                .writer(member)
                .build();
    }

    default ChatRoomDTO entityToDTO(ChatRoom room, Member member, Long messageCount) {

        Persona persona = room.getPersona() == null ? Persona.TUTOR : room.getPersona();

        return ChatRoomDTO.builder()
                .rno(room.getRno())
                .title(room.getTitle())
                .persona(persona.name())
                .personaLabel(persona.getLabel())
                .personaIcon(persona.getIcon())
                .summary(room.getSummary())
                .regDate(room.getRegDate())
                .modDate(room.getModDate())
                .writerEmail(member == null ? null : member.getEmail())
                .writerName(member == null ? null : member.getName())
                .messageCount(messageCount == null ? 0 : messageCount.intValue())
                .build();
    }
}
