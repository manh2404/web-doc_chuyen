import { expect, test } from "@playwright/test";
import { keepBrowsersReadOnly } from "./read-only";

test("trang chủ hiển thị dữ liệu thật, điều hướng và theme ở năm độ rộng", async ({ page }, info) => {
  await keepBrowsersReadOnly(page);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" && /hydration|uncaught/i.test(message.text())) errors.push(message.text());
  });
  const response = await page.request.get("/api/v1/home");
  expect(response.status()).toBe(200);
  const { data } = await response.json();
  expect(data.curated).toBe(true);
  expect(data.featured.length).toBeGreaterThan(0);
  const cover = data.featured[0].cover;
  expect(data.updates.stories.every((story: { latestChapters: Record<string, unknown>[] }) =>
    story.latestChapters.length <= 3 && story.latestChapters.every((chapter) => !("content" in chapter)))).toBe(true);
  expect((await page.request.get("/api/v1/home?limit=0")).status()).toBe(400);

  for (const [width, height] of [[1440, 900], [1024, 768], [768, 1024], [390, 844], [360, 800]]) {
    await page.setViewportSize({ width, height });
    expect((await page.goto("/"))?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Truyện nổi bật");
    const firstCover = page.locator(".featured-cover-link img").first();
    await expect(firstCover).toHaveJSProperty("complete", true);
    await expect.poll(() => firstCover.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    if (cover?.src === "/images/stories/covers.png" && cover.cell !== undefined && !cover.assetId) {
      await expect(firstCover).toHaveAttribute("src", /cover-[0-2]\.webp/);
    }
    expect(await page.locator("html").evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    if (width === 1440) {
      const latest = page.getByRole("heading", { name: "Truyện mới cập nhật" });
      expect((await latest.boundingBox())?.y).toBeLessThan(500);
      await expect(page.getByText("Chậm lại, đọc một chương.")).toHaveCount(0);
    }
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: info.outputPath("home-" + width + ".png") });
  }

  const drawerButton = page.getByRole("button", { name: "Mở điều hướng" });
  await drawerButton.click();
  await expect(page.getByRole("dialog", { name: "Điều hướng Hiên Truyện" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawerButton).toBeFocused();
  await page.getByRole("button", { name: "Bìa sau" }).click();
  await expect.poll(() => page.getByRole("list", { name: "Dải truyện" }).evaluate((list) => list.scrollLeft)).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Bật giao diện tối" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-site-theme", "dark");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Truyện nổi bật");
  await expect(page.locator(".featured-cover-link img").first()).toHaveJSProperty("complete", true);
  await page.screenshot({ path: info.outputPath("home-360-dark.png") });

  await page.goto("/?limit=1");
  await page.getByRole("link", { name: "Trang sau" }).click();
  await expect(page).toHaveURL(/page=2/);
  await page.goBack();
  await expect(page).toHaveURL(/limit=1$/);
  await page.getByRole("link", { name: "Xem xếp hạng" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Bảng xếp hạng");
  expect(errors).toEqual([]);
});
