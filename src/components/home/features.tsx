import { faTiktok } from "@fortawesome/free-brands-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Image from "next/image";
import Link from "next/link";
import { SectionHeading } from "@/components/ui/section-heading";
import { contactUrl, site } from "@/config/site";

const cover = (id: string) => `/images/tiktok/${id}.jpg`;

// Ảnh bìa video TikTok thật của chủ trang; position để khung cắt giữ được mặt.
const cards = [
  {
    href: "/#hanh-trinh",
    image: cover("7692857707140812052"),
    day: "Ngày 155",
    position: "50% 26%",
    title: "Tóc qua từng mốc",
    text: "Ảnh thật từ ngày 5 đến hôm nay, cả lúc ổn lẫn lúc thảm nhất. Bấm vào là xem được video.",
  },
  {
    href: "/bai-viet",
    image: cover("7636370492471151892"),
    day: "Ngày 8",
    position: "50% 52%",
    title: "Kinh nghiệm thật",
    text: "Cấy có đau không, rụng sốc, gội đầu, đội mũ bảo hiểm... toàn chuyện mình tự trải qua.",
  },
  {
    href: contactUrl,
    image: cover("7654014804973243668"),
    day: "Ngày 55",
    position: "50% 80%",
    title: "Tặng mã giảm giá khi đi cấy tóc",
    text: `Cấy tóc không rẻ, bớt được đồng nào hay đồng đó. Nhắn mình để nhận mã ưu đãi giảm giá ${site.discount}, trừ trực tiếp vào chi phí cấy tóc tại ${site.clinic}.`,
  },
  {
    href: site.tiktok,
    image: cover("7713954706199940372"),
    day: "Tháng 7",
    position: "50% 45%",
    title: "Video TikTok của mình",
    text: `${site.tiktokVideos} video nhật ký từ trước khi cấy đến giờ, tóc thật, quay bằng điện thoại.`,
  },
];

export function Features() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-12">
      <SectionHeading title="Hành trình của mình sẽ có những gì" sub="Mọi thứ mình biết về cấy tóc, gom về một chỗ cho anh em đỡ phải đi tìm." />
      {/* Thẻ gọn kiểu khối "Tin tức" của cellphones.com.vn: cả thẻ bấm được, ảnh bo góc nằm trong thẻ */}
      <div className="mt-5 grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        {cards.map(({ href, image, day, position, title, text }) => (
          <Link
            key={title}
            href={href}
            {...(href.startsWith("http") && { target: "_blank", rel: "noopener noreferrer" })}
            className="flex flex-col rounded-xl bg-white p-2 shadow-[0_1px_6px_rgba(0,0,0,0.12)] transition-shadow hover:shadow-[0_4px_14px_rgba(0,0,0,0.18)]"
          >
            <span className="relative block aspect-[16/9] overflow-hidden rounded-lg bg-paper">
              <Image
                src={image}
                alt={`${site.nickname}, ${day.toLowerCase()} sau cấy tóc`}
                fill
                sizes="(min-width: 1024px) 270px, 45vw"
                className="object-cover"
                style={{ objectPosition: position }}
              />
              <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[11px] text-ink">
                <FontAwesomeIcon icon={faTiktok} />
                {day}
              </span>
            </span>
            <span className="mt-2.5 px-0.5 text-sm leading-snug text-ink">{title}</span>
            <span className="mt-1 line-clamp-3 px-0.5 pb-1 text-sm leading-snug text-muted">{text}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
