"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import { site, zaloUrl } from "@/config/site";

// Chữ trả lời của trợ lý: hiện dần từng chữ như đang gõ, "- " đầu dòng thành danh sách, [chữ](link) thành link.
// Chỉ link trong site, TikTok, Facebook, Zalo của Sơn mới thành link bấm được (học từ safeUrl của banghang),
// link lạ thì hiện chữ thường.

const EXTERNAL = [site.tiktok, site.facebook, zaloUrl].filter(Boolean);

function safeHref(url: string) {
  if (/^\/(?!\/)/.test(url)) return { href: url, internal: true };
  if (EXTERNAL.some((prefix) => url.startsWith(prefix))) return { href: url, internal: false };
  return null;
}

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;
const linkClass = "font-medium text-primary hover:text-primary-dark";

function inline(text: string, onNavigate?: () => void) {
  const clean = text.replace(/\*\*/g, "");
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of clean.matchAll(LINK)) {
    out.push(clean.slice(last, m.index));
    const target = safeHref(m[2]);
    if (!target) out.push(m[1]);
    else if (target.internal)
      out.push(
        <Link key={m.index} href={target.href} onClick={onNavigate} className={linkClass}>
          {m[1]}
        </Link>,
      );
    else
      out.push(
        <a key={m.index} href={target.href} target="_blank" rel="noopener noreferrer" className={linkClass}>
          {m[1]}
        </a>,
      );
    last = m.index + m[0].length;
  }
  out.push(clean.slice(last));
  return out;
}

// Đang gõ dở một link ("[Bài vi") thì tạm giấu phần đó, gõ xong mới hiện thành link
const hidePartialLink = (s: string) => {
  const open = s.lastIndexOf("[");
  return open >= 0 && !/\]\([^)]*\)/.test(s.slice(open)) ? s.slice(0, open) : s;
};

function render(text: string, onNavigate?: () => void) {
  const blocks: ReactNode[] = [];
  let items: string[] = [];
  const flush = () => {
    if (items.length)
      blocks.push(
        <ul key={blocks.length} className="my-1 list-disc space-y-0.5 pl-5 marker:text-primary">
          {items.map((it, i) => (
            <li key={i}>{inline(it, onNavigate)}</li>
          ))}
        </ul>,
      );
    items = [];
  };
  for (const line of text.split("\n")) {
    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
    if (bullet) {
      items.push(bullet[1]);
      continue;
    }
    flush();
    if (line.trim())
      blocks.push(
        <p key={blocks.length} className="my-1">
          {inline(line, onNavigate)}
        </p>,
      );
  }
  flush();
  return blocks;
}

type Props = {
  text: string;
  animate: boolean; // câu đang trả lời trong phiên này thì hiện dần; câu cũ tải lại thì hiện luôn
  onProgress?: () => void;
  onNavigate?: () => void;
};

export function ChatText({ text, animate, onProgress, onNavigate }: Props) {
  const [shown, setShown] = useState(animate ? 0 : text.length);

  useEffect(() => {
    if (!animate || shown >= text.length) return;
    // Còn nhiều chữ chưa hiện thì hiện nhanh hơn, để không bị tụt lại xa so với chữ Gemini gửi về
    const id = requestAnimationFrame(() =>
      setShown((s) => Math.min(text.length, s + Math.max(1, Math.ceil((text.length - s) / 25)))),
    );
    return () => cancelAnimationFrame(id);
  }, [animate, shown, text]);

  useEffect(() => {
    onProgress?.();
  }, [shown, onProgress]);

  return <>{render(animate ? hidePartialLink(text.slice(0, shown)) : text, onNavigate)}</>;
}
