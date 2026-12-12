package org.zerock.chatbot.controller;

import lombok.RequiredArgsConstructor;
import lombok.extern.log4j.Log4j2;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.zerock.chatbot.dto.ChatMessageDTO;
import org.zerock.chatbot.dto.ChatRequestDTO;
import org.zerock.chatbot.dto.ChatResponseDTO;
import org.zerock.chatbot.service.ChatRoomService;
import org.zerock.chatbot.service.ChatService;
import org.zerock.chatbot.service.OpenAiClient;

import java.util.List;
import java.util.Map;

// 대화 REST API (jQuery AJAX 에서 호출, JSON 반환)
@RestController
@RequestMapping("/api")
@Log4j2
@RequiredArgsConstructor
public class ChatApiController {

    private final ChatService chatService;
    private final ChatRoomService chatRoomService;
    private final OpenAiClient openAiClient;

    // 대화방의 메시지 목록
    @GetMapping("/rooms/{rno}/messages")
    public ResponseEntity<List<ChatMessageDTO>> getMessages(@PathVariable Long rno) {
        log.info("rno: " + rno);
        return new ResponseEntity<>(chatService.getMessages(rno), HttpStatus.OK);
    }

    // 질문 보내기 -> AI 답변
    @PostMapping("/rooms/{rno}/messages")
    public ResponseEntity<ChatResponseDTO> send(@PathVariable Long rno, @RequestBody ChatRequestDTO request) {
        log.info("send rno={} message={} image={}", rno, request.getMessage(), request.getImageData() != null);
        return new ResponseEntity<>(chatService.send(rno, request), HttpStatus.OK);
    }

    // [추가 기능] 대화 3줄 요약
    @PostMapping("/rooms/{rno}/summary")
    public ResponseEntity<Map<String, String>> summary(@PathVariable Long rno) {
        return new ResponseEntity<>(Map.of("summary", chatRoomService.summarize(rno)), HttpStatus.OK);
    }

    // [추가 기능] 답변 평가 (좋아요 1 / 별로예요 -1 / 취소 0)
    @PutMapping("/messages/{mno}/feedback")
    public ResponseEntity<String> feedback(@PathVariable Long mno, @RequestBody Map<String, Integer> body) {
        chatService.feedback(mno, body.getOrDefault("value", 0));
        return new ResponseEntity<>("success", HttpStatus.OK);
    }

    @DeleteMapping("/messages/{mno}")
    public ResponseEntity<String> remove(@PathVariable Long mno) {
        chatService.remove(mno);
        return new ResponseEntity<>("success", HttpStatus.OK);
    }

    // 사용 중인 AI 모델
    @GetMapping("/status")
    public Map<String, Object> status() {
        return Map.of("model", openAiClient.getModel());
    }
}
