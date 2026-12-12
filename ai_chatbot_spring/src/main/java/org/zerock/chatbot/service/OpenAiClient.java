package org.zerock.chatbot.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.log4j.Log4j2;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;
import org.zerock.chatbot.exception.AiServiceException;

import javax.annotation.PostConstruct;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * OpenAI Chat Completions REST API 를 호출하는 클라이언트.
 * (자바스크립트 수업의 app.js 에서 axios.post(...) 로 하던 일을 RestTemplate 로 구현)
 */
@Component
@Log4j2
public class OpenAiClient {

    private final RestTemplate restTemplate;
    private final ObjectMapper mapper = new ObjectMapper();

    @Value("${openai.api-key}")
    private String apiKey;

    @Value("${openai.model}")
    private String model;

    @Value("${openai.url}")
    private String url;

    public OpenAiClient(RestTemplateBuilder builder) {
        this.restTemplate = builder
                .setConnectTimeout(Duration.ofSeconds(10))
                .setReadTimeout(Duration.ofSeconds(90))
                .build();
    }

    // 서버 시작 시 API 키가 있는지 확인
    @PostConstruct
    void checkKey() {
        if (apiKey == null || apiKey.isBlank()) {
            throw new IllegalStateException(
                    "OPENAI_API_KEY 가 설정되지 않았습니다. 프로젝트 폴더의 .env 파일 또는 환경변수에 키를 넣어 주세요.");
        }
        log.info("OpenAI 모델: {}", model);
    }

    public String getModel() {
        return model;
    }

    /** 일반 대화 : system 프롬프트 + (메모리) 이전 대화 + 이번 질문 */
    public AiResult chat(List<Map<String, Object>> messages, double temperature) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", model);
        body.put("messages", messages);
        body.put("temperature", temperature);
        return call(body);
    }

    /** JSON 형식으로만 답하게 하는 호출 (제목 생성, 추천 질문 등) */
    public JsonNode chatJson(String instruction, String text) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", model);
        body.put("messages", List.of(
                Map.of("role", "system", "content", instruction),
                Map.of("role", "user", "content", text)));
        body.put("temperature", 0.4);
        body.put("response_format", Map.of("type", "json_object"));
        try {
            return mapper.readTree(call(body).getContent());
        } catch (Exception e) {
            // 부가 기능(추천 질문·제목)이 실패해도 본 답변은 그대로 보여준다
            log.warn("JSON 응답 처리 실패: {}", e.getMessage());
            return null;
        }
    }

    private AiResult call(Map<String, Object> body) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.setBearerAuth(apiKey);

        try {
            JsonNode res = restTemplate.postForObject(url, new HttpEntity<>(body, headers), JsonNode.class);
            String content = res.path("choices").path(0).path("message").path("content").asText("");
            int tokens = res.path("usage").path("total_tokens").asInt(0);
            log.info("OpenAI 응답 tokens={}", tokens);
            return new AiResult(content, tokens);
        } catch (HttpStatusCodeException e) {
            throw new AiServiceException("AI 서버 오류 (" + e.getRawStatusCode() + "): " + errorMessage(e), e);
        } catch (RestClientException e) {
            throw new AiServiceException("AI 서버에 연결할 수 없습니다: " + e.getMessage(), e);
        }
    }

    // OpenAI 오류 응답 {"error": {"message": "..."}} 에서 메시지만 꺼낸다
    private String errorMessage(HttpStatusCodeException e) {
        try {
            return mapper.readTree(e.getResponseBodyAsString()).path("error").path("message").asText(e.getStatusText());
        } catch (Exception ignore) {
            return e.getStatusText();
        }
    }
}
