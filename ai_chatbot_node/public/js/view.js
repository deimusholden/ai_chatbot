// ===== UI 렌더링 (jQuery) =====
class ChatView {
  constructor() {
    this.$messages = $("#messages");
    this.$sessions = $("#sessionList");
    this.$suggestions = $("#suggestions");
    this.icon = "🎓";
  }

  renderPersonas(list) {
    $("#personaSelect").html(list.map((p) => `<option value="${p.key}">${p.icon} ${p.label}</option>`).join(""));
  }

  renderSessions(list, currentId, personaMap, keyword = "") {
    const filtered = list.filter((s) => s.title.toLowerCase().includes(keyword.toLowerCase()));
    if (filtered.length === 0) {
      this.$sessions.html(`<li class="none">${keyword ? "검색 결과가 없습니다." : "대화가 없습니다."}</li>`);
      return;
    }
    this.$sessions.html(filtered.map((s) => `
      <li class="session ${s.id === currentId ? "active" : ""}" data-id="${s.id}">
        <span class="s-icon">${personaMap[s.persona]?.icon ?? "💬"}</span>
        <span class="s-text"><b>${Util.escapeHtml(s.title)}</b>
          <small>${s.messageCount}개 메시지 · ${new Date(s.updatedAt).toLocaleDateString("ko-KR")}</small></span>
      </li>`).join(""));
  }

  renderHeader(session, persona) {
    this.icon = persona.icon;
    $("#personaAvatar").text(persona.icon);
    $("#chatTitle").text(session.title);
    $("#chatSub").text(`${persona.label} · 누적 ${session.totalTokens} tokens`);
    this.showSummary(session.summary);
  }

  showSummary(text) {
    $("#summaryBar").prop("hidden", !text).html(text ? `<b>🧠 AI 요약</b><br>${Util.renderMarkdown(text)}` : "");
  }

  clearMessages(emptyText) {
    this.$messages.html(`<div class="empty"><div class="big-icon">${this.icon}</div><p>${emptyText}</p></div>`);
  }

  // 말풍선 추가
  addMessage(msg) {
    this.$messages.find(".empty").remove();
    const isUser = msg.role === "user";
    const body = isUser ? Util.escapeHtml(msg.content).replace(/\n/g, "<br>") : Util.renderMarkdown(msg.content);
    const tools = !isUser && msg.id ? `
        <button class="fb ${msg.feedback === 1 ? "on" : ""}" data-v="1" title="좋아요">👍</button>
        <button class="fb ${msg.feedback === -1 ? "on" : ""}" data-v="-1" title="별로예요">👎</button>
        <button class="copy" title="복사">📋</button>
        <button class="speak" title="읽어주기">🔊</button>
        ${msg.tokens ? `<span class="tok">${msg.tokens} tokens</span>` : ""}` : "";

    const $el = $(`
      <div class="msg ${isUser ? "user" : "ai"}" data-id="${msg.id ?? ""}">
        ${isUser ? "" : `<div class="avatar">${this.icon}</div>`}
        <div class="wrap">
          <div class="bubble">${(msg.imageUrl || msg.imageData) ? `<img class="msg-img" src="${msg.imageUrl || msg.imageData}" alt="첨부 이미지">` : ""}${body}</div>
          <div class="meta">${Util.formatTime(msg.createdAt)} ${tools}</div>
        </div>
      </div>`);
    $el.find("pre code").each((i, el) => window.hljs && hljs.highlightElement(el));
    this.$messages.append($el);
    this.scrollDown();
    return $el;
  }

  showTyping() {
    const $el = $(`<div class="msg ai typing"><div class="avatar">${this.icon}</div>
                   <div class="bubble"><i></i><i></i><i></i></div></div>`);
    this.$messages.append($el);
    this.scrollDown();
    return $el;
  }

  renderSuggestions(list = []) {
    this.$suggestions.html(list.map((q) => `<button class="chip">${Util.escapeHtml(q)}</button>`).join(""));
  }

  setBusy(busy) {
    $("#sendBtn").prop("disabled", busy).text(busy ? "응답 중…" : "보내기");
  }

  scrollDown() {
    this.$messages.stop().animate({ scrollTop: this.$messages[0].scrollHeight }, 200);
  }
}
