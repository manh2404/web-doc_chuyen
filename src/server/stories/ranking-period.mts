import { z } from "zod";

export const rankingPeriod = z.enum(["all", "day", "week", "month"]);
export type RankingPeriod = z.infer<typeof rankingPeriod>;
export const rankingLabels: Record<RankingPeriod, string> = {
  all: "Tất cả", day: "Hôm nay", week: "7 ngày", month: "30 ngày",
};
const days = { day: 0, week: 6, month: 29 } as const;
const localDay = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short" });

export function rankingDay(period: RankingPeriod, now = Date.now()) {
  return period === "all" ? undefined : localDay.format(now - days[period] * 86_400_000);
}
