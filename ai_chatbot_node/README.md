# AI 스터디메이트 (Node.js)

자바스크립트 교안 13주차 챗봇 구조(app.js + public/chat.html)를 확장한 멀티모달 AI 챗봇입니다.

## 실행
1. `npm install`
2. `.env.example` 을 `.env` 로 복사하고 `OPENAI_API_KEY` 입력 (키가 없으면 서버가 시작되지 않습니다)
3. `node app.js` → http://localhost:8080/chat

## 구조
- `app.js` : express 서버, REST API(/api/chat, /api/sessions …)
- `llm.js` : axios 로 OpenAI 호출 / `store.js` : data/chats.json 저장
- `personas.js` : 역할별 프롬프트·temperature / `prompts.js` : 공통 규칙, 후속 질문·제목(JSON), 요약 프롬프트
- `public/js` : util.js(유틸) · api.js(fetch) · view.js(jQuery 렌더링) · app.js(흐름 제어)

## 주요 기능
대화 메모리, 멀티모달(파일·드래그&드롭·붙여넣기), 페르소나, 제목 자동 생성, 후속 질문 추천, 요약, 평가,
음성 입력/읽어주기(Web Speech API), 다크 모드, Markdown 내보내기
