// 필요한 라이브러리 로드
const express = require("express");
const bodyParser = require("body-parser");
const path = require("path");
const dotenv = require("dotenv");

// .env 파일의 환경변수를 process.env 로 로드
dotenv.config();

// API 키가 없으면 서버를 시작하지 않는다
if (!process.env.OPENAI_API_KEY) {
  console.error("OPENAI_API_KEY 가 설정되지 않았습니다. .env 파일에 키를 넣어 주세요.");
  process.exit(1);
}

const llm = require("./llm");
const prompts = require("./prompts");
const personas = require("./personas");
const ChatStore = require("./store");

const app = express();
const store = new ChatStore(path.join(__dirname, "data", "chats.json"));
const MEMORY_SIZE = 10; // [대화 메모리] LLM 에 함께 보내는 최근 메시지 수

// ---------- 환경설정 / 정적 리소스 & 라우팅(UI) ----------
app.use(bodyParser.json({ limit: "10mb" })); // 이미지(base64) 전송을 위해 크기 확장
app.use(express.static(path.join(__dirname, "public")));
app.use("/uploads", express.static(path.join(__dirname, "data", "uploads"))); // 업로드된 이미지 파일

app.get("/", (req, res) => res.redirect("/chat"));
app.get("/chat", (req, res) => res.sendFile(path.join(__dirname, "public", "chat.html")));

// ---------- REST API ----------
app.get("/api/status", (req, res) => {
  res.json({ model: llm.MODEL });
});

app.get("/api/personas", (req, res) => {
  res.json(Object.entries(personas).map(([key, p]) => ({ key, label: p.label, icon: p.icon })));
});

// 대화방 목록 / 생성 / 조회 / 제목 수정 / 삭제
app.get("/api/sessions", (req, res) => res.json(store.list()));

app.post("/api/sessions", (req, res) => {
  const persona = personas[req.body.persona] ? req.body.persona : "tutor";
  res.status(201).json(store.create(persona));
});

app.get("/api/sessions/:id", (req, res) => {
  const s = store.get(req.params.id);
  s ? res.json(s) : res.status(404).json({ error: "대화방이 없습니다." });
});

app.patch("/api/sessions/:id", (req, res) => {
  const s = store.update(req.params.id, { title: String(req.body.title || "").slice(0, 50) || "새 대화" });
  s ? res.json(s) : res.status(404).end();
});

app.delete("/api/sessions/:id", (req, res) => {
  store.remove(req.params.id);
  res.send("success");
});

// 비즈니스 로직(API 프록시) : 질문 -> OpenAI -> 답변
app.post("/api/chat", async (req, res) => {
  try {
    const session = store.get(req.body.sessionId);
    if (!session) return res.status(404).json({ error: "대화방이 없습니다." });

    const image = req.body.imageData || null;
    const userInput = (req.body.message || "").trim() || (image ? "이 이미지에 무엇이 있는지 자세히 설명해줘." : "");
    if (!userInput) return res.status(400).json({ error: "메시지를 입력하세요." });

    const persona = personas[session.persona];
    const history = session.messages.slice(-MEMORY_SIZE); // [대화 메모리] 이번 질문 이전의 최근 대화
    const firstMessage = session.messages.length === 0;

    // prompt 구성 : system(페르소나 + 공통 규칙) + 메모리 + 이번 질문(이미지 포함 가능)
    const messages = [
      { role: "system", content: prompts.systemPrompt(persona) },
      ...history.map((m) => toApiMessage(m.role, m.content, store.readImage(m.imageUrl), "low")), // 이전 이미지는 저해상도로 (토큰 절약)
    ];
    // [영어 회화] 언어는 코드로 판정해 이번 질문 바로 앞에 지시문으로 넣는다
    const englishTeacher = session.persona === "english";
    const english = englishTeacher && prompts.isEnglish(userInput);
    if (englishTeacher) messages.push({ role: "system", content: prompts.englishTurnInstruction(english) });
    messages.push(toApiMessage("user", userInput, image, "auto"));

    // LLM 호출이 성공한 뒤에 질문과 답변을 함께 저장 (실패하면 아무것도 저장하지 않음)
    const result = await llm.chat(messages, persona.temperature);
    if (englishTeacher && !english) result.content = prompts.removeCorrection(result.content); // 한국어 질문엔 교정 섹션 제거
    const saved = image ? store.saveImage(image, req.body.imageName) : null; // 이미지는 파일로 저장
    const question = store.addMessage(session.id, { role: "user", content: userInput, ...saved });
    const answer = store.addMessage(session.id, { role: "assistant", content: result.content, tokens: result.tokens });

    // [추가 기능] 후속 질문 추천 + 첫 질문이면 제목 자동 생성
    const json = await llm.chatJson(
      prompts.followUpInstruction(firstMessage, englishTeacher),
      prompts.followUpInput(userInput, !!image, result.content)
    );
    const suggestions = Array.isArray(json?.suggestions) ? json.suggestions.slice(0, 3) : [];
    const title = firstMessage && json?.title ? String(json.title).trim() : null;
    if (title) store.update(session.id, { title });

    res.json({ question, answer, suggestions, title });
  } catch (err) {
    console.error(err.message);
    res.status(502).json({ error: err.message });
  }
});

// [추가 기능] 대화 3줄 요약
app.post("/api/sessions/:id/summary", async (req, res) => {
  const s = store.get(req.params.id);
  if (!s) return res.status(404).json({ error: "대화방이 없습니다." });
  try {
    const summary = s.messages.length === 0
      ? "아직 대화 내용이 없습니다."
      : (await llm.chat([
          { role: "system", content: prompts.summaryInstruction() },
          { role: "user", content: prompts.conversationText(s.messages) },
        ], 0.3)).content.trim();
    store.update(s.id, { summary });
    res.json({ summary });
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

// [추가 기능] 답변 평가 (1 / -1 / 0)
app.put("/api/sessions/:sid/messages/:mid/feedback", (req, res) => {
  const msg = store.setFeedback(req.params.sid, req.params.mid, Number(req.body.value) || 0);
  msg ? res.send("success") : res.status(404).end();
});

// [멀티모달] 이미지가 있으면 content 를 [text, image_url] 배열로
function toApiMessage(role, text, image, detail = "auto") {
  if (!image || role !== "user") return { role, content: text };
  return { role, content: [{ type: "text", text }, { type: "image_url", image_url: { url: image, detail } }] };
}

// ---------- 서버 실행 & 운영 ----------
const PORT = process.env.PORT || 8080;
app.listen(PORT, () => {
  console.log(`서버 실행 중: http://localhost:${PORT}`);
  console.log(`채팅 페이지: http://localhost:${PORT}/chat`);
  console.log(`AI 모델: ${llm.MODEL}`);
});
