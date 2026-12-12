# AI 스터디메이트 (Spring Boot)

교수님 예제(chap13_ex3)의 구조(Entity · Repository · Service · DTO · Controller · Thymeleaf layout)를 따라 만든 AI 챗봇 서비스입니다.

## 실행
1. MariaDB 관리자 계정으로 `db_setup.sql` 실행 (springex DB, springuser/54321)
2. 프로젝트 폴더의 `.env` 파일에 OpenAI 키 입력 (`OPENAI_API_KEY=sk-...`, 선택: `OPENAI_MODEL=gpt-4o-mini`)
   - 키가 없으면 서버가 시작되지 않고 안내 메시지를 출력합니다.
3. `gradlew bootRun` → http://localhost:8080/
4. DB 없이 확인: `gradlew bootRun --args='--spring.profiles.active=h2'`

## 주요 기능
- 대화방 CRUD + 페이징 + QueryDSL 검색(제목/작성자/페르소나)
- AI 질의응답 (jQuery AJAX → REST API → OpenAI Chat Completions)
- 대화 메모리(최근 10개), 멀티모달(이미지 질문), 페르소나 4종 (페르소나별 프롬프트·temperature)
- 프롬프트는 `PromptFactory` 에서 관리 (공통 규칙, 후속 질문/제목 JSON, 요약)
- 제목 자동 생성, 후속 질문 추천, 3줄 요약, 답변 평가, 토큰 사용량, Markdown 내보내기
