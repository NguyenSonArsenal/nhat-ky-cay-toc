"use client";

import { useActionState } from "react";
import { login } from "./actions";

export function LoginForm() {
  const [error, action, pending] = useActionState(login, null);

  return (
    <form action={action} className="mx-auto mt-6 max-w-sm rounded-2xl border border-line bg-white p-6 shadow-sm">
      <h1 className="text-lg font-bold text-ink">Quản trị hỏi đáp</h1>
      <p className="mt-1 text-sm text-muted">Nhập mật khẩu quản trị (ADMIN_PASSWORD trong .env.local).</p>
      <input
        type="password"
        name="password"
        required
        autoFocus
        autoComplete="current-password"
        aria-label="Mật khẩu"
        className="mt-4 w-full rounded-lg border border-line bg-white px-3 py-2 text-base text-ink outline-none focus:border-primary md:text-sm"
      />
      {error && <p className="mt-2 text-sm text-primary">{error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="mt-4 w-full cursor-pointer rounded-lg bg-primary py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark disabled:opacity-60"
      >
        {pending ? "Đang kiểm tra..." : "Đăng nhập"}
      </button>
    </form>
  );
}
