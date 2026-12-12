// ===== 앱 흐름 제어 : 이벤트 바인딩, 입력 검증, API 호출 - 렌더 연결 =====
class ChatApp {
  constructor() {
    this.api = new ChatApi();
    this.view = new ChatView();
    this.personaMap = {};
    this.sessions = [];
    this.current = null;    // 현재 대화방
    this.imageData = null;  // 첨부 이미지
    this.imageName = null;  // 첨부 파일명
    this.tts = false;       // 답변 읽어주기
  }

  async init() {
    this.bindEvents();
    this.initTheme();
    const [status, personas] = await Promise.all([this.api.status(), this.api.personas()]);
    $("#statusBadge").text(`AI: ${status.model}`).addClass("ok");
    personas.forEach((p) => (this.personaMap[p.key] = p));
    this.view.renderPersonas(personas);
    await this.refreshSessions();
    if (this.sessions.length) await this.open(this.sessions[0].id);
  }

  async refreshSessions() {
    this.sessions = await this.api.sessions();
    this.view.renderSessions(this.sessions, this.current?.id, this.personaMap, $("#sessionSearch").val());
  }

  async open(id) {
    this.current = await this.api.session(id);
    this.view.renderHeader(this.current, this.personaMap[this.current.persona]);
    this.view.renderSuggestions([]);
    if (this.current.messages.length === 0) this.view.clearMessages("무엇이든 물어보세요!");
    else {
      this.view.$messages.empty();
      this.current.messages.forEach((m) => this.view.addMessage(m));
    }
    this.view.renderSessions(this.sessions, this.current.id, this.personaMap, $("#sessionSearch").val());
    $("#userInput").focus();
  }

  async newSession() {
    const s = await this.api.createSession($("#personaSelect").val());
    await this.refreshSessions();
    await this.open(s.id);
  }

  async send(text) {
    text = (text ?? "").trim();
    if (!text && !this.imageData) return $("#userInput").focus();   // 입력 검증
    if (!this.current) await this.newSession();

    const image = this.imageData;
    const imageName = this.imageName;
    this.view.addMessage({ role: "user", content: text || "이 이미지에 무엇이 있는지 자세히 설명해줘.", imageData: image });
    $("#userInput").val("").css("height", "auto");
    this.clearImage();
    this.view.renderSuggestions([]);
    this.view.setBusy(true);
    const $typing = this.view.showTyping();

    try {
      const data = await this.api.send(this.current.id, text, image, imageName);
      $typing.remove();
      this.view.addMessage(data.answer);
      this.view.renderSuggestions(data.suggestions);
      if (data.title) $("#chatTitle").text(data.title);
      if (this.tts) this.speak(data.answer.content);
      this.current = await this.api.session(this.current.id);
      this.view.renderHeader(this.current, this.personaMap[this.current.persona]);
      await this.refreshSessions();
    } catch (e) {
      $typing.remove();
      this.view.addMessage({ role: "assistant", content: `⚠️ ${e.message}` });
    } finally {
      this.view.setBusy(false);
      $("#userInput").focus();
    }
  }

  async attach(file) {
    if (!file || !file.type.startsWith("image/")) return;
    this.imageData = await Util.resizeImage(file);
    this.imageName = file.name;
    $("#previewImg").attr("src", this.imageData);
    $("#preview").prop("hidden", false);
  }

  clearImage() {
    this.imageData = null;
    $("#preview").prop("hidden", true);
  }

  // [추가 기능] 음성 출력 (Web Speech API - speechSynthesis)
  speak(markdown) {
    speechSynthesis.cancel();
    const text = markdown.replace(/```[\s\S]*?```/g, " 코드 생략 ").replace(/[*#`>-]/g, "");
    const u = new SpeechSynthesisUtterance(text);
    u.lang = /[가-힣]/.test(text) ? "ko-KR" : "en-US";
    speechSynthesis.speak(u);
  }

  // [추가 기능] 음성 입력 (Web Speech API - SpeechRecognition)
  listen() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return alert("이 브라우저는 음성 인식을 지원하지 않습니다. (Chrome 권장)");
    const rec = new SR();
    rec.lang = "ko-KR";
    rec.interimResults = true;
    $("#micBtn").addClass("rec");
    rec.onresult = (e) => $("#userInput").val([...e.results].map((r) => r[0].transcript).join(""));
    rec.onend = () => $("#micBtn").removeClass("rec");
    rec.start();
  }

  initTheme() {
    if (localStorage.getItem("theme") === "dark") $("body").addClass("dark");
  }

  bindEvents() {
    $("#newChatBtn").on("click", () => this.newSession());
    $("#sendBtn").on("click", () => this.send($("#userInput").val()));
    $("#userInput")
      .on("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey && !e.originalEvent.isComposing) {
          e.preventDefault();
          this.send($("#userInput").val());
        }
      })
      .on("input", function () {
        this.style.height = "auto";
        this.style.height = Math.min(this.scrollHeight, 160) + "px";
      })
      .on("paste", (e) => {   // 클립보드 이미지 붙여넣기
        const item = [...e.originalEvent.clipboardData.items].find((i) => i.type.startsWith("image/"));
        if (item) this.attach(item.getAsFile());
      });

