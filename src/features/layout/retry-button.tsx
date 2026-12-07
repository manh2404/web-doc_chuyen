"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

export function RetryButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return <button className="story-outline" type="button" disabled={pending} onClick={() => start(() => router.refresh())}>
    {pending ? "Đang tải lại…" : "Thử lại"}
  </button>;
}
