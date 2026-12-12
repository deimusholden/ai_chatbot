package org.zerock.chatbot.dto;

import lombok.*;

import java.time.LocalDateTime;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class ChatRoomDTO {

    private Long rno;

    private String title;

    private String persona;       // Persona enum 이름 (TUTOR ...)

    private String personaLabel;  // 화면 표시용 (AI 튜터 ...)

    private String personaIcon;

    private String summary;

    private String writerEmail;   // 작성자의 이메일(id)

    private String writerName;    // 작성자의 이름

    private LocalDateTime regDate;

    private LocalDateTime modDate;

    private int messageCount;     // 해당 대화방의 메시지 수

    private long totalTokens;     // 누적 토큰 사용량
}
