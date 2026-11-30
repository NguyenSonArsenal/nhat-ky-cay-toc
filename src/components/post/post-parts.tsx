import { faFacebookF, faTiktok } from "@fortawesome/free-brands-svg-icons";
import { faBolt, faChevronDown, faCommentDots, faTicket } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Image from "next/image";
import Link from "next/link";
import type { Faq, PostMeta } from "@/content/posts";
import { contactUrl, site, zaloUrl } from "@/config/site";
import type { TocItem } from "@/lib/post-source";

// Đánh số mục lục: h2 là 1., 2.; h3 nằm dưới h2 là 1.1., 1.2.
function numberToc(items: TocItem[]) {
  let h2 = 0;
  let h3 = 0;
  return items.map((t) => {
    if (t.level === 3) h3++;
    else [h2, h3] = [h2 + 1, 0];
    return { ...t, num: t.level === 3 ? `${h2}.${h3}.` : `${h2}.` };
  });
}

// Mục lục kiểu cellphones.com.vn: nền xám nhạt, mục đánh số, nút Ẩn/Hiện bên phải.
// Mở sẵn, bấm để thu gọn (không cần JavaScript)
export function Toc({ items }: { items: TocItem[] }) {
  const numbered = numberToc(items);

  return (
    <details open className="group rounded-lg bg-ink/5 px-4 py-3">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden">
        <span className="text-lg font-semibold text-ink">Mục lục</span>
        <span className="inline-flex items-center gap-1 text-sm text-ink">
          <span className="group-open:hidden">Hiện</span>
          <span className="hidden group-open:inline">Ẩn</span>
          <FontAwesomeIcon icon={faChevronDown} className="text-[10px] transition group-open:rotate-180" />
        </span>
      </summary>
      <ol className="mt-2 space-y-1.5 text-sm leading-snug">
        {numbered.map((t) => (
          <li key={t.id} className={t.level === 3 ? "pl-5" : ""}>
            <a href={`#${t.id}`} className="text-ink">
              {t.num} {t.text}
            </a>
          </li>
        ))}
      </ol>
    </details>
  );
}

export function Tldr({ points }: { points: string[] }) {
  return (
    <section className="mt-8 rounded-2xl border-l-4 border-ink bg-white px-6 py-5 shadow-sm">
      <h2 className="flex items-center gap-2 text-xl font-bold text-ink">
        <FontAwesomeIcon icon={faBolt} className="text-base" />
        Tóm tắt nhanh
      </h2>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm leading-snug marker:text-ink">
        {points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
    </section>
  );
}

// Câu hỏi đánh số, bấm để mở câu trả lời
export function FaqList({ items }: { items: Faq[] }) {
  return (
    <section id="faq" className="mt-10 scroll-mt-28">
      <h2 className="mb-4 text-xl font-bold text-ink">Câu hỏi anh em hay hỏi</h2>
      <div className="divide-y divide-line border-y border-line">
        {items.map((f, i) => (
          <details key={f.q} className="group py-2">
            <summary className="flex cursor-pointer list-none items-start gap-4 [&::-webkit-details-marker]:hidden">
              <span className="w-5 shrink-0 text-sm leading-6 text-ink">{i + 1}</span>
              <span className="flex-1 text-sm leading-6 text-ink">{f.q}</span>
              <span className="text-xl leading-6 text-ink transition group-open:rotate-45">+</span>
            </summary>
            <p className="mt-1 pb-1 pl-9 text-sm leading-relaxed">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function AuthorBox() {
  const socials = [
    { href: site.tiktok, label: "TikTok", icon: faTiktok },
    { href: site.facebook, label: "Facebook", icon: faFacebookF },
    { href: zaloUrl, label: "Zalo", icon: faCommentDots },
  ].filter((s) => s.href);
  return (
    <section className="mt-10 grid items-center gap-6 rounded-3xl bg-gradient-to-br from-primary-soft to-paper p-6 md:grid-cols-[1fr_auto] md:p-10">
      <div>
        <p className="text-3xl font-extrabold text-primary">{site.nickname}</p>
        <div className="mt-3 flex gap-3 text-ink">
          {socials.map((s) => (
            <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label} className="hover:text-primary">
              <FontAwesomeIcon icon={s.icon} />
            </a>
          ))}
        </div>
        <p className="mt-3 text-[15px] leading-relaxed">
          Mình là {site.author}, cấy tóc ngày {site.surgeryDate}. Mình làm seri nhật ký này để chia sẻ với những anh em
          đang cùng cảnh rụng tóc như mình: cấy xong tóc ra sao, lúc ổn lúc thảm thế nào, mình kể hết. Mình không phải
          bác sĩ, chỉ là người đã trải qua. Anh em có gì lăn tăn cứ nhắn mình nhé.
        </p>
        <a
          href={contactUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 inline-flex items-center gap-2 rounded-lg border border-primary bg-white px-5 py-3 text-sm font-semibold text-primary hover:bg-primary-soft"
        >
          <FontAwesomeIcon icon={faCommentDots} />
          Chat Zalo với mình
        </a>
      </div>
      <div className="relative mx-auto h-40 w-40 overflow-hidden rounded-full border-4 border-white shadow-lg md:h-52 md:w-52">
        <Image src="/images/avatar.jpg" alt={site.nickname} fill sizes="208px" className="object-cover" />
      </div>
    </section>
  );
}

export function RelatedSidebar({ posts }: { posts: PostMeta[] }) {
  return (
    <div className="space-y-6 lg:sticky lg:top-24">
      {posts.length > 0 && (
        <div className="rounded-xl bg-gradient-to-b from-primary-soft to-paper p-2">
          <p className="text-xl font-bold text-ink">Bài viết liên quan</p>
          <ul className="mt-3 space-y-2.5">
            {posts.map((p) => (
              <li key={p.slug}>
                <Link href={`/bai-viet/${p.slug}`} className="group flex items-center gap-3">
                  <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-white">
                    <Image src={p.cover} alt={p.coverAlt} fill sizes="64px" className="object-cover" />
                  </span>
                  <span className="text-sm leading-snug text-ink">{p.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="rounded-xl border-2 border-dashed border-primary bg-white p-2 text-center">
        <FontAwesomeIcon icon={faTicket} className="text-3xl text-primary" />
        <p className="mt-2 text-lg font-extrabold text-ink">
          Mã giảm <span className="text-primary">{site.discount}</span>
        </p>
        <p className="mt-1 text-sm">
          Anh em định cấy ở {site.clinic}, nơi mình đã cấy, thì nhắn mình để nhận mã. Mã trừ trực tiếp vào chi phí cấy
          tóc.
        </p>
        <a
          href={contactUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-primary bg-white px-3 py-1.5 text-sm font-semibold text-primary hover:bg-primary-soft"
        >
          <FontAwesomeIcon icon={faCommentDots} />
          Nhắn mình lấy mã
        </a>
      </div>
    </div>
  );
}
