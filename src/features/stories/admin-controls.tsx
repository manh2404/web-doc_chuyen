"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { Publication } from "@/server/stories/schema.mts";
import { StoryRequestError, storyMessage, storyRequest } from "./client-api";

export const publicationLabels: Record<Publication, string> = {
  draft: "Bản nháp", published: "Đã xuất bản", archived: "Đã gỡ",
};

export function useAdminMutation() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; error: boolean; conflict?: boolean }>();

  async function send<T>(path: string, method: string, payload: unknown, message: string) {
    setBusy(true);
    setFeedback(undefined);
    try {
      const result = await storyRequest<T>(path, { method, body: payload });
      setFeedback({ text: message, error: false });
      router.refresh();
      return result;
    } catch (error) {
      setFeedback({ text: storyMessage(error), error: true,
        conflict: error instanceof StoryRequestError && error.status === 409 });
    } finally {
      setBusy(false);
    }
  }

  return { send, busy, feedback };
}

export function AdminFeedback({ feedback, reload }: {
  feedback: ReturnType<typeof useAdminMutation>["feedback"]; reload?: () => void;
}) {
  if (!feedback) return null;
  return (
    <div role={feedback.error ? "alert" : "status"} className={feedback.error ? "story-error" : "story-notice"}>
      {feedback.text}
      {feedback.conflict && reload && <button type="button" onClick={reload} className="ml-3 underline">Tải bản mới</button>}
    </div>
  );
}

export function AdminField({ label, children }: { label: string; children: ReactNode }) {
  return <label className="grid min-w-0 gap-1.5 text-sm font-medium">{label}{children}</label>;
}
