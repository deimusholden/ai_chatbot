/**
 * AI 스터디메이트 - 대화 화면 스크립트 (jQuery + AJAX)
 *  - 서버 통신 : $.ajax 로 REST API(/api/...) 호출
 *  - 공통 유틸 : escapeHtml, 마크다운 코드블록 -> <pre><code> 변환
 *  - UI 렌더링 : 말풍선 추가, highlight.js 적용, 로딩/에러 표시
 *  - 추가 기능 : 이미지 첨부(멀티모달), 후속 질문 추천, 답변 평가, 요약, 내보내기
 */
$(document).ready(function () {

    var rno = ROOM.rno;
    var chatBody = $("#chatBody");
    var input = $("#messageInput");
    var sendBtn = $("#sendBtn");
    var imageData = null;      // 첨부 이미지 (data URL)
    var imageName = null;      // 첨부 파일명
    var messages = [];         // 화면에 있는 메시지 (내보내기용)

    // ---------------- 공통 유틸 ----------------
    function escapeHtml(str) {
        return String(str == null ? "" : str)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    // 간단한 마크다운 -> HTML (코드블록, 인라인코드, 굵게, 목록, 줄바꿈)
    function renderMarkdown(text) {
        var blocks = [];
        var html = escapeHtml(text).replace(/```(\w*)\n?([\s\S]*?)```/g, function (m, lang, code) {
            blocks.push('<pre><code class="' + (lang ? 'language-' + lang : '') + '">' + code.replace(/\n$/, '') + '</code></pre>');
            return "\u0000" + (blocks.length - 1) + "\u0000";
        });
        html = html
            .replace(/`([^`\n]+)`/g, "<code class='inline'>$1</code>")
            .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
            .replace(/^### (.*)$/gm, "<h6>$1</h6>")
            .replace(/^#{1,2} (.*)$/gm, "<h5>$1</h5>")
            .replace(/^\s*[-*] (.*)$/gm, "<li>$1</li>")
            .replace(/(<li>[\s\S]*?<\/li>)(?!\s*<li>)/g, "<ul>$1</ul>")
            .replace(/\n/g, "<br>")
            .replace(/<\/li><br>/g, "</li>").replace(/<ul><br>/g, "<ul>").replace(/<\/ul><br>/g, "</ul>");
        // 코드블록 앞뒤의 줄바꿈은 <pre> 여백으로 충분하므로 제거
        html = html.replace(/(<br>)+(\u0000\d+\u0000)/g, "$2").replace(/(\u0000\d+\u0000)(<br>)+/g, "$1");
        return html.replace(/\u0000(\d+)\u0000/g, function (m, i) { return blocks[i]; });
    }

    function formatTime(str) {
        var d = str ? new Date(str) : new Date();
        return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
    }

    // ---------------- UI 렌더링 ----------------
    function addBubble(msg) {
        $("#chatEmpty").remove();
        messages.push(msg);

        var isUser = msg.role === "user";
        var str = '<div class="msg ' + (isUser ? 'user' : 'ai') + '" data-mno="' + (msg.mno || '') + '">';
        if (!isUser) str += '<div class="avatar">' + ROOM.personaIcon + '</div>';
        str += '<div class="bubble-wrap"><div class="bubble">';
        var imgSrc = msg.imageUrl || msg.imageData;
        if (imgSrc) str += '<img class="msg-image" src="' + imgSrc + '" alt="첨부 이미지">';
        str += isUser ? escapeHtml(msg.content).replace(/\n/g, "<br>") : renderMarkdown(msg.content);
        str += '</div><div class="meta">' + formatTime(msg.regDate);
        if (!isUser && msg.mno) {
            str += ' · <button class="fb' + (msg.feedback === 1 ? ' on' : '') + '" data-v="1" title="좋아요">👍</button>'
                 + '<button class="fb' + (msg.feedback === -1 ? ' on' : '') + '" data-v="-1" title="별로예요">👎</button>'
                 + '<button class="copy" title="복사">📋</button>';
            if (msg.tokens) str += ' <span class="tok">' + msg.tokens + ' tokens</span>';
        }
        str += '</div></div></div>';

        var el = $(str);
        chatBody.append(el);
        el.find("pre code").each(function () { if (window.hljs) hljs.highlightElement(this); });
        scrollDown();
        return el;
    }

    function showTyping() {
        var el = $('<div class="msg ai typing"><div class="avatar">' + ROOM.personaIcon + '</div>'
            + '<div class="bubble"><span></span><span></span><span></span></div></div>');
        chatBody.append(el);
        scrollDown();
        return el;
    }

    function scrollDown() {
        chatBody.stop().animate({ scrollTop: chatBody[0].scrollHeight }, 200);
    }

    function renderSuggestions(list) {
        var box = $("#suggestions").empty();
        $.each(list || [], function (i, q) {
            $('<button type="button" class="chip"></button>').text(q).appendTo(box);
        });
    }

    // ---------------- 서버 통신 ----------------
    function loadMessages() {
        $.getJSON("/api/rooms/" + rno + "/messages", function (arr) {
            $.each(arr, function (i, m) { addBubble(m); });
        });
    }

    function sendMessage(text) {
        text = (text || "").trim();
        if (!text && !imageData) { input.focus(); return; }

        // 내 말풍선을 먼저 그려서 즉시 반응하도록
        var tempUser = addBubble({ role: "user", content: text || "이 이미지에 대해 설명해줘.", imageData: imageData });
        var typing = showTyping();
        var payload = { message: text, imageData: imageData, imageName: imageName };

        input.val("").css("height", "auto");
        clearImage();
        renderSuggestions([]);
        sendBtn.prop("disabled", true).text("응답 중…");

        $.ajax({
            url: "/api/rooms/" + rno + "/messages",
            method: "post",
            data: JSON.stringify(payload),
            contentType: "application/json; charset=utf-8",
            dataType: "json",
            success: function (data) {
                typing.remove();
                tempUser.attr("data-mno", data.question.mno);
                addBubble(data.answer);
                renderSuggestions(data.suggestions);
                if (data.title) $("#roomTitle").text(data.title);   // 자동 생성 제목 반영
                $("#msgCount").text(parseInt($("#msgCount").text()) + 2);
                $("#tokenCount").text(parseInt($("#tokenCount").text()) + (data.answer.tokens || 0));
            },
            error: function (xhr) {
                typing.remove();
                var err = (xhr.responseJSON && xhr.responseJSON.error) || ("오류가 발생했습니다. (" + xhr.status + ")");
                addBubble({ role: "assistant", content: "⚠️ " + err });
            },
            complete: function () {
                sendBtn.prop("disabled", false).text("보내기");
                input.focus();
            }
        });
    }

    // ---------------- 이벤트 바인딩 ----------------
    sendBtn.click(function () { sendMessage(input.val()); });

    input.on("keydown", function (e) {
        if (e.key === "Enter" && !e.shiftKey && !e.originalEvent.isComposing) {
            e.preventDefault();
            sendMessage(input.val());
        }
    }).on("input", function () {   // 입력창 자동 높이 조절
        this.style.height = "auto";
        this.style.height = Math.min(this.scrollHeight, 160) + "px";
    });

    $("#suggestions").on("click", ".chip", function () { sendMessage($(this).text()); });

    // [추가 기능] 답변 평가
    chatBody.on("click", ".fb", function () {
        var btn = $(this);
        var mno = btn.closest(".msg").data("mno");
        var value = btn.hasClass("on") ? 0 : btn.data("v");
        $.ajax({
            url: "/api/messages/" + mno + "/feedback",
            method: "put",
            data: JSON.stringify({ value: value }),
            contentType: "application/json; charset=utf-8",
            success: function (result) {
                if (result === "success") {
                    btn.siblings(".fb").removeClass("on");
                    btn.toggleClass("on", value !== 0);
                }
            }
        });
    });

    // 답변 복사
    chatBody.on("click", ".copy", function () {
        var text = $(this).closest(".bubble-wrap").find(".bubble").text();
        navigator.clipboard.writeText(text).then(function () { alert("답변을 복사했습니다."); });
    });

    // [추가 기능] 멀티모달 - 이미지 첨부 (canvas 로 최대 1024px 축소 후 base64)
    $("#imageInput").on("change", function () {
        var file = this.files[0];
        if (!file) return;
        imageName = file.name;
        var reader = new FileReader();
        reader.onload = function (e) {
            var img = new Image();
            img.onload = function () {
                var max = 1024, w = img.width, h = img.height;
                if (Math.max(w, h) > max) { var r = max / Math.max(w, h); w = Math.round(w * r); h = Math.round(h * r); }
                var canvas = document.createElement("canvas");
                canvas.width = w; canvas.height = h;
                canvas.getContext("2d").drawImage(img, 0, 0, w, h);
                imageData = canvas.toDataURL("image/jpeg", 0.85);
                $("#previewImg").attr("src", imageData);
                $("#imagePreview").show();
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
        this.value = "";
    });

    function clearImage() {
        imageData = null;
        imageName = null;
        $("#imagePreview").hide();
    }
    $("#removeImage").click(clearImage);

    // [추가 기능] 대화 요약
    $("#summaryBtn").click(function () {
        var btn = $(this).prop("disabled", true).text("요약 중…");
        $.post("/api/rooms/" + rno + "/summary", function (data) {
            $("#summaryBox").text(data.summary);
        }).fail(function (xhr) {
            alert((xhr.responseJSON && xhr.responseJSON.error) || "요약에 실패했습니다.");
        }).always(function () { btn.prop("disabled", false).text("대화 요약하기"); });
    });

    // [추가 기능] 대화 내보내기 (Markdown 파일 다운로드)
    $("#exportBtn").click(function () {
        var md = "# " + $("#roomTitle").text() + "\n\n";
        $.each(messages, function (i, m) {
            md += (m.role === "user" ? "## 🙋 나" : "## 🤖 AI") + "\n\n" + m.content + "\n\n";
        });
        var blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "chat_" + rno + ".md";
        a.click();
        URL.revokeObjectURL(a.href);
    });

    loadMessages();
    input.focus();
});
