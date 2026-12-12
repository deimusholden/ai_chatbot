package org.zerock.chatbot.dto;

import lombok.*;

import java.util.List;

// 서버 -> 브라우저 : 저장된 질문/답변 + 추천 질문 + 바뀐 제목
@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class ChatResponseDTO {

    private ChatMessageDTO question;

    private ChatMessageDTO answer;

    private List<String> suggestions;  // [추가 기능] 후속 질문 추천

    private String title;              // [추가 기능] 자동 생성된 대화방 제목
}
