import { expect, test } from "@playwright/test";
import { usesIsolatedTestDb } from "../src/server/db/config.mts";
import { keepBrowsersReadOnly } from "./read-only";

test("lịch sử khách có đọc tiếp và xóa từng mục", async ({ page }) => {
  await keepBrowsersReadOnly(page);
  await page.goto("/truyen/buu-cuc-cuoi-mua/chuong/1");
  const save = page.getByRole("button", { name: "Lưu tiến độ" });
  await expect(save).toBeEnabled();
  await save.click();
  await expect(page.getByText("Đã lưu vị trí trên trình duyệt này.")).toBeVisible();
  await page.goto("/tu-sach?xem=lich-su");
  await expect(page.getByRole("heading", { name: "Lịch sử đọc" })).toBeVisible();
  const entry = page.getByRole("listitem").filter({ hasText: "Bưu cục cuối mưa" });
  await expect(entry.getByRole("link", { name: "Đọc tiếp" })).toHaveAttribute("href", /\/chuong\/1\?tiep=1/);
  page.once("dialog", (dialog) => dialog.accept());
  await entry.getByRole("button", { name: "Xóa mục này" }).click();
  await expect(page.getByText("Bạn chưa có lịch sử đọc trên trình duyệt này.")).toBeVisible();
});

test("xếp hạng theo kỳ dùng lượt đọc có khử trùng", async ({ request, playwright, page }) => {
  test.skip(!usesIsolatedTestDb(), "Chỉ ghi lượt đọc trên MongoDB kiểm thử riêng.");
  expect((await (await request.get("/api/v1/ready")).json()).data.isolatedTest).toBe(true);
  const origin = "http://localhost:3001";
  const browser = await playwright.request.newContext({ baseURL: origin, extraHTTPHeaders: { Origin: origin } });
  try {
    const prefix = "/api/v1/stories/buu-cuc-cuoi-mua/chapters/";
    const ranks = "/api/v1/rankings?period=day";
    const readCount = async () => (await (await request.get(ranks)).json()).data.stories
      .find((story: { slug: string }) => story.slug === "buu-cuc-cuoi-mua")?.reads ?? 0;
    const before = await readCount();
    expect((await request.post(prefix + "1/read", { headers: { Origin: "http://example.test" } })).status()).toBe(403);
    const first = await browser.post(prefix + "1/read");
    expect(first.status()).toBe(200);
    expect((await first.json()).data.counted).toBe(true);
    expect(first.headers()["set-cookie"]).toContain("HttpOnly");
    expect((await (await browser.post(prefix + "2/read")).json()).data.counted).toBe(false);
    expect((await browser.post(prefix + "50000/read")).status()).toBe(404);
    expect(await readCount()).toBe(before + 1);
    for (const period of ["week", "month", "all"]) {
      const ranking = await request.get("/api/v1/rankings?period=" + period);
      expect(ranking.status()).toBe(200);
      const { data } = await ranking.json();
      expect(data.period).toBe(period);
      expect(data.stories).toEqual(expect.arrayContaining([expect.objectContaining({ slug: "buu-cuc-cuoi-mua" })]));
    }
    expect((await request.get("/api/v1/rankings?period=year")).status()).toBe(400);
    await page.clock.install();
    await page.goto("/truyen/buu-cuc-cuoi-mua/chuong/1");
    await expect(page.getByRole("button", { name: "Lưu tiến độ" })).toBeEnabled();
    await page.locator(".reader-copy").evaluate((article) => article.scrollIntoView());
    const recorded = page.waitForResponse((response) => response.url().endsWith("/chapters/1/read"));
    await page.clock.runFor(13_000);
    expect((await recorded).status()).toBe(200);
    expect(await readCount()).toBe(before + 2);
  } finally { await browser.dispose(); }
});
