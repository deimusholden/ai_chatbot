package org.zerock.chatbot.service;

import org.springframework.stereotype.Component;
import org.zerock.chatbot.entity.ChatMessage;
import org.zerock.chatbot.entity.MessageRole;
import org.zerock.chatbot.entity.Persona;

import java.time.LocalDate;
import java.util.List;
import java.util.stream.Collectors;

/**
 * LLM 에 보내는 프롬프트를 한 곳에서 관리한다.
 *  - 대화용 system 프롬프트 (페르소나 + 공통 규칙)
 *  - 후속 질문 추천 / 제목 생성 프롬프트 (JSON 응답)
 *  - 대화 요약 프롬프트
 */
@Component
public class PromptFactory {

    private static final String COMMON_RULES = String.join("\n",
            "[공통 규칙]",
            "- 위 역할 설명에 언어·형식 지시가 있으면 그 지시를 가장 먼저 따른다. 그 외에는 한국어로 답한다.",
            "- 답변은 Markdown 으로 작성한다. 코드는 반드시 ```언어 이름을 붙인 코드블록으로 감싼다.",
            "- 결론이나 핵심을 먼저 말하고, 설명은 필요한 만큼만 단계별로 덧붙인다.",
            "- 수식은 LaTeX(\\frac, \\[ \\] 등)를 쓰지 말고 1 + 2 + ... + n = n(n+1)/2 처럼 일반 텍스트나 인라인 코드로 쓴다.",
            "- 이전 대화가 함께 주어지면 그 맥락(앞에서 말한 코드, 이미지, 용어)을 이어서 활용한다.",
            "- 이미지가 함께 오면 이미지에서 실제로 보이는 내용을 근거로 답하고, 보이지 않는 것은 추측이라고 밝힌다.",
            "- 확실하지 않은 정보는 단정하지 말고, 모르는 것은 모른다고 말한다.");

    /** 대화용 system 프롬프트 */
    public String systemPrompt(Persona persona) {
        return "[역할]\n" + persona.getSystemPrompt() + "\n\n" + COMMON_RULES
                + "\n- 오늘 날짜는 " + LocalDate.now() + " 이다.";
    }

    /** 후속 질문 추천 (+ 첫 질문이면 제목) 지시문 */
    public String followUpInstruction(boolean withTitle) {
        return String.join("\n",
                "너는 학습용 AI 챗봇의 보조 도우미다. 사용자의 질문과 AI 의 답변을 읽고 아래 JSON 만 출력한다.",
                "{\"suggestions\": [\"질문1\", \"질문2\", \"질문3\"]" + (withTitle ? ", \"title\": \"제목\"" : "") + "}",
                "규칙:",
                "- suggestions : 사용자가 이어서 물어볼 만한 질문 3개. 사용자가 직접 말하는 말투로, 각 30자 이내.",
                "- 3개는 서로 다른 방향으로 만든다 : ① 더 깊이 이해하기 ② 예제·실습 요청 ③ 실제 활용·응용.",
                "- 질문은 사용자가 쓴 언어(한국어/영어)와 같은 언어로 만든다.",
                withTitle ? "- title : 대화 주제를 나타내는 15자 이내의 명사형 제목. 따옴표·이모지·마침표 없이." : "");
    }

    public String followUpInput(String question, boolean hasImage, String answer) {
        return "사용자 질문: " + question + (hasImage ? " (이미지 첨부)" : "")
                + "\n\nAI 답변:\n" + abbreviate(answer, 2000);
    }

    /** 대화 요약 지시문 */
    public String summaryInstruction() {
        return String.join("\n",
                "다음은 사용자와 AI 학습 도우미의 대화 기록이다.",
                "사용자가 무엇을 물었고 어떤 내용을 배웠는지 중심으로 한국어 3줄로 요약한다.",
                "- 각 줄은 '- ' 로 시작하고 50자 이내로 쓴다.",
                "- 코드는 옮기지 말고 무엇을 하는 코드인지만 쓴다.",
                "- 요약 문장만 출력한다.");
    }

    public String conversationText(List<ChatMessage> messages) {
        return messages.stream()
                .map(m -> (m.getRole() == MessageRole.USER ? "사용자: " : "AI: ")
                        + (m.getImageUrl() != null ? "[이미지 첨부] " : "")
                        + abbreviate(m.getContent(), 800))
                .collect(Collectors.joining("\n"));
    }

    private String abbreviate(String s, int max) {
        if (s == null) return "";
        return s.length() <= max ? s : s.substring(0, max) + "…";
    }
}
