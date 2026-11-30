# Nhật Ký Cấy Tóc

## Công nghệ sử dụng
This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).
- Next.js 16.4 (App Router, Turbopack): framework chính, trang bài viết sinh tĩnh lúc build
- React 19.3: xây dựng giao diện
- TypeScript 5: ngôn ngữ viết code
- Tailwind CSS v4: viết CSS, khai màu và font trong `src/app/globals.css`
- MDX (`@next/mdx`): mỗi bài viết là một file `.mdx` trong `src/content/posts/`
- Font Awesome 7: icon
- next/font: font Inter và Dancing Script (hỗ trợ tiếng Việt)
- next/image: tối ưu ảnh
- ESLint 9: kiểm tra code (`npm run lint`)
---
## Getting Started
```bash
npm install
npm run dev
```

## Trợ lý AI hỏi đáp

Nút robot đỏ ở cụm nút nổi bên phải mở khung chat. Link có `?chat=1` (vd `https://<domain>/?chat=1`) sẽ tự mở khung chat, dùng để share lên Facebook.

Cách trả lời, theo thứ tự:

1. Câu hỏi trùng câu FAQ có sẵn trong `src/content/posts/index.ts` thì trả lời luôn bằng lời Sơn, không gọi Gemini.
2. Câu hỏi y hệt đã có người hỏi trong 24 giờ thì dùng lại câu trả lời cũ.
3. Còn lại thì tìm các đoạn liên quan trong FAQ, bài viết `.mdx` và mốc hành trình, rồi nhờ Gemini (gói miễn phí) viết câu trả lời dựa trên các đoạn đó.
4. Gemini hết lượt hoặc lỗi thì gợi ý bài viết liên quan kèm link Zalo.

Code nằm ở `src/lib/chat/`, `src/app/api/chat/route.ts`, `src/components/chat/`.

Cài đặt:

- Chép `.env.example` thành `.env.local`, điền `GEMINI_API_KEY`. Key tạo ở https://aistudio.google.com, project **không bật thanh toán** để không bao giờ bị tính tiền. Máy dev và server nên dùng 2 project khác nhau để không dùng chung lượt.
- Chống spam: mỗi IP 6 câu/phút, 60 câu/ngày. Gemini tối đa 400 lần/ngày (`CHAT_AI_DAILY_LIMIT`).
- Log hỏi đáp ghi ở `data/chat-logs.jsonl` (đã che SĐT, email, IP; không đưa lên git). Trường `mode`: `faq`, `cache`, `ai`, `fallback`; `via`: `suggestion` (bấm câu gợi ý) hoặc `typed` (khách tự gõ).
- Xem thống kê và danh sách câu hỏi ở trang `/quan-tri/hoi-dap` (mật khẩu `ADMIN_PASSWORD` trong `.env.local`, sai 5 lần thì khoá 15 phút). Lọc "Bot chưa trả lời được" để biết nên viết thêm bài gì.

Khi đưa lên server (VPS):

- Server phải có thư mục `src/content/posts/` (trợ lý đọc file `.mdx` lúc chạy) và thư mục `data/` phải ghi được.
- Chạy sau nginx thì cần `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;` để chặn spam đúng IP khách. API đã gửi header `X-Accel-Buffering: no` để nginx không giữ chữ lại, chữ vẫn hiện dần.
