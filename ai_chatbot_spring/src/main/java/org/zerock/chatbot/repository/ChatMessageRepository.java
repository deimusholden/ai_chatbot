package org.zerock.chatbot.repository;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.zerock.chatbot.entity.ChatMessage;
import org.zerock.chatbot.entity.ChatRoom;

import java.util.List;

public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {

    // 대화방의 전체 메시지 (화면 출력용)
    List<ChatMessage> getMessagesByRoomOrderByMno(ChatRoom room);

    // [대화 메모리] 최근 메시지 N개 (최신순으로 가져와서 서비스에서 뒤집음)
    @Query("select m from ChatMessage m where m.room.rno = :rno order by m.mno desc")
    List<ChatMessage> findRecent(@Param("rno") Long rno, Pageable pageable);

    long countByRoom(ChatRoom room);

    @Query("select coalesce(sum(m.tokens), 0) from ChatMessage m where m.room.rno = :rno")
    long sumTokens(@Param("rno") Long rno);

    @Modifying
    @Query("delete from ChatMessage m where m.room.rno = :rno")
    void deleteByRno(@Param("rno") Long rno);
}
