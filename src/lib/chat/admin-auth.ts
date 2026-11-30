import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

// Đăng nhập trang quản trị /quan-tri: 1 mật khẩu duy nhất đặt ở ADMIN_PASSWORD trong .env.local.
// Cookie lưu chữ ký tạo từ mật khẩu (không lưu mật khẩu): đổi mật khẩu là mọi phiên đăng nhập cũ hết hiệu lực.

export const ADMIN_COOKIE = "nkct_admin";
export const ADMIN_PATH = "/quan-tri";

const password = () => process.env.ADMIN_PASSWORD ?? "";

export const hasAdminPassword = () => password() !== "";

export const adminToken = () => createHmac("sha256", password()).update("nkct-admin-session").digest("hex");

// So sánh không để lộ độ dài / vị trí sai qua thời gian chạy
function sameText(a: string, b: string) {
  const hash = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(hash(a), hash(b));
}

export const passwordMatches = (input: string) => hasAdminPassword() && sameText(input, password());

export async function isAdmin() {
  if (!hasAdminPassword()) return false;
  const value = (await cookies()).get(ADMIN_COOKIE)?.value;
  return !!value && sameText(value, adminToken());
}

// Chống dò mật khẩu: sai 5 lần trong 15 phút thì khoá IP đó 15 phút
const WINDOW = 15 * 60 * 1000;
const MAX_FAILS = 5;
const fails = new Map<string, number[]>();

const recentFails = (ip: string) => (fails.get(ip) ?? []).filter((t) => Date.now() - t < WINDOW);

export const loginBlocked = (ip: string) => recentFails(ip).length >= MAX_FAILS;

export function recordLoginFail(ip: string) {
  fails.set(ip, [...recentFails(ip), Date.now()]);
}

export function clearLoginFails(ip: string) {
  fails.delete(ip);
}
