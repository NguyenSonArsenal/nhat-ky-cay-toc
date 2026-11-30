import { readFileSync } from "node:fs";
import path from "node:path";
import { site, zaloUrl } from "@/config/site";
import { milestones } from "@/content/milestones";
import { posts } from "@/content/posts";
import { questionKey, terms } from "./text";

// Kho dữ liệu của trợ lý: chỉ lấy từ nội dung thật trên site (FAQ, bài viết, mốc hành trình),
// để Gemini trả lời dựa vào đây chứ không tự nghĩ ra.

export type Doc = {
  kind: "faq" | "section" | "milestone";
  title: string; // tên bài / tên mốc
  url: string; // link bài viết hoặc video
  text: string; // nội dung gửi cho Gemini
  q?: string; // câu hỏi (chỉ FAQ)
};

const tiktokVideo = (id: string) => `${site.tiktok}/video/${id}`;
const attr = (tag: string, name: string) => new RegExp(`${name}="([^"]*)"`).exec(tag)?.[1] ?? "";

// MDX -> chữ thuần: <Quote> thành lời trích video, <Clip> thành link video, bỏ **đậm**
function mdxToText(src: string) {
  return src
    .replace(/<Quote([^>]*)>([\s\S]*?)<\/Quote>/g, (_, a: string, q: string) => {
      const day = attr(a, "day");
      return `(Trích video${day ? ` ${day}` : ""}): “${q.trim()}”`;
    })
    .replace(/<Clip\s([^>]*)\/>/g, (_, a: string) => {
      const caption = attr(a, "caption");
      return `[Video ${attr(a, "day")}${caption ? `: ${caption}` : ""}](${tiktokVideo(attr(a, "id"))})`;
    })
    .replace(/<\/?Clips>/g, "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// Mỗi bài cắt theo heading "## ", mỗi mục là một đoạn để tìm
function sections(slug: string) {
  let src = "";
  try {
    src = readFileSync(path.join(process.cwd(), "src", "content", "posts", `${slug}.mdx`), "utf8");
  } catch {
    return [];
  }
  return mdxToText(src)
    .split(/\n(?=## )/)
    .map((part) => {
      const m = /^## (.+)\n/.exec(part);
      return { heading: m ? m[1].trim() : "Mở đầu", body: (m ? part.slice(m[0].length) : part).trim() };
    })
    .filter((s) => s.body);
}

function buildDocs(): Doc[] {
  const docs: Doc[] = [];
  const seenFaq = new Set<string>();
  // Bài mới trước: câu FAQ trùng ở nhiều bài thì giữ câu của bài mới nhất (giống khối FAQ trang chủ).
  // Coi là trùng cả khi chỉ khác từ thừa ("bao lâu thì được đội mũ" = "bao lâu được đội mũ"),
  // không thì 2 câu khớp ngang nhau, matchFaq không chọn được câu nào.
  for (const p of [...posts].sort((a, b) => b.date.localeCompare(a.date))) {
    const url = `/bai-viet/${p.slug}`;
    for (const f of p.faq) {
      const key = questionKey(f.q);
      if (seenFaq.has(key)) continue;
      seenFaq.add(key);
      docs.push({ kind: "faq", title: p.title, url, q: f.q, text: `Hỏi: ${f.q}\nĐáp (lời Sơn): ${f.a}` });
    }
    docs.push({
      kind: "section",
      title: p.title,
      url,
      text: `Tóm tắt: ${p.tldr.join(" ")}\n${p.description}`,
    });
    for (const s of sections(p.slug)) {
      docs.push({ kind: "section", title: p.title, url, text: `Mục "${s.heading}":\n${s.body}` });
    }
  }
  for (const m of milestones) {
    docs.push({
      kind: "milestone",
      title: `Mốc ${m.label} (${m.date}): ${m.stage}`,
      url: m.video ?? "",
      text: `Mốc ${m.label} sau cấy (${m.date}), giai đoạn "${m.stage}": ${m.note}`,
    });
  }
  return docs;
}

// ── Tìm kiếm BM25: từ hiếm (rụng sốc, PRP) nặng điểm, từ phổ biến (cấy, tóc) nhẹ điểm ──

type Indexed = { doc: Doc; tf: Map<string, number>; len: number };
type Index = { items: Indexed[]; df: Map<string, number>; avgLen: number };

let cached: Index | null = null;

function getIndex(): Index {
  if (cached) return cached;
  const items = buildDocs().map((doc) => {
    // FAQ: lặp câu hỏi 2 lần để khớp câu hỏi được ưu tiên hơn khớp câu trả lời
    const list = terms(doc.kind === "faq" ? `${doc.q} ${doc.q} ${doc.text}` : `${doc.title} ${doc.text}`);
    const tf = new Map<string, number>();
    for (const t of list) tf.set(t, (tf.get(t) ?? 0) + 1);
    return { doc, tf, len: list.length };
  });
  const df = new Map<string, number>();
  for (const it of items) for (const t of it.tf.keys()) df.set(t, (df.get(t) ?? 0) + 1);
  const avgLen = items.reduce((s, it) => s + it.len, 0) / Math.max(1, items.length);
  cached = { items, df, avgLen };
  return cached;
}

const idf = (ix: Index, t: string) => {
  const n = ix.df.get(t) ?? 0;
  return Math.log(1 + (ix.items.length - n + 0.5) / (n + 0.5));
};

// Cặp từ ("rung_soc") khớp thì đáng tin hơn từ đơn
const weight = (t: string) => (t.includes("_") ? 1.5 : 1);

export function search(query: string, limit = 6): Doc[] {
  const ix = getIndex();
  const qs = [...new Set(terms(query))];
  if (qs.length === 0) return [];
  const k1 = 1.2;
  const b = 0.75;
  return ix.items
    .map((it) => {
      let score = 0;
      for (const t of qs) {
        const f = it.tf.get(t);
        if (!f) continue;
        score += weight(t) * idf(ix, t) * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * it.len) / ix.avgLen)));
      }
      return { doc: it.doc, score };
    })
    .filter((r) => r.score > 1)
    .sort((x, y) => y.score - x.score)
    .slice(0, limit)
    .map((r) => r.doc);
}

