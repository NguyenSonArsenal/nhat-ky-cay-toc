import { faChevronRight } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Image from "next/image";
import Link from "next/link";
import { PinnedBadge } from "@/components/post/post-grid";
import { coverPosition } from "@/content/posts";
import { listedPosts } from "@/lib/tags";

// Kiểu khối "Tin tức" của cellphones.com.vn: tiêu đề + "Xem tất cả" cùng hàng, thẻ gọn chỉ có ảnh và tên bài.
export function Posts() {
  return (
    <section id="kinh-nghiem" className="mx-auto max-w-6xl px-4 pb-12">
      <div className="flex items-center gap-4">
        <h2 className="text-xl font-bold text-ink uppercase md:text-2xl">Bài viết mới nhất</h2>
        <span aria-hidden className="h-5 w-px bg-line" />
        <Link
          href="/bai-viet"
          className="inline-flex items-center gap-1.5 text-sm text-primary hover:text-primary-dark"
        >
          Xem tất cả <FontAwesomeIcon icon={faChevronRight} className="text-[10px]" />
        </Link>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        {listedPosts()
          .slice(0, 8)
          .map((p) => (
            <Link
              key={p.slug}
              href={`/bai-viet/${p.slug}`}
              className="group flex flex-col rounded-xl bg-white p-2 shadow-[0_1px_6px_rgba(0,0,0,0.12)] transition-shadow hover:shadow-[0_4px_14px_rgba(0,0,0,0.18)]"
            >
              <span className="relative block aspect-[16/9] overflow-hidden rounded-lg bg-paper">
                <Image
                  src={p.cover}
                  alt={p.coverAlt}
                  fill
                  sizes="(min-width: 1024px) 270px, 45vw"
                  className="object-cover transition duration-300 group-hover:scale-105"
                  style={{ objectPosition: coverPosition(p.cover) }}
                />
                {p.pinned && <PinnedBadge />}
              </span>
              <span className="mt-2.5 line-clamp-3 px-0.5 pb-1 text-sm leading-snug text-ink">
                {p.title}
              </span>
            </Link>
          ))}
      </div>
    </section>
  );
}