    // 이벤트 위임 : 동적으로 생기는 요소들
    $("#sessionList").on("click", ".session", (e) => this.open($(e.currentTarget).data("id")));
    $("#sessionSearch").on("input", () =>
      this.view.renderSessions(this.sessions, this.current?.id, this.personaMap, $("#sessionSearch").val()));
    $("#suggestions").on("click", ".chip", (e) => this.send($(e.currentTarget).text()));

    $("#messages")
      .on("click", ".fb", async (e) => {
        const $b = $(e.currentTarget);
        const value = $b.hasClass("on") ? 0 : Number($b.data("v"));
        await this.api.feedback(this.current.id, $b.closest(".msg").data("id"), value);
        $b.siblings(".fb").removeClass("on");
        $b.toggleClass("on", value !== 0);
      })
      .on("click", ".copy", async (e) => {
        await navigator.clipboard.writeText($(e.currentTarget).closest(".wrap").find(".bubble").text());
        $(e.currentTarget).text("✅");
        setTimeout(() => $(e.currentTarget).text("📋"), 1200);
      })
      .on("click", ".speak", (e) => this.speak($(e.currentTarget).closest(".wrap").find(".bubble").text()));

    // 이미지 첨부 : 파일 선택 / 드래그 앤 드롭
    $("#fileInput").on("change", (e) => { this.attach(e.target.files[0]); e.target.value = ""; });
    $("#removeImg").on("click", () => this.clearImage());
    $(".chat")
      .on("dragover", (e) => { e.preventDefault(); $("#dropZone").prop("hidden", false); })
      .on("dragleave drop", (e) => { e.preventDefault(); $("#dropZone").prop("hidden", true); })
      .on("drop", (e) => this.attach(e.originalEvent.dataTransfer.files[0]));

    $("#micBtn").on("click", () => this.listen());
    $("#ttsBtn").on("click", () => {
      this.tts = !this.tts;
      $("#ttsBtn").text(this.tts ? "🔊 읽기" : "🔇 읽기").toggleClass("on", this.tts);
      if (!this.tts) speechSynthesis.cancel();
    });
    $("#themeBtn").on("click", () => {
      $("body").toggleClass("dark");
      localStorage.setItem("theme", $("body").hasClass("dark") ? "dark" : "light");
    });

    // 제목 더블클릭 -> 수정
    $("#chatTitle").on("dblclick", async () => {
      if (!this.current) return;
      const title = prompt("대화 제목을 입력하세요", this.current.title);
      if (title === null) return;
      this.current = { ...this.current, ...(await this.api.renameSession(this.current.id, title)) };
      $("#chatTitle").text(this.current.title);
      await this.refreshSessions();
    });

    $("#summaryBtn").on("click", async () => {
      if (!this.current) return;
      $("#summaryBtn").prop("disabled", true).text("요약 중…");
      try {
        const { summary } = await this.api.summary(this.current.id);
        this.view.showSummary(summary);
      } catch (e) {
        alert(e.message);
      } finally {
        $("#summaryBtn").prop("disabled", false).text("🧠 요약");
      }
    });

    $("#exportBtn").on("click", () => {
      if (!this.current) return;
      const md = `# ${this.current.title}\n\n` + this.current.messages
        .map((m) => `## ${m.role === "user" ? "🙋 나" : "🤖 AI"}\n\n${m.content}\n`).join("\n");
      Util.download(`chat_${this.current.id}.md`, md);
    });

    $("#deleteBtn").on("click", async () => {
      if (!this.current || !confirm("이 대화를 삭제할까요?")) return;
      await this.api.deleteSession(this.current.id);
      this.current = null;
      await this.refreshSessions();
      if (this.sessions.length) await this.open(this.sessions[0].id);
      else { this.view.clearMessages("대화가 없습니다. ＋ 새 대화를 눌러 시작하세요."); $("#chatTitle").text("새 대화"); }
    });
  }
}

$(() => new ChatApp().init());
