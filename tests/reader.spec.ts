import { expect, test } from "@playwright/test";
import { keepBrowsersReadOnly } from "./read-only";

const sample = "/truyen/buu-cuc-cuoi-mua";

test("thư viện, chương đầu/cuối và tùy chọn đọc trên điện thoại", async ({ page }, info) => {
  await keepBrowsersReadOnly(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  const home = await page.goto("/");
  expect(home?.status()).toBe(200);
  expect((await page.request.get("/api/v1/health")).status()).toBe(200);
  expect((await page.request.get("/api/v1/ready")).status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Truyện nổi bật");
  await expect(page.getByRole("heading", { name: "Truyện mới cập nhật" })).toBeInViewport();

  await page.getByLabel("Tìm tên truyện hoặc tác giả").fill("buu cuc");
  await page.getByRole("button", { name: "Tìm truyện", exact: true }).click();
  await expect(page.getByRole("link", { name: "Bưu cục cuối mưa", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Tiệm trà trên tầng mây" })).toHaveCount(0);
  const navigation = page.getByRole("navigation", { name: "Thư viện", exact: true });
  await navigation.locator("summary").click();
  await navigation.getByRole("link", { name: "Đời thường", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Đời thường", level: 1, exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Bưu cục cuối mưa", exact: true })).toBeVisible();
  await page.goto("/truyen?limit=1");
  await page.getByRole("link", { name: "Trang sau" }).click();
  await expect(page.getByText(/^Trang 2 \/ \d+$/)).toBeVisible();
  await page.goto(sample);
  await expect(page.getByRole("heading", { name: "Mục lục" })).toBeVisible();
  await expect(page.locator("#muc-luc ol li")).toHaveCount(3);
  await page.getByRole("link", { name: "Đọc từ đầu" }).click();
  await expect(page.getByText("Chương đầu tiên")).toBeVisible();
  await expect(page.getByRole("link", { name: "Chương trước" })).toHaveCount(0);
  await page.getByRole("link", { name: "Chương sau" }).click();
  await expect(page).toHaveURL(/\/chuong\/2$/);
  await page.getByRole("link", { name: "Chương sau" }).click();
  await expect(page).toHaveURL(/\/chuong\/3$/);
  await expect(page.getByText("Chương cuối hiện có")).toBeVisible();
  await expect(page.getByRole("link", { name: "Chương sau" })).toHaveCount(0);
  await page.getByRole("link", { name: "Chương trước" }).click();
  await expect(page).toHaveURL(/\/chuong\/2$/);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(sample + "/chuong/1");
  const reader = page.locator(".reader-page");
  await expect(reader).toHaveAttribute("data-theme", "light");
  await page.getByText("Tùy chọn đọc", { exact: true }).click();
  await page.getByLabel("Chế độ màu").selectOption("dark");
  await expect(reader).toHaveAttribute("data-theme", "dark");
  await page.getByLabel("Chế độ màu").selectOption("paper");
  await page.getByLabel("Cỡ chữ").selectOption("24");
  await page.getByLabel("Khoảng cách dòng").selectOption("2.2");
  await page.reload();
  await page.getByText("Tùy chọn đọc", { exact: true }).click();
  await expect(reader).toHaveAttribute("data-theme", "paper");
  await expect(page.getByLabel("Cỡ chữ")).toHaveValue("24");
  await expect(page.getByLabel("Khoảng cách dòng")).toHaveValue("2.2");
  await expect(page.locator(".reader-copy")).toHaveCSS("font-size", "24px");
  await expect(page.locator(".reader-copy")).toHaveCSS("line-height", "52.8px");
  await expect.poll(() => page.evaluate(async () => {
    const faces = await document.fonts.load('24px "Noto Serif"', "Tiếng Việt");
    return faces.some((face) => face.status === "loaded" && face.unicodeRange.toUpperCase().includes("U+1EA0-1EF9"));
  })).toBe(true);
  expect(await page.locator("html").evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath("hien-truyen-mobile.png") });
});
