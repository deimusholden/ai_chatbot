package org.zerock.chatbot.dto;

import lombok.*;

import java.time.LocalDateTime;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class ChatMessageDTO {

    private Long mno;

    private Long rno;

    private String role;       // user / assistant

    private String content;

    private String imageUrl;   // /uploads/파일명

    private String imageName;  // 업로드한 원본 파일명

    private int feedback;

    private int tokens;

    private LocalDateTime regDate;
}
