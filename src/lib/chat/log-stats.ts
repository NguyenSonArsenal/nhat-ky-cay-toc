import { readFile } from "node:fs/promises";
import { type ChatLog, LOG_FILE, vnDate } from "./guard";
import { fold, questionKey } from "./text";

// Đọc và thống kê log hỏi đáp (data/chat-logs.jsonl) cho trang /quan-tri/hoi-dap.

export type LogEntry = ChatLog & { at: string };

// Ngày hôm nay và ngày bắt đầu của khoảng "N ngày gần đây" (giờ VN). days = 0: tất cả, không giới hạn.
export function dayRange(days: number) {
  const now = Date.now();
  return { today: vnDate(new Date(now)), from: days ? vnDate(new Date(now - (days - 1) * 86_400_000)) : "" };
}

// Mới nhất trước. Dòng hỏng thì bỏ qua.
export async function readLogs(): Promise<LogEntry[]> {
  let raw = "";
  try {
    raw = await readFile(LOG_FILE, "utf8");
  } catch {
    return [];
  }
  const out: LogEntry[] = [];
  for (const line of raw.split("\n")) {
    if (!line.trim()) continue;
    try {
      const e = JSON.parse(line) as LogEntry;
      out.push({ ...e, via: e.via ?? "typed" });
    } catch {
      // bỏ qua
    }
  }
  return out.reverse();
}

// Bot chưa trả lời được: Gemini không dùng được, hoặc Gemini báo nhật ký chưa nhắc tới.
// Đây là gợi ý để Sơn viết thêm bài / thêm FAQ.
// Dò trên chữ đã bỏ dấu: "chưa (được) nhắc tới / đề cập / kể", "chưa tìm thấy", "không có thông tin"...
const NO_ANSWER = /chua (duoc )?(nhac|de cap|noi|ke|viet|tim thay|co thong tin)|khong (co thong tin|tim thay)/;

export const isUnanswered = (e: LogEntry) => e.mode === "fallback" || NO_ANSWER.test(fold(e.a));

export type QuestionGroup = { q: string; count: number; typed: number; last: string };

// Gộp câu na ná nhau thành 1 dòng; hiện cách hỏi mới nhất
export function groupQuestions(entries: LogEntry[], limit = 15): QuestionGroup[] {
  const groups = new Map<string, QuestionGroup>();
  for (const e of entries) {
    const key = questionKey(e.q);
    const g = groups.get(key);
    const typed = e.via === "typed" ? 1 : 0;
    if (g) {
      g.count++;
      g.typed += typed;
    } else {
      groups.set(key, { q: e.q, count: 1, typed, last: e.at });
    }
  }
  return [...groups.values()].sort((a, b) => b.count - a.count || b.last.localeCompare(a.last)).slice(0, limit);
}

export type DayRow = { day: string; total: number; typed: number; gemini: number; unanswered: number };

// Số câu hỏi từng ngày (giờ VN), ngày mới nhất trước
export function byDay(entries: LogEntry[]): DayRow[] {
  const days = new Map<string, DayRow>();
  for (const e of entries) {
    const day = vnDate(e.at);
    const row = days.get(day) ?? { day, total: 0, typed: 0, gemini: 0, unanswered: 0 };
    row.total++;
    if (e.via === "typed") row.typed++;
    if (e.model) row.gemini++;
    if (isUnanswered(e)) row.unanswered++;
    days.set(day, row);
  }
  return [...days.values()].sort((a, b) => b.day.localeCompare(a.day));
}
