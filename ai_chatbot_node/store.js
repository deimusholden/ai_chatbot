// 대화 저장소 : data/chats.json 파일에 세션(대화방)과 메시지를 저장 (ES6 class)
const fs = require("fs");
const path = require("path");

class ChatStore {
  constructor(file) {
    this.file = file;
    this.uploadDir = path.join(path.dirname(file), "uploads"); // 업로드 이미지 폴더
    this.data = { seq: 0, sessions: [] };
    if (fs.existsSync(file)) {
      this.data = JSON.parse(fs.readFileSync(file, "utf-8"));
    }
  }

  save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file, JSON.stringify(this.data, null, 2), "utf-8");
  }

  // 업로드된 이미지(data URL)를 파일로 저장하고 접근 경로(/uploads/파일명)를 돌려준다
  saveImage(dataUrl, originalName = "") {
    const m = /^data:image\/(png|jpe?g|gif|webp);base64,(.+)$/s.exec(dataUrl || "");
    if (!m) return null;
    const ext = m[1] === "jpeg" ? "jpg" : m[1];
    const stamp = new Date().toISOString().replace(/\D/g, "").slice(0, 14); // 20261212143012
    const name = `${stamp}_${this.nextId()}.${ext}`;
    fs.mkdirSync(this.uploadDir, { recursive: true });
    fs.writeFileSync(path.join(this.uploadDir, name), Buffer.from(m[2], "base64"));
    return { imageUrl: `/uploads/${name}`, imageName: String(originalName).replace(/[\\/:*?"<>|]/g, "").slice(0, 100) || name };
  }

  // 저장된 이미지 파일을 OpenAI 전송용 data URL 로 변환
  readImage(imageUrl) {
    if (!imageUrl) return null;
    const file = path.join(this.uploadDir, path.basename(imageUrl));
    if (!fs.existsSync(file)) return null;
    const ext = path.extname(file).slice(1).toLowerCase();
    const mime = ext === "jpg" ? "jpeg" : ext;
    return `data:image/${mime};base64,${fs.readFileSync(file).toString("base64")}`;
  }

  nextId() {
    return ++this.data.seq;
  }

  list() {
    // 최근 대화가 위로 오도록, 메시지 본문은 빼고 요약 정보만
    return this.data.sessions
      .map(({ messages, ...s }) => ({ ...s, messageCount: messages.length }))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  get(id) {
    return this.data.sessions.find((s) => s.id === Number(id));
  }

  create(persona) {
    const now = new Date().toISOString();
    const session = { id: this.nextId(), title: "새 대화", persona, summary: null,
                      totalTokens: 0, createdAt: now, updatedAt: now, messages: [] };
    this.data.sessions.push(session);
    this.save();
    return session;
  }

  update(id, fields) {
    const s = this.get(id);
    if (!s) return null;
    Object.assign(s, fields, { updatedAt: new Date().toISOString() });
    this.save();
    return s;
  }

  remove(id) {
    this.data.sessions = this.data.sessions.filter((s) => s.id !== Number(id));
    this.save();
  }

  addMessage(id, { role, content, imageUrl = null, imageName = null, tokens = 0 }) {
    const s = this.get(id);
    const msg = { id: this.nextId(), role, content, imageUrl, imageName, tokens, feedback: 0,
                  createdAt: new Date().toISOString() };
    s.messages.push(msg);
    s.totalTokens += tokens;
    s.updatedAt = msg.createdAt;
    this.save();
    return msg;
  }

  setFeedback(sessionId, messageId, value) {
    const msg = this.get(sessionId)?.messages.find((m) => m.id === Number(messageId));
    if (!msg) return null;
    msg.feedback = Math.sign(value);
    this.save();
    return msg;
  }
}

module.exports = ChatStore;
