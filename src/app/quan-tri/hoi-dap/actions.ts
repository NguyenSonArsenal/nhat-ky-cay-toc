"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  ADMIN_COOKIE,
  ADMIN_PATH,
  adminToken,
  clearLoginFails,
  loginBlocked,
  passwordMatches,
  recordLoginFail,
} from "@/lib/chat/admin-auth";
import { clientIp } from "@/lib/chat/guard";

// Đăng nhập: đúng mật khẩu thì đặt cookie 30 ngày rồi tải lại trang; sai thì trả về câu báo lỗi cho form
export async function login(_prev: string | null, form: FormData): Promise<string | null> {
  const h = await headers();
  const ip = clientIp(h);
  if (loginBlocked(ip)) return "Sai quá nhiều lần, thử lại sau 15 phút nhé.";
  if (!passwordMatches(String(form.get("password") ?? ""))) {
    recordLoginFail(ip);
    return "Sai mật khẩu.";
  }
  clearLoginFails(ip);
  (await cookies()).set(ADMIN_COOKIE, adminToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: h.get("x-forwarded-proto") === "https",
    path: ADMIN_PATH,
    maxAge: 30 * 24 * 60 * 60,
  });
  redirect(`${ADMIN_PATH}/hoi-dap`);
}

export async function logout() {
  (await cookies()).set(ADMIN_COOKIE, "", { path: ADMIN_PATH, maxAge: 0 });
  redirect(`${ADMIN_PATH}/hoi-dap`);
}
