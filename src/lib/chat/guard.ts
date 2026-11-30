import { appendFile } from "node:fs/promises";
import path from "node:path";

// Giữ hạn mức Gemini miễn phí: giới hạn số câu mỗi người, số lần gọi Gemini mỗi ngày, nhớ câu trả lời câu hay hỏi.
// Đếm trong bộ nhớ của server (1 tiến trình trên VPS): khởi động lại server thì đếm lại từ đầu.

const PER_MINUTE = 6;
const PER_DAY = 60;
const DAY = 24 * 60 * 60 * 1000;

const hits = new Map<string, number[]>(); // ip -> các lần hỏi trong 24 giờ qua

// Người này còn được hỏi không (6 câu/phút, 60 câu/ngày)
export function allowAsk(ip: string) {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < DAY);
  if (list.length >= PER_DAY || list.filter((t) => now - t < 60_000).length >= PER_MINUTE) {
    hits.set(ip, list);
    return false;
  }
  list.push(now);
  hits.set(ip, list);
  // Dọn bớt IP cũ cho khỏi đầy bộ nhớ
  if (hits.size > 5000) for (const [k, v] of hits) if (now - v[v.length - 1] > DAY) hits.delete(k);
  return true;
}

// Số lần gọi Gemini tối đa mỗi ngày (theo giờ VN), để chừa lượt miễn phí (mặc định 400, sửa bằng CHAT_AI_DAILY_LIMIT)
export const aiDailyLimit = () => Number(process.env.CHAT_AI_DAILY_LIMIT) || 400;
let budgetDay = "";
let budgetUsed = 0;

export function takeAiBudget() {
  const today = vnDate(new Date());
  if (today !== budgetDay) {
    budgetDay = today;
    budgetUsed = 0;
  }
  if (budgetUsed >= aiDailyLimit()) return false;
  budgetUsed++;
  return true;
}

// Nhớ câu trả lời của Gemini 24 giờ: nhiều người hỏi y hệt thì chỉ tốn 1 lượt.
// Sửa dữ liệu / quy tắc trả lời xong thì khởi động lại server để xoá các câu đã nhớ.
const answers = new Map<string, { text: string; at: number }>();

export function cachedAnswer(key: string) {
  const hit = answers.get(key);
  return hit && Date.now() - hit.at < DAY ? hit.text : null;
}

export function saveAnswer(key: string, text: string) {
  answers.delete(key);
  answers.set(key, { text, at: Date.now() });
  if (answers.size > 500) answers.delete(answers.keys().next().value!);
}

// IP thật của khách. Trên VPS chạy sau nginx thì nginx phải gửi header X-Forwarded-For / X-Real-IP.
export function clientIp(headers: Headers) {
  return headers.get("x-forwarded-for")?.split(",")[0].trim() || headers.get("x-real-ip") || "unknown";
}

// Ngày theo giờ Việt Nam: "2026-11-30" (đếm lượt Gemini trong ngày, thống kê ở trang quản trị)
export const vnDate = (at: string | Date) => new Date(at).toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });

// Che bớt IP khi ghi log: 113.161.22.45 -> 113.161.22.x (IPv6 che nhóm cuối)
const maskIp = (ip: string) => (ip.includes(".") ? ip.replace(/\.\d+$/, ".x") : ip.replace(/:[^:]*$/, ":x"));

// Log hỏi đáp: mỗi dòng 1 JSON trong data/chat-logs.jsonl (không đưa lên git).
// mode: faq = trả lời bằng FAQ có sẵn, ai = Gemini, cache = câu trả lời đã nhớ, fallback = Gemini không trả lời được.
// via: suggestion = khách bấm câu gợi ý, typed = khách tự gõ (câu tự gõ cho biết khách thật sự quan tâm gì).
export type ChatLog = {
  ip: string;
  q: string;
  a: string;
  via: "suggestion" | "typed";
  mode: "faq" | "ai" | "cache" | "fallback";
  model?: string;
  ms: number;
};

export const LOG_FILE = path.join(process.cwd(), "data", "chat-logs.jsonl");

export async function writeChatLog(log: ChatLog) {
  try {
    const line = { at: new Date().toISOString(), ...log, ip: maskIp(log.ip), a: log.a.slice(0, 2000) };
    await appendFile(LOG_FILE, JSON.stringify(line) + "\n", "utf8");
  } catch (e) {
    console.warn("[chat] Không ghi được log:", e instanceof Error ? e.message : e);
  }
}
