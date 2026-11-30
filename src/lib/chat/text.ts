// Xử lý chữ tiếng Việt cho trợ lý hỏi đáp (học từ ChatAiContextService của banghang.net):
// bỏ dấu để gõ không dấu vẫn khớp, đổi chữ viết tắt, bỏ từ thừa, ghép cặp từ liền nhau, che SĐT/email.

// "Rụng Sốc" -> "rung soc"
export function fold(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase();
}

// Chữ viết tắt hay gặp khi chat (đã bỏ dấu)
const ALIASES: Record<string, string> = {
  ko: "khong",
  k: "khong",
  kh: "khong",
  hok: "khong",
  bn: "bao nhieu",
  bnhieu: "bao nhieu",
  dc: "duoc",
  j: "gi",
  ae: "anh em",
  mino: "minoxidil",
  tr: "trieu",
};

// Từ chào hỏi, xưng hô: có trong gần như mọi câu nên bỏ khi tìm
const STOPWORDS = new Set(
  "a ah ak ha oi ban minh toi em anh chi ad admin cho hoi voi nhe nha nhi vay the thi la ma va cua nhung cac mot".split(" "),
);

// Từng chữ đã bỏ dấu, đã đổi chữ viết tắt: "Cấy có đau ko?" -> ["cay", "co", "dau", "khong"]
export function words(s: string) {
  return fold(s)
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .flatMap((w) => (ALIASES[w] ?? w).split(" "));
}

// Từ khoá để tìm: từ đơn + cặp từ liền nhau ("rung_soc"), vì tiếng Việt một từ thường gồm hai chữ.
// Cặp chỉ ghép từ hai chữ đứng sát nhau trong câu gốc, gặp từ thừa thì ngắt.
export function terms(s: string) {
  const out: string[] = [];
  let prev = "";
  for (const w of words(s)) {
    if (STOPWORDS.has(w)) {
      prev = "";
      continue;
    }
    out.push(w);
    if (prev) out.push(`${prev}_${w}`);
    prev = w;
  }
  return out;
}

// Khoá gộp câu hỏi na ná nhau: cùng bộ từ (bỏ dấu, bỏ từ thừa, không kể thứ tự).
// "Sau cấy tóc bao lâu thì được đội mũ?" và "sau cay toc bao lau duoc doi mu" cùng một khoá.
export function questionKey(q: string) {
  return [...new Set(terms(q).filter((t) => !t.includes("_")))].sort().join(" ") || fold(q).trim();
}

// Che SĐT và email trước khi gửi cho Gemini hoặc ghi log
export function redact(s: string) {
  return s
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]")
    .replace(/(?:\+?84|\b0)(?:[\s.-]?\d){8,10}\b/g, "[SĐT]");
}
