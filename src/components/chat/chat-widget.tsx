"use client";

import { faArrowsRotate, faPaperPlane, faRobot, faXmark } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { usePathname } from "next/navigation";
import { type FormEvent, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { topQuestions } from "@/content/top-questions";
import { ChatText } from "./chat-text";

// Khung trợ lý AI hỏi đáp về nhật ký cấy tóc (giao diện học từ ô chat CRM + Trợ lý AI banghang.net).
// Mở bằng nút OpenChatButton (gửi sự kiện OPEN_CHAT_EVENT) hoặc link có ?chat=1 (để share lên Facebook).
// Hội thoại lưu trong trình duyệt 24 giờ, tải lại trang vẫn còn; nút "Cuộc trò chuyện mới" để xoá.

export const OPEN_CHAT_EVENT = "nkct:open-chat";

type Msg = { role: "user" | "assistant"; text: string; error?: boolean };

const STORE_KEY = "nkct-chat";
const STORE_TTL = 24 * 60 * 60 * 1000;
const STORE_MAX = 30;

const GREETING =
  "Chào bạn! Mình là trợ lý AI của Nhật Ký Cấy Tóc. Mình trả lời dựa trên nhật ký thật của Sơn: cấy có đau không, chi phí, rụng sốc, bao lâu tóc mọc... Bạn muốn hỏi gì?";

// Câu gợi ý cho khách chưa biết hỏi gì: 10 câu hay gặp (trùng FAQ có sẵn nên trả lời ngay, không tốn lượt Gemini)
// + câu xin mã giảm giá. Câu nào khách đã hỏi trong cuộc trò chuyện thì không gợi ý lại.
const SUGGESTIONS = [...topQuestions.slice(0, 3), "Làm sao để nhận mã giảm giá?", ...topQuestions.slice(3)];
const SUGGEST_FIRST = 3; // số câu hiện sẵn, còn lại bấm "Xem thêm"

const sameQuestion = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function loadMsgs(): Msg[] {
  if (typeof window === "undefined") return [];
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) ?? "null") as { t: number; msgs: Msg[] } | null;
    if (saved && Date.now() - saved.t < STORE_TTL && Array.isArray(saved.msgs)) return saved.msgs;
  } catch {
    // trình duyệt chặn lưu trữ thì thôi, chat vẫn chạy
  }
  return [];
}

function saveMsgs(msgs: Msg[]) {
  try {
    if (msgs.length) localStorage.setItem(STORE_KEY, JSON.stringify({ t: Date.now(), msgs: msgs.slice(-STORE_MAX) }));
    else localStorage.removeItem(STORE_KEY);
  } catch {
    // bỏ qua
  }
}

