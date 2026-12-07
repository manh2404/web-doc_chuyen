const zone = "Asia/Ho_Chi_Minh";
const relative = new Intl.RelativeTimeFormat("vi", { numeric: "auto" });
const absolute = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: zone });
const date = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeZone: zone });
const day = new Intl.DateTimeFormat("sv-SE", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" });

export function relativePublication(value: string, now: number) {
  const time = new Date(value);
  if (!Number.isFinite(time.getTime())) return null;
  const elapsed = Math.max(0, now - time.getTime());
  const days = Math.round((Date.parse(day.format(now)) - Date.parse(day.format(time))) / 86_400_000);
  if (days > 6) return { label: date.format(time), absolute: absolute.format(time) };
  const label = days > 0 ? relative.format(-days, "day") : elapsed < 60_000 ? "Vừa xong"
    : elapsed < 3_600_000 ? relative.format(-Math.floor(elapsed / 60_000), "minute")
      : relative.format(-Math.floor(elapsed / 3_600_000), "hour");
  return { label, absolute: absolute.format(time) };
}
