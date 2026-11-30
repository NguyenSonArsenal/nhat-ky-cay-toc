import type { Metadata } from "next";
import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { hasAdminPassword, isAdmin } from "@/lib/chat/admin-auth";
import { aiDailyLimit, vnDate } from "@/lib/chat/guard";
import { byDay, dayRange, groupQuestions, isUnanswered, type LogEntry, readLogs } from "@/lib/chat/log-stats";
import { fold } from "@/lib/chat/text";
import { logout } from "./actions";
import { LoginForm } from "./login-form";

// Trang quản trị: thống kê + xem lại câu hỏi khách gửi cho trợ lý AI (đọc từ data/chat-logs.jsonl).
// Cần mật khẩu ADMIN_PASSWORD trong .env.local. Không có link nào trỏ tới, không cho Google index.

export const metadata: Metadata = {
  title: "Quản trị hỏi đáp",
  robots: { index: false, follow: false },
};

const PATH = "/quan-tri/hoi-dap";
const PER_PAGE = 30;

const RANGES = [
  { key: "hom-nay", label: "Hôm nay", days: 1 },
  { key: "7-ngay", label: "7 ngày", days: 7 },
  { key: "30-ngay", label: "30 ngày", days: 30 },
  { key: "tat-ca", label: "Tất cả", days: 0 },
];

const FILTERS = [
  { key: "", label: "Tất cả" },
  { key: "tu-go", label: "Khách tự gõ" },
  { key: "chua-tra-loi", label: "Bot chưa trả lời được" },
];

const MODE_LABEL: Record<LogEntry["mode"], string> = {
  faq: "FAQ có sẵn",
  ai: "Gemini",
  cache: "Nhớ sẵn",
  fallback: "Dự phòng",
};

type Params = { ky: string; loc: string; q: string; trang: number };

