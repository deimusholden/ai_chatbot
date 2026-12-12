package org.zerock.chatbot.exception;

// OpenAI 호출 실패 (키 오류, 사용량 초과, 네트워크 오류 등)
public class AiServiceException extends RuntimeException {
    public AiServiceException(String message, Throwable cause) {
        super(message, cause);
    }
}
