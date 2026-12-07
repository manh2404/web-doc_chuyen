"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";

type ProfileFields = {
  displayName: string;
  readingPreferences: { theme: "light" | "dark" | "paper"; fontSize: number; lineHeight: number };
};
type Profile = ProfileFields & { email: string; role: string };

const fieldClass = "w-full rounded-lg border border-line bg-background px-3 py-2 text-foreground";
const linkClass = "font-semibold text-accent underline underline-offset-4";

export function AccountProfile() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile>();
  const [phase, setPhase] = useState<"loading" | "anonymous" | "ready" | "failed">("loading");
  const [feedback, setFeedback] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const { register, reset, handleSubmit, formState: { isSubmitting } } = useForm<ProfileFields>();

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/v1/me", { signal: controller.signal });
        if (response.status === 401) {
          setPhase("anonymous");
          return;
        }
        if (!response.ok) throw new Error("Profile request failed");
        const { data }: { data: Profile } = await response.json();
        reset({ displayName: data.displayName, readingPreferences: data.readingPreferences });
        setProfile(data);
        setPhase("ready");
      } catch {
        if (!controller.signal.aborted) setPhase("failed");
      }
    }
    void load();
    return () => controller.abort();
  }, [reset]);

  const submit = handleSubmit(async (values) => {
    setFeedback("");
    try {
      const response = await fetch("/api/v1/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      if (!response.ok) throw new Error("Profile update failed");
      const { data }: { data: Profile } = await response.json();
      setProfile(data);
      reset({ displayName: data.displayName, readingPreferences: data.readingPreferences });
      setFeedback("Đã lưu hồ sơ.");
    } catch {
      setFeedback("Chưa lưu được hồ sơ. Vui lòng kiểm tra thông tin.");
    }
  });

  async function signOut() {
    setSigningOut(true);
    setFeedback("");
    try {
      const response = await fetch("/api/auth/sign-out", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      if (!response.ok) throw new Error("Sign-out failed");
      router.replace("/dang-nhap");
    } catch {
      setFeedback("Chưa đăng xuất được. Vui lòng thử lại.");
      setSigningOut(false);
    }
  }

  return (
    <section className="mx-auto w-full max-w-lg rounded-2xl border border-line bg-surface p-6 sm:p-8">
      <h1 className="text-3xl font-bold tracking-tight">Tài khoản</h1>
      {phase === "loading" && <p role="status" className="mt-5 text-muted">Đang tải hồ sơ…</p>}
      {phase === "failed" && <p role="alert" className="mt-5">Chưa tải được hồ sơ. Hãy thử tải lại trang.</p>}
      {phase === "anonymous" && (
        <div className="mt-5 space-y-4">
          <p className="text-muted">Đăng nhập để xem và chỉnh sửa hồ sơ của bạn.</p>
          <div className="flex gap-4"><Link className={linkClass} href="/dang-nhap">Đăng nhập</Link>
            <Link className={linkClass} href="/dang-ky">Đăng ký</Link></div>
        </div>
      )}
      {profile && (
        <>
          <p className="mt-3 break-all text-muted">{profile.email}</p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            <label className="block space-y-1.5">
              <span className="block font-medium">Tên hiển thị</span>
              <input className={fieldClass} required maxLength={100} {...register("displayName")} />
            </label>
            <label className="block space-y-1.5">
              <span className="block font-medium">Giao diện đọc</span>
              <select className={fieldClass} {...register("readingPreferences.theme")}>
                <option value="light">Sáng</option><option value="dark">Tối</option><option value="paper">Màu giấy</option>
              </select>
            </label>
            <div className="grid grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="block font-medium">Cỡ chữ</span>
                <input className={fieldClass} type="number" min={14} max={32} required
                  {...register("readingPreferences.fontSize", { valueAsNumber: true })} />
              </label>
              <label className="block space-y-1.5">
                <span className="block font-medium">Khoảng cách dòng</span>
                <input className={fieldClass} type="number" min={1.2} max={2.5} step="0.1" required
                  {...register("readingPreferences.lineHeight", { valueAsNumber: true })} />
              </label>
            </div>
            <button className="min-h-11 rounded-lg bg-accent px-5 py-2 font-semibold text-on-accent disabled:opacity-60"
              type="submit" disabled={isSubmitting || signingOut}>{isSubmitting ? "Đang lưu…" : "Lưu hồ sơ"}</button>
          </form>
          {feedback && <p role="status" className="mt-3 text-sm">{feedback}</p>}
          <div className="mt-6 flex flex-wrap items-center gap-4 border-t border-line pt-4">
            <Link className={linkClass} href="/tu-sach">Tủ sách</Link>
            {(profile.role === "admin" || profile.role === "editor") && <Link className={linkClass} href="/admin">Quản trị nội dung</Link>}
            <button type="button" onClick={signOut} disabled={signingOut || isSubmitting}
              className="font-medium underline underline-offset-4">
              {signingOut ? "Đang đăng xuất…" : "Đăng xuất"}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
