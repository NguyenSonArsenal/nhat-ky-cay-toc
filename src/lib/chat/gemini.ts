// Gọi Gemini API gói MIỄN PHÍ (key tạo ở aistudio.google.com, project không bật thanh toán:
// hết lượt thì Google chỉ báo lỗi 429, không tính tiền). Key chỉ nằm trên server, trong .env.local.

const API = "https://generativelanguage.googleapis.com/v1beta/models";

export type GeminiTurn = { role: "user" | "model"; text: string };

// Hạn mức miễn phí tính riêng từng model: model đầu hết lượt thì thử model sau (học từ banghang: OpenAI lỗi thì sang Gemini)
function models() {
  return (process.env.GEMINI_MODELS || "gemini-3.5-flash-lite,gemini-3.6-flash")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
}

export const hasGeminiKey = () => Boolean(process.env.GEMINI_API_KEY);

// Mở luồng trả lời (chữ về tới đâu đưa ra tới đó). Mọi model đều lỗi thì trả về null.
export async function streamGemini(system: string, turns: GeminiTurn[]) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  for (const model of models()) {
    try {
      const res = await fetch(`${API}/${model}:streamGenerateContent?alt=sse`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: turns.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
          generationConfig: { temperature: 0.3, maxOutputTokens: 1024, thinkingConfig: { thinkingLevel: "minimal" } },
        }),
        signal: AbortSignal.timeout(30_000),
      });
      if (res.ok && res.body) return { model, chunks: readSse(res.body) };
      // Không ghi key, chỉ ghi mã lỗi + đầu thông báo của Google
      console.warn(`[chat] Gemini ${model} lỗi ${res.status}: ${(await res.text()).slice(0, 200)}`);
    } catch (e) {
      console.warn(`[chat] Gemini ${model} không gọi được:`, e instanceof Error ? e.message : e);
    }
  }
  return null;
}

// Đọc từng dòng "data: {...}" của Gemini, lấy phần chữ (bỏ phần suy nghĩ nội bộ của model)
async function* readSse(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line.startsWith("data:")) continue;
      try {
        const json = JSON.parse(line.slice(5));
        for (const part of json.candidates?.[0]?.content?.parts ?? []) {
          if (part.text && !part.thought) yield part.text as string;
        }
      } catch {
        // dòng hỏng thì bỏ qua
      }
    }
  }
}