// Câu khách hỏi gần như trùng một câu FAQ có sẵn -> trả lời luôn bằng lời Sơn, không tốn lượt Gemini.
// Khớp 2 chiều theo trọng số từ hiếm: từ trong FAQ phải có trong câu hỏi, và ngược lại.
// Câu hỏi có thêm chi tiết riêng (vd "...nếu bị tiểu đường") sẽ không khớp, để Gemini trả lời.
// Như banghang: câu đứng đầu phải hơn hẳn câu thứ hai, không thì coi là chưa chắc.
export function matchFaq(query: string): Doc | null {
  const ix = getIndex();
  const qs = new Set(terms(query).filter((t) => !t.includes("_")));
  if (qs.size === 0) return null;
  const sum = (set: Iterable<string>) => [...set].reduce((s, t) => s + idf(ix, t), 0);
  const qWeight = sum(qs);
  let best: Doc | null = null;
  let bestScore = 0;
  let second = 0;
  for (const { doc } of ix.items) {
    if (doc.kind !== "faq" || !doc.q) continue;
    const fs = new Set(terms(doc.q).filter((t) => !t.includes("_")));
    const common = sum([...fs].filter((t) => qs.has(t)));
    const score = Math.min(common / sum(fs), common / qWeight);
    if (score > bestScore) {
      second = bestScore;
      bestScore = score;
      best = doc;
    } else if (score > second) {
      second = score;
    }
  }
  return best && bestScore >= 0.8 && bestScore >= second * 1.5 ? best : null;
}

// Thông tin chung luôn gửi kèm cho Gemini (lấy từ config/site.ts)
export function siteFacts() {
  return [
    `- Chủ site: ${site.author} (${site.nickname}), ${site.tagline.toLowerCase()}.`,
    `- Cấy tóc tự thân ngày ${site.surgeryDate}, ${site.grafts.toLocaleString("vi-VN")} nang, tại ${site.clinic} (${site.doctor}).`,
    `- Hiện là tháng thứ ${site.currentMonth} sau cấy, nhật ký cập nhật mốc tiếp theo ngày ${site.nextUpdate}.`,
    `- Ưu đãi: ai định cấy ở ${site.clinic} thì nhắn Zalo cho Sơn để nhận mã giảm ${site.discount}, đọc mã lúc đặt lịch tư vấn ở phòng khám.`,
    zaloUrl && `- Zalo của Sơn: [Nhắn Zalo](${zaloUrl})`,
    `- TikTok nhật ký: [${site.tiktokHandle}](${site.tiktok})`,
    `- Trang liên hệ: [Liên hệ](/lien-he)`,
  ]
    .filter(Boolean)
    .join("\n");
}

// Đoạn dữ liệu gửi cho Gemini, kèm link để Gemini dẫn lại đúng link
export function formatDocs(docs: Doc[]) {
  return docs
    .map((d, i) => {
      const source = d.kind === "milestone" ? d.title : `Bài "${d.title}"`;
      return `[${i + 1}] ${source}${d.url ? ` — link: ${d.url}` : ""}\n${d.text}`;
    })
    .join("\n\n");
}
