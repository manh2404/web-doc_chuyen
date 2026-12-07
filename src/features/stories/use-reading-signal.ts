"use client";

import { useEffect, type RefObject } from "react";
import { StoryRequestError, storyRequest } from "./client-api";

export function useReadingSignal(endpoint: string, text: RefObject<HTMLElement | null>, audio: RefObject<HTMLAudioElement | null>, disabled: boolean) {
  useEffect(() => {
    if (disabled) return;
    const controller = new AbortController();
    let visible = 0;
    let sending = false;
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible" || sending) return;
      const bounds = text.current?.getBoundingClientRect();
      const canRead = bounds && bounds.bottom > 100 && bounds.top < window.innerHeight * .85;
      const listening = audio.current && !audio.current.paused;
      if (!canRead && !listening) return;
      visible += 1;
      if (visible < 12) return;
      sending = true;
      void storyRequest(endpoint, { method: "POST", signal: controller.signal }).then(() => clearInterval(timer)).catch((error: unknown) => {
        if (controller.signal.aborted || (error instanceof StoryRequestError && error.status < 500)) {
          clearInterval(timer);
        } else { visible = -18; sending = false; }
      });
    }, 1000);
    return () => { clearInterval(timer); controller.abort(); };
  }, [audio, disabled, endpoint, text]);
}
