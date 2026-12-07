import { writeFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { keepBrowsersReadOnly } from "./read-only";

type Metrics = { lcpMs: number; cls: number; ttfbMs: number };

test("SEO, header an toàn và số đo trang chủ trong Edge", async ({ page }, info) => {
  await keepBrowsersReadOnly(page);
  await page.addInitScript(() => {
    const values = { lcpMs: 0, cls: 0, ttfbMs: 0 };
    Object.assign(window, { __hienQuality: values });
    new PerformanceObserver((results) => {
      const last = results.getEntries().at(-1);
      if (last) values.lcpMs = last.startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((results) => {
      for (const entry of results.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
        if (!entry.hadRecentInput) values.cls += entry.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
  const samples = [];
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    await page.setViewportSize({ width, height });
    const response = await page.goto("/", { waitUntil: "load" });
    expect(response?.status()).toBe(200);
    expect(response?.headers()["x-content-type-options"]).toBe("nosniff");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Truyện nổi bật");
    await expect.poll(async () => {
      const href = await page.locator('link[rel="canonical"]').getAttribute("href");
      return href ? new URL(href).href : "";
    }).toBe("http://localhost:3001/");
    const measure = () => page.evaluate(() => {
      const metrics = (window as Window & { __hienQuality?: Metrics }).__hienQuality ?? { lcpMs: 0, cls: 0 };
      const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
      return { lcpMs: Math.round(metrics.lcpMs), cls: Number(metrics.cls.toFixed(4)), ttfbMs: Math.round(navigation.responseStart) };
    });
    await expect.poll(async () => (await measure()).lcpMs).toBeGreaterThan(0);
    samples.push({ width, height, ...await measure() });
  }
  const report = JSON.stringify({ browser: "Microsoft Edge", networkThrottling: false, cpuThrottling: false, samples }, null, 2);
  await writeFile(info.outputPath("quality-lab.json"), report);
  console.log("[Hiên Truyện lab]", JSON.stringify(samples));

  await page.goto("/truyen/buu-cuc-cuoi-mua");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/truyen\/buu-cuc-cuoi-mua$/);
  const data = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
  expect(data["@type"]).toBe("BreadcrumbList");
  expect(data.itemListElement.at(-1).name).toBe("Bưu cục cuối mưa");
  const sitemap = await page.request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  const xml = await sitemap.text();
  expect(xml).toContain("/buu-cuc-cuoi-mua/chuong/1");
  expect(xml).not.toContain("/tai-khoan");
  expect(await (await page.request.get("/robots.txt")).text()).toMatch(/Disallow:\s*\/\s*$/m);
});
