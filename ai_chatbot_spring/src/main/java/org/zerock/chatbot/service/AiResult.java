package org.zerock.chatbot.service;

import lombok.AllArgsConstructor;
import lombok.Getter;

// LLM 호출 결과 : 답변 내용 + 사용한 토큰 수
@Getter
@AllArgsConstructor
public class AiResult {
    private final String content;
    private final int tokens;
}
