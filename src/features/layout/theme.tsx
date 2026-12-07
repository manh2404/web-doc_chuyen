"use client";

import { useSyncExternalStore } from "react";
import { Icon } from "./icons";

const event = "hien-theme-change";
function subscribe(notify: () => void) {
  window.addEventListener(event, notify);
  return () => window.removeEventListener(event, notify);
}
const getTheme = () => document.documentElement.dataset.siteTheme === "dark" ? "dark" : "light";

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, getTheme, () => "light");
  const label = theme === "light" ? "Bật giao diện tối" : "Bật giao diện sáng";
  return <button type="button" className="site-icon" aria-label={label} title={label} onClick={() => {
    const next = getTheme() === "light" ? "dark" : "light";
    document.documentElement.dataset.siteTheme = next;
    try { localStorage.setItem("hien-truyen-theme", next); } catch {}
    window.dispatchEvent(new Event(event));
  }}><Icon name={theme === "light" ? "moon" : "sun"} /></button>;
}
