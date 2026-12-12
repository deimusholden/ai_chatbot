// OpenAI Chat Completions 호출 (axios)
const axios = require("axios");

const API_URL = process.env.OPENAI_URL || "https://api.openai.com/v1/chat/completions";
const MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";

async function callOpenAI(body) {
  try {
    const res = await axios.post(API_URL, { model: MODEL, ...body }, {
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      timeout: 90000,
    });
    return {
      content: res.data.choices[0].message.content,
      tokens: res.data.usage?.total_tokens ?? 0,
    };
  } catch (err) {
    // OpenAI 오류 응답 {"error": {"message": "..."}} 에서 메시지만 꺼내 전달
    const status = err.response?.status;
    const message = err.response?.data?.error?.message || err.message;
    throw new Error(status ? `AI 서버 오류 (${status}): ${message}` : `AI 서버에 연결할 수 없습니다: ${message}`);
  }
}

// 일반 대화
function chat(messages, temperature = 0.7) {
  return callOpenAI({ messages, temperature });
}

// JSON 으로만 답하게 하기 (추천 질문, 제목) - 실패해도 본 답변에는 영향 없음
async function chatJson(instruction, text) {
  try {
    const { content } = await callOpenAI({
      messages: [{ role: "system", content: instruction }, { role: "user", content: text }],
      temperature: 0.4,
      response_format: { type: "json_object" },
    });
    return JSON.parse(content);
  } catch (e) {
    console.warn("JSON 응답 처리 실패:", e.message);
    return null;
  }
}

module.exports = { chat, chatJson, MODEL };
