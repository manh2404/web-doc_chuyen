"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";

type Mode = "signup" | "signin" | "forgot" | "reset";
type Fields = { name: string; email: string; password: string };

const content = {
  signup: { title: "Đăng ký", endpoint: "sign-up/email", action: "Tạo tài khoản" },
  signin: { title: "Đăng nhập", endpoint: "sign-in/email", action: "Đăng nhập" },
  forgot: { title: "Quên mật khẩu", endpoint: "request-password-reset", action: "Gửi liên kết đặt lại" },
  reset: { title: "Đặt lại mật khẩu", endpoint: "reset-password", action: "Lưu mật khẩu mới" },
} satisfies Record<Mode, { title: string; endpoint: string; action: string }>;

const fieldClass = "w-full rounded-lg border border-line bg-background px-3 py-2 text-foreground";
const linkClass = "font-semibold text-accent underline underline-offset-4";

export function AuthForm({ mode, token, returnTo = "/tai-khoan" }: { mode: Mode; token?: string; returnTo?: string }) {
  const router = useRouter();
  const form = useForm<Fields>();
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const current = content[mode];
  const missingToken = mode === "reset" && !token;

  const submit = form.handleSubmit(async ({ name, email, password }) => {
    setError("");
    setConfirmation("");
    const origin = window.location.origin;
    const body = {
      signup: { name, email, password, callbackURL: origin + "/dang-nhap?verified=1" },
      signin: { email, password },
      forgot: { email, redirectTo: origin + "/dat-lai-mat-khau" },
      reset: { newPassword: password, token },
    }[mode];

    try {
      const response = await fetch(`/api/auth/${current.endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        if (response.status === 429) {
          setError("Bạn đã thử nhiều lần. Vui lòng đợi rồi thử lại.");
        } else if (payload?.code === "EMAIL_NOT_VERIFIED") {
          setError("Hãy mở thư xác minh email trước khi đăng nhập.");
        } else if (mode === "signin" && response.status < 500) {
          setError("Email hoặc mật khẩu chưa đúng.");
        } else {
          setError("Yêu cầu chưa hoàn tất. Vui lòng kiểm tra thông tin và thử lại.");
        }
        return;
      }

      if (mode === "signin") {
        router.replace(returnTo);
        router.refresh();
      } else {
        form.reset();
        setConfirmation({
          signup: "Hãy mở liên kết trong thư xác minh để kích hoạt tài khoản.",
          forgot: "Nếu tài khoản tồn tại, bạn sẽ nhận được liên kết đặt lại mật khẩu.",
          reset: "Đã đặt lại mật khẩu. Bạn có thể đăng nhập bằng mật khẩu mới.",
        }[mode]);
      }
    } catch {
      setError("Không kết nối được với máy chủ. Vui lòng thử lại.");
    }
  });

  return (
    <section className="mx-auto w-full max-w-md rounded-2xl border border-line bg-surface p-6 sm:p-8">
      <h1 className="text-3xl font-bold tracking-tight">{current.title}</h1>

      {missingToken ? (
        <p className="mt-5 text-muted">
          Hãy mở liên kết từ thư đặt lại mật khẩu hoặc{" "}
          <Link className={linkClass} href="/quen-mat-khau">yêu cầu thư mới</Link>.
        </p>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-4">
          {mode === "signup" && (
            <label className="block space-y-1.5">
              <span className="block font-medium">Tên hiển thị</span>
              <input className={fieldClass} autoComplete="name" required maxLength={100}
                {...form.register("name", { required: true, maxLength: 100 })} />
            </label>
          )}
          {mode !== "reset" && (
            <label className="block space-y-1.5">
              <span className="block font-medium">Email</span>
              <input className={fieldClass} type="email" autoComplete="email" required
                {...form.register("email", { required: true })} />
            </label>
          )}
          {mode !== "forgot" && (
            <label className="block space-y-1.5">
              <span className="block font-medium">{mode === "reset" ? "Mật khẩu mới" : "Mật khẩu"}</span>
              <input className={fieldClass} type="password" required
                minLength={mode === "signin" ? undefined : 8} maxLength={128}
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                {...form.register("password", { required: true })} />
            </label>
          )}
          {error && <p role="alert" className="text-sm font-medium">{error}</p>}
          {confirmation && <p role="status" className="text-sm text-muted">{confirmation}</p>}
          <button className="min-h-11 rounded-lg bg-accent px-5 py-2 font-semibold text-on-accent disabled:opacity-60"
            type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? "Đang xử lý…" : current.action}
          </button>
        </form>
      )}

      <nav className="mt-6 flex flex-wrap gap-x-4 gap-y-2 text-sm" aria-label="Liên kết tài khoản">
        {mode !== "signin" && <Link className={linkClass} href="/dang-nhap">Đăng nhập</Link>}
        {mode === "signin" && <Link className={linkClass} href="/dang-ky">Đăng ký</Link>}
        {mode === "signin" && <Link className={linkClass} href="/quen-mat-khau">Quên mật khẩu</Link>}
      </nav>
    </section>
  );
}
