package org.zerock.chatbot.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.querydsl.QuerydslPredicateExecutor;
import org.springframework.data.repository.query.Param;
import org.zerock.chatbot.entity.ChatRoom;

//Spring Data JPA 와 Querydsl 을 사용하여 동적인 검색 조건(제목/작성자) 처리
public interface ChatRoomRepository
        extends JpaRepository<ChatRoom, Long>, QuerydslPredicateExecutor<ChatRoom> {

    // 대화방 + 작성자 + 메시지 수를 한 번에 조회
    @Query("select r, w, count(m) from ChatRoom r " +
           "left join r.writer w " +
           "left outer join ChatMessage m on m.room = r " +
           "where r.rno = :rno group by r, w")
    Object getRoomWithWriter(@Param("rno") Long rno);
}