export function ChatWidget() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  // Khung chỉ hiện khi mở nên server và trình duyệt render giống nhau (đều chưa hiện), đọc localStorage ở đây không lệch
  const [msgs, setMsgs] = useState<Msg[]>(loadMsgs);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState(-1); // vị trí câu trả lời đang hiện dần
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_CHAT_EVENT, onOpen);
    // Link có ?chat=1 thì tự mở khung chat, rồi bỏ tham số đi để tải lại trang không mở nữa
    const url = new URL(window.location.href);
    if (url.searchParams.get("chat") === "1") {
      url.searchParams.delete("chat");
      window.history.replaceState(window.history.state, "", url);
      window.dispatchEvent(new Event(OPEN_CHAT_EVENT));
    }
    return () => window.removeEventListener(OPEN_CHAT_EVENT, onOpen);
  }, []);

  useEffect(() => {
    if (!busy) saveMsgs(msgs);
  }, [msgs, busy]);

  const scrollToEnd = useCallback(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, []);

  useEffect(() => {
    if (!open) return;
    scrollToEnd();
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, scrollToEnd]);

  useEffect(scrollToEnd, [msgs, scrollToEnd]);

  // Điện thoại: khung chat che cả màn hình, bấm link bài viết thì đóng lại để thấy bài
  const closeOnMobile = useCallback(() => {
    if (window.matchMedia("(max-width: 767px)").matches) setOpen(false);
  }, []);

  // via: khách bấm câu gợi ý hay tự gõ, ghi vào log để biết khách thật sự quan tâm gì
  async function ask(raw: string, via: "suggestion" | "typed" = "typed") {
    const question = raw.trim();
    if (!question || busy) return;
    const history = msgs.filter((m) => !m.error).slice(-6).map((m) => ({ role: m.role, content: m.text }));
    const at = msgs.length + 1;
    setMsgs((m) => [...m, { role: "user", text: question }, { role: "assistant", text: "" }]);
    setLive(at);
    setInput("");
    setBusy(true);
    const setAnswer = (fn: (t: string) => string, error = false) =>
      setMsgs((m) => m.map((x, i) => (i === at ? { ...x, text: fn(x.text), error } : x)));
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, history, via }),
      });
      if (!res.ok || !res.body) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? "");
      }
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        setAnswer((t) => t + value);
      }
    } catch (e) {
      const message = e instanceof Error && e.message ? e.message : "Mạng chập chờn, bạn hỏi lại giúp mình nhé.";
      setAnswer(() => message, true);
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    ask(input);
  }

  function reset() {
    setMsgs([]);
    setLive(-1);
    inputRef.current?.focus();
  }

  // Trang quản trị không cần nút trợ lý
  if (pathname.startsWith("/quan-tri")) return null;
  if (!open) return <Launcher onOpen={() => setOpen(true)} />;

  const suggestions = SUGGESTIONS.filter((s) => !msgs.some((m) => m.role === "user" && sameQuestion(m.text, s)));

  return (
    <div
      role="dialog"
      aria-label="Trợ lý AI"
      className="fixed inset-0 z-50 flex flex-col bg-white md:inset-auto md:right-6 md:bottom-6 md:h-[min(600px,calc(100vh-3rem))] md:w-[380px] md:overflow-hidden md:rounded-2xl md:border md:border-line md:shadow-2xl"
    >
      <div className="flex items-center gap-3 bg-primary px-4 py-3 text-white">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/15">
          <FontAwesomeIcon icon={faRobot} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold">Trợ lý AI</p>
          <p className="truncate text-xs text-white/80">Trả lời từ nhật ký cấy tóc của Sơn</p>
        </div>
        <button
          type="button"
          onClick={reset}
          disabled={busy}
          aria-label="Cuộc trò chuyện mới"
          title="Cuộc trò chuyện mới"
          className="grid h-8 w-8 cursor-pointer place-items-center rounded-full transition hover:bg-white/15 disabled:opacity-50"
        >
          <FontAwesomeIcon icon={faArrowsRotate} />
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Đóng trợ lý"
          className="grid h-8 w-8 cursor-pointer place-items-center rounded-full text-lg transition hover:bg-white/15"
        >
          <FontAwesomeIcon icon={faXmark} />
        </button>
      </div>

      <div ref={listRef} aria-live="polite" className="flex-1 space-y-3 overflow-y-auto bg-paper px-4 py-4 text-[13px] leading-relaxed">
        <Bubble role="assistant">{GREETING}</Bubble>
        {msgs.map((m, i) => (
          <Bubble key={i} role={m.role} error={m.error}>
            {m.role === "assistant" && !m.text ? (
              <TypingDots />
            ) : m.role === "assistant" && !m.error ? (
              <ChatText text={m.text} animate={i === live} onProgress={scrollToEnd} onNavigate={closeOnMobile} />
            ) : (
              m.text
            )}
          </Bubble>
        ))}
        {/* Gợi ý luôn nằm dưới câu trả lời mới nhất; key theo số tin để mỗi lượt mới lại thu gọn "Xem thêm" */}
        {!busy && suggestions.length > 0 && (
          <Suggestions
            key={msgs.length}
            title={msgs.length ? "Bạn có thể hỏi tiếp:" : "Bạn có thể hỏi:"}
            items={suggestions}
            onPick={(q) => ask(q, "suggestion")}
          />
        )}
      </div>

      <p className="border-t border-line bg-white px-4 py-2 text-[11px] leading-snug text-muted">
        AI tóm tắt từ nhật ký của Sơn, chỉ để tham khảo, không thay lời bác sĩ, nên mọi người hoan hỉ nhé.
      </p>
      <form
        onSubmit={onSubmit}
        className="flex gap-2 border-t border-line bg-white px-3 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]"
      >
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={500}
          placeholder="Hỏi về cấy tóc..."
          aria-label="Câu hỏi"
          className="min-w-0 flex-1 rounded-lg border border-line bg-white px-3 py-2 text-base text-ink outline-none focus:border-primary md:text-sm"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          aria-label="Gửi"
          className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-lg bg-primary text-white transition hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          <FontAwesomeIcon icon={faPaperPlane} />
        </button>
      </form>
    </div>
  );
}

