package org.zerock.chatbot.dto;

import lombok.Data;

// 브라우저(AJAX) -> 서버 : 질문 + (선택) 이미지
@Data
public class ChatRequestDTO {

    private String message;

    private String imageData;   // data:image/jpeg;base64,... (서버가 파일로 저장)

    private String imageName;   // 원본 파일명
}