export default function AdminChatPage({ searchParams }: PageProps<"/quan-tri/hoi-dap">) {
  return (
    <section className="mx-auto max-w-6xl px-4 pt-8 pb-16">
      <Suspense fallback={<p className="text-sm text-muted">Đang tải...</p>}>
        <Content searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/quan-tri/hoi-dap">["searchParams"] }) {
  if (!hasAdminPassword()) {
    return (
      <Notice>
        Chưa đặt mật khẩu quản trị. Thêm dòng <code className="font-mono">ADMIN_PASSWORD=...</code> vào file{" "}
        <code className="font-mono">.env.local</code> rồi tải lại trang.
      </Notice>
    );
  }
  if (!(await isAdmin())) return <LoginForm />;

  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const params: Params = {
    ky: RANGES.some((r) => r.key === one(sp.ky)) ? one(sp.ky) : "7-ngay",
    loc: one(sp.loc),
    q: one(sp.q).trim(),
    trang: Math.max(1, Number(one(sp.trang)) || 1),
  };

  const all = await readLogs();
  const { today, from } = dayRange(RANGES.find((r) => r.key === params.ky)!.days);
  const inRange = all.filter((e) => !from || vnDate(e.at) >= from);

  const typed = inRange.filter((e) => e.via === "typed").length;
  const unanswered = inRange.filter(isUnanswered).length;
  const people = new Set(inRange.map((e) => e.ip)).size;
  const geminiToday = all.filter((e) => e.model && vnDate(e.at) === today).length;
  const modes = (Object.keys(MODE_LABEL) as LogEntry["mode"][]).map((m) => ({
    mode: m,
    count: inRange.filter((e) => e.mode === m).length,
  }));

  // Danh sách: lọc thêm theo loại câu hỏi và từ khoá (gõ không dấu vẫn tìm được)
  const keyword = fold(params.q);
  const list = inRange.filter(
    (e) =>
      (params.loc !== "tu-go" || e.via === "typed") &&
      (params.loc !== "chua-tra-loi" || isUnanswered(e)) &&
      (!keyword || fold(`${e.q} ${e.a}`).includes(keyword)),
  );
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  const page = Math.min(params.trang, pages);
  const shown = list.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-ink">Hỏi đáp trợ lý AI</h1>
          <p className="mt-1 text-sm text-muted">Khách hỏi gì, bot trả lời thế nào. Giờ theo giờ Việt Nam.</p>
        </div>
        <form action={logout}>
          <button
            type="submit"
            className="cursor-pointer rounded-lg border border-line bg-white px-4 py-2 text-sm font-medium text-body transition hover:border-primary hover:text-primary"
          >
            Đăng xuất
          </button>
        </form>
      </div>

      <nav className="flex flex-wrap gap-2" aria-label="Khoảng thời gian">
        {RANGES.map((r) => (
          <Pill key={r.key} href={url(params, { ky: r.key, trang: 1 })} active={r.key === params.ky}>
            {r.label}
          </Pill>
        ))}
      </nav>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        <Stat label="Câu hỏi" value={inRange.length} />
        <Stat label="Người hỏi (theo IP)" value={people} />
        <Stat label="Khách tự gõ" value={typed} />
        <Stat label="Bấm câu gợi ý" value={inRange.length - typed} />
        <Stat label="Bot chưa trả lời được" value={unanswered} highlight={unanswered > 0} />
        <Stat label="Lượt Gemini hôm nay" value={`${geminiToday}/${aiDailyLimit()}`} />
      </div>

      <p className="text-sm text-muted">
        Cách bot trả lời:{" "}
        {modes.map((m, i) => (
          <span key={m.mode}>
            {i > 0 && " · "}
            {MODE_LABEL[m.mode]} <b className="text-ink">{m.count}</b>
          </span>
        ))}
      </p>

      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <Card title="Hỏi nhiều nhất" note="Câu na ná nhau được gộp làm một">
          {inRange.length === 0 ? (
            <Empty />
          ) : (
            <ol className="divide-y divide-line">
              {groupQuestions(inRange).map((g, i) => (
                <li key={g.q} className="flex items-baseline gap-3 py-2 text-sm">
                  <span className="w-5 shrink-0 text-muted">{i + 1}</span>
                  <span className="flex-1 text-ink">{g.q}</span>
                  <span className="shrink-0 text-xs text-muted">{g.typed ? `${g.typed} tự gõ` : "gợi ý"}</span>
                  <b className="w-8 shrink-0 text-right text-ink">{g.count}</b>
                </li>
              ))}
            </ol>
          )}
        </Card>

        <Card title="Theo ngày">
          {inRange.length === 0 ? (
            <Empty />
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted">
                  <th className="py-1.5 font-medium">Ngày</th>
                  <th className="py-1.5 text-right font-medium">Câu hỏi</th>
                  <th className="py-1.5 text-right font-medium">Tự gõ</th>
                  <th className="py-1.5 text-right font-medium">Gemini</th>
                  <th className="py-1.5 text-right font-medium">Chưa trả lời</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {byDay(inRange).map((d) => (
                  <tr key={d.day}>
                    <td className="py-1.5 text-ink">{d.day.split("-").reverse().join("/")}</td>
                    <td className="py-1.5 text-right font-semibold text-ink">{d.total}</td>
                    <td className="py-1.5 text-right">{d.typed}</td>
                    <td className="py-1.5 text-right">{d.gemini}</td>
                    <td className={`py-1.5 text-right ${d.unanswered ? "font-semibold text-primary" : ""}`}>{d.unanswered}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>

      <Card title={`Danh sách câu hỏi (${list.length})`}>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {FILTERS.map((f) => (
            <Pill key={f.key} href={url(params, { loc: f.key, trang: 1 })} active={f.key === params.loc}>
              {f.label}
            </Pill>
          ))}
          <form action={PATH} className="ml-auto flex w-full gap-2 sm:w-auto">
            <input type="hidden" name="ky" value={params.ky} />
            {params.loc && <input type="hidden" name="loc" value={params.loc} />}
            <input
              name="q"
              defaultValue={params.q}
              placeholder="Tìm trong câu hỏi, câu trả lời..."
              aria-label="Tìm kiếm"
              className="min-w-0 flex-1 rounded-lg border border-line bg-white px-3 py-1.5 text-base text-ink outline-none focus:border-primary sm:w-64 md:text-sm"
            />
            <button
              type="submit"
              className="cursor-pointer rounded-lg bg-primary px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-primary-dark"
            >
              Tìm
            </button>
          </form>
        </div>

        {shown.length === 0 ? (
          <Empty />
        ) : (
          <ul className="divide-y divide-line">
            {shown.map((e, i) => (
              <li key={`${e.at}-${i}`} className="py-3">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                  <span>{formatTime(e.at)}</span>
                  <Badge>{e.via === "typed" ? "Tự gõ" : "Gợi ý"}</Badge>
                  <Badge>{MODE_LABEL[e.mode]}</Badge>
                  {isUnanswered(e) && <Badge warn>Chưa trả lời được</Badge>}
                  <span>{e.ip}</span>
                  <span>{(e.ms / 1000).toFixed(1)}s</span>
                </div>
                <p className="mt-1 text-sm font-semibold text-ink">{e.q}</p>
                <details className="mt-1">
                  <summary className="cursor-pointer text-xs font-medium text-primary hover:text-primary-dark">
                    Xem câu trả lời
                  </summary>
                  <p className="mt-2 rounded-lg bg-paper p-3 text-[13px] leading-relaxed whitespace-pre-wrap">{e.a}</p>
                </details>
              </li>
            ))}
          </ul>
        )}

        {pages > 1 && (
          <div className="mt-4 flex items-center justify-between text-sm">
            {page > 1 ? <Pill href={url(params, { trang: page - 1 })}>← Trước</Pill> : <span />}
            <span className="text-muted">
              Trang {page}/{pages}
            </span>
            {page < pages ? <Pill href={url(params, { trang: page + 1 })}>Sau →</Pill> : <span />}
          </div>
        )}
      </Card>
    </div>
  );
}

// Link giữ nguyên các bộ lọc đang chọn, chỉ đổi phần truyền vào
function url(params: Params, patch: Partial<Params>) {
  const next = { ...params, ...patch };
  const qs = new URLSearchParams();
  if (next.ky !== "7-ngay") qs.set("ky", next.ky);
  if (next.loc) qs.set("loc", next.loc);
  if (next.q) qs.set("q", next.q);
  if (next.trang > 1) qs.set("trang", String(next.trang));
  const s = qs.toString();
  return s ? `${PATH}?${s}` : PATH;
}

const formatTime = (at: string) =>
  new Date(at).toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

function Pill({ href, active, children }: { href: string; active?: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${
        active ? "border-primary bg-primary text-white" : "border-line bg-white text-body hover:border-primary hover:text-primary"
      }`}
    >
      {children}
    </Link>
  );
}

function Stat({ label, value, highlight }: { label: string; value: ReactNode; highlight?: boolean }) {
  return (
    <div className="rounded-xl border border-line bg-white p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className={`mt-1 text-2xl font-extrabold ${highlight ? "text-primary" : "text-ink"}`}>{value}</p>
    </div>
  );
}

function Card({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-5">
      <h2 className="font-bold text-ink">{title}</h2>
      {note && <p className="text-xs text-muted">{note}</p>}
      <div className="mt-3">{children}</div>
    </div>
  );
}

function Badge({ warn, children }: { warn?: boolean; children: ReactNode }) {
  return (
    <span className={`rounded-full px-2 py-0.5 font-medium ${warn ? "bg-primary-soft text-primary" : "bg-paper text-body"}`}>
      {children}
    </span>
  );
}

function Empty() {
  return <p className="py-4 text-sm text-muted">Chưa có câu hỏi nào.</p>;
}

function Notice({ children }: { children: ReactNode }) {
  return <p className="mx-auto mt-6 max-w-lg rounded-2xl border border-line bg-white p-6 text-sm">{children}</p>;
}
