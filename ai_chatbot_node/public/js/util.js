// ===== 공통 유틸 =====
const Util = {
  escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  },

  // 마크다운 코드블록 -> <pre><code>, 인라인코드/굵게/목록/제목 처리
  renderMarkdown(text) {
    const blocks = [];
    let html = Util.escapeHtml(text).replace(/```(\w*)\n?([\s\S]*?)```/g, (m, lang, code) => {
      blocks.push(`<pre><code class="${lang ? "language-" + lang : ""}">${code.replace(/\n$/, "")}</code></pre>`);
      return `\u0000${blocks.length - 1}\u0000`;
    });
    html = html
      .replace(/`([^`\n]+)`/g, "<code class='inline'>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
      .replace(/^#{1,3} (.*)$/gm, "<h4>$1</h4>")
      .replace(/^\s*[-*] (.*)$/gm, "<li>$1</li>")
      .replace(/(<li>[\s\S]*?<\/li>)(?!\s*<li>)/g, "<ul>$1</ul>")
      .replace(/\n/g, "<br>")
      .replace(/<\/li><br>/g, "</li>").replace(/<ul><br>/g, "<ul>").replace(/<\/ul><br>/g, "</ul>")
      .replace(/<\/h4><br>/g, "</h4>");
    // 코드블록 앞뒤의 줄바꿈은 <pre> 여백으로 충분하므로 제거
    html = html.replace(/(<br>)+(\u0000\d+\u0000)/g, "$2").replace(/(\u0000\d+\u0000)(<br>)+/g, "$1");
    return html.replace(/\u0000(\d+)\u0000/g, (m, i) => blocks[i]);
  },

  formatTime(iso) {
    const d = iso ? new Date(iso) : new Date();
    return d.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" });
  },

  // 이미지 파일 -> 최대 1024px 로 줄인 JPEG data URL (canvas 사용, Promise 반환)
  resizeImage(file, max = 1024) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const ratio = Math.min(1, max / Math.max(img.width, img.height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * ratio);
          canvas.height = Math.round(img.height * ratio);
          canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", 0.85));
        };
        img.onerror = reject;
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  },

  download(filename, text) {
    const url = URL.createObjectURL(new Blob([text], { type: "text/markdown;charset=utf-8" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: filename });
    a.click();
    URL.revokeObjectURL(url);
  },
};