const chipClass =
  "cursor-pointer rounded-full border border-primary/40 bg-white px-3 py-1.5 text-left text-xs font-medium text-primary transition hover:border-primary hover:bg-primary-soft";

function Suggestions({ title, items, onPick }: { title: string; items: string[]; onPick: (q: string) => void }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, SUGGEST_FIRST);
  return (
    <div>
      <p className="mb-2 text-xs text-muted">{title}</p>
      <div className="flex flex-wrap gap-2">
        {shown.map((q) => (
          <button key={q} type="button" onClick={() => onPick(q)} className={chipClass}>
            {q}
          </button>
        ))}
        {!all && items.length > SUGGEST_FIRST && (
          <button
            type="button"
            onClick={() => setAll(true)}
            className="cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium text-muted transition hover:text-primary"
          >
            Xem thêm {items.length - SUGGEST_FIRST} câu
          </button>
        )}
      </div>
    </div>
  );
}

const TEASER_KEY = "nkct-chat-teaser";

// Nút mở trợ lý ở góc phải dưới (chỉ máy tính; điện thoại dùng nút trên thanh đáy MobileCtaBar).
// Có chữ "Hỏi trợ lý AI" cho dễ hiểu, sau vài giây bật lời chào nhỏ bên trái nút (không che cụm nút liên hệ phía trên);
// bấm × thì không hiện lại nữa.
function Launcher({ onOpen }: { onOpen: () => void }) {
  const [teaser, setTeaser] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(TEASER_KEY)) return;
    } catch {
      // không đọc được thì vẫn hiện lời chào
    }
    const id = setTimeout(() => setTeaser(true), 4000);
    return () => clearTimeout(id);
  }, []);

  function dismiss() {
    setTeaser(false);
    try {
      localStorage.setItem(TEASER_KEY, "1");
    } catch {
      // bỏ qua
    }
  }

  return (
    <div className="fixed right-6 bottom-6 z-40 hidden items-end gap-3 md:flex">
      {teaser && (
        <div className="relative w-64 rounded-2xl rounded-br-sm border border-line bg-white p-3 pr-8 text-sm leading-snug text-body shadow-xl">
          <button type="button" onClick={onOpen} className="cursor-pointer text-left">
            <span className="font-semibold text-ink">Đang lăn tăn chuyện cấy tóc?</span> Hỏi trợ lý AI nhé, trả lời từ
            nhật ký thật của Sơn.
          </button>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Ẩn lời chào"
            className="absolute top-1.5 right-1.5 grid h-6 w-6 cursor-pointer place-items-center rounded-full text-xs text-muted transition hover:bg-paper hover:text-ink"
          >
            <FontAwesomeIcon icon={faXmark} />
          </button>
        </div>
      )}
      <button
        type="button"
        onClick={onOpen}
        className="flex cursor-pointer items-center gap-2 rounded-full bg-primary py-3 pr-5 pl-4 text-sm font-semibold text-white shadow-lg transition hover:bg-primary-dark"
      >
        <FontAwesomeIcon icon={faRobot} className="text-base" />
        Hỏi trợ lý AI
      </button>
    </div>
  );
}

function Bubble({ role, error, children }: { role: Msg["role"]; error?: boolean; children: ReactNode }) {
  if (role === "user")
    return (
      <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-3 py-2 break-words whitespace-pre-wrap text-white">
        {children}
      </div>
    );
  return (
    <div
      className={`w-fit max-w-[90%] rounded-2xl rounded-bl-sm border bg-white px-3 py-2 break-words ${
        error ? "border-primary/40 text-primary" : "border-line text-body"
      }`}
    >
      {children}
    </div>
  );
}

function TypingDots() {
  return (
    <span className="flex gap-1 py-1.5" aria-label="Đang trả lời">
      {[0, 1, 2].map((i) => (
        <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted" style={{ animationDelay: `${i * 0.15}s` }} />
      ))}
    </span>
  );
}

// Nút mở trợ lý, đặt ở đâu cũng được (cụm nút nổi, trang liên hệ...)
export function OpenChatButton({ className, children, label }: { className?: string; children: ReactNode; label?: string }) {
  return (
    <button type="button" aria-label={label} onClick={() => window.dispatchEvent(new Event(OPEN_CHAT_EVENT))} className={className}>
      {children}
    </button>
  );
}
