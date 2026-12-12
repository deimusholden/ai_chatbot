// ===== 서버 통신 (fetch API + async/await) =====
class ChatApi {
  async request(url, options = {}) {
    const res = await fetch(url, {
      headers: { "Content-Type": "application/json" },
      ...options,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `서버 오류 (${res.status})`);
    }
    const type = res.headers.get("content-type") || "";
    return type.includes("application/json") ? res.json() : res.text();
  }

  status()                  { return this.request("/api/status"); }
  personas()                { return this.request("/api/personas"); }
  sessions()                { return this.request("/api/sessions"); }
  session(id)               { return this.request(`/api/sessions/${id}`); }
  createSession(persona)    { return this.request("/api/sessions", { method: "POST", body: { persona } }); }
  renameSession(id, title)  { return this.request(`/api/sessions/${id}`, { method: "PATCH", body: { title } }); }
  deleteSession(id)         { return this.request(`/api/sessions/${id}`, { method: "DELETE" }); }
  summary(id)               { return this.request(`/api/sessions/${id}/summary`, { method: "POST" }); }
  send(sessionId, message, imageData, imageName) {
    return this.request("/api/chat", { method: "POST", body: { sessionId, message, imageData, imageName } });
  }
  feedback(sid, mid, value) {
    return this.request(`/api/sessions/${sid}/messages/${mid}/feedback`, { method: "PUT", body: { value } });
  }
}
