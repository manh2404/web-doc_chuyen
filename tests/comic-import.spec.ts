import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { crc32 } from "node:zlib";
import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { usesIsolatedTestDb } from "../src/server/db/config.mts";
import { baseURL, cleanup, data, emails, register, signInWithForm, token } from "./account-fixtures";
import { keepBrowsersReadOnly } from "./read-only";

const exec = promisify(execFile);
const adminPath = "/api/v1/admin/import";

function archive(entries: [string, Buffer][]) {
  const chunks: Buffer[] = [];
  const directory: Buffer[] = [];
  let offset = 0;
  for (const [name, bytes] of entries) {
    const key = Buffer.from(name);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50);
    local.writeUInt16LE(20, 4);
    local.writeUInt32LE(crc32(bytes), 14);
    local.writeUInt32LE(bytes.length, 18);
    local.writeUInt32LE(bytes.length, 22);
    local.writeUInt16LE(key.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    local.copy(central, 8, 6, 28);
    central.writeUInt32LE(offset, 42);
    chunks.push(local, key, bytes);
    directory.push(central, key);
    offset += local.length + key.length + bytes.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(directory.reduce((n, chunk) => n + chunk.length, 0), 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...chunks, ...directory, end]);
}

test("admin kiểm tra ZIP, xuất bản ảnh, đọc và gỡ trên mobile", async ({ browser, request }, info) => {
  test.skip(!usesIsolatedTestDb(), "Tác vụ ghi chỉ chạy trên DB test tách riêng.");
  expect((await data<{ isolatedTest: boolean }>(await request.get("/api/v1/ready"), 200)).isolatedTest).toBe(true);
  expect((await request.get(adminPath)).status()).toBe(401);
  expect((await request.post(adminPath + "/upload?database=story_db&type=zip", { data: Buffer.from("x") })).status()).toBe(401);
  const context = await browser.newContext({ baseURL, viewport: { width: 360, height: 800 } });
  const member = await browser.newContext({ baseURL });
  const guest = await browser.newContext({ baseURL, viewport: { width: 360, height: 800 } });
  const slug = "comicqa-" + token;
  const rightsRef = slug + "-rights";
  const origin = { Origin: baseURL };
  try {
    await register(context.request, emails[0]);
    await exec(process.execPath, ["scripts/bootstrap-admin.mts", emails[0]]);
    await register(member.request, emails[2]);
    expect((await member.request.get(adminPath)).status()).toBe(403);
    expect((await member.request.post(adminPath, { data: {}, headers: origin })).status()).toBe(403);
    await data(await context.request.post(adminPath, { headers: origin, data: { action: "registry", database: "story_db", verified: true,
      source: { key: slug, name: "Nguồn fixture test", adapter: "local" }, rights: { key: rightsRef, sourceKey: slug, workId: slug,
        licenseName: "Fixture test", evidence: "Ảnh do Playwright tạo", rightsHolder: "Kiểm thử", attribution: "Hình thử nghiệm tách riêng.",
        allowedActions: ["metadata", "cover", "pages", "redisplay"], fixture: true } } }), 202);

    const comic = { schemaVersion: 1, sourceKey: slug, rightsRef, externalId: slug, slug, title: "Truyện ảnh kiểm thử " + token,
      alternativeTitles: ["Tên thay thế " + token], author: "Tác giả test", description: "Ảnh gốc do kiểm thử tạo.", status: "ongoing",
      type: "comic", cover: "cover.png", chapters: [
        { externalId: "0", numberLabel: "Mở đầu", sortOrder: 0, title: "Chương mở đầu", pages: ["pages/10.png", "pages/2.png"] },
        { externalId: "1", numberLabel: "Ngoại truyện", sortOrder: 1.5, title: "Chương kế", pages: ["pages/2.png"] },
      ] };
    const makeImage = (width: number, height: number, background: string) =>
      sharp({ create: { width, height, channels: 3, background } }).png().toBuffer();
    const [cover, first, second] = await Promise.all([makeImage(90, 135, "#909090"), makeImage(85, 130, "#cf8291"), makeImage(92, 145, "#bc7d32")]);
    const zipped = archive([["manifest.json", Buffer.from(JSON.stringify(comic))], ["cover.png", cover],
      ["pages/10.png", first], ["pages/2.png", second]]);
    const page = await context.newPage();
    await signInWithForm(page, emails[0]);
    await page.goto("/admin/nhap-truyen");
    await page.getByLabel("Tệp ZIP, CBZ hoặc JSON").setInputFiles({ name: "fixture.zip", mimeType: "application/zip", buffer: zipped });
    await page.getByRole("button", { name: "Tải gói lên" }).click();
    await expect(page.getByLabel("Đường dẫn gói trong thư mục nhập")).toHaveValue(/^uploads\/[\w-]+\.zip$/);
    await page.getByRole("button", { name: "Chạy kiểm tra" }).click();
    await expect(page.getByText("Đã thêm tác vụ vào hàng đợi.")).toBeVisible();
    await exec(process.execPath, ["scripts/comic-import.mts", "worker", "--db", "story_db", "--once"]);
    await expect(page.getByText(/1 bộ · 2 chương · 3 trang/)).toBeVisible();
    expect((await request.get("/api/v1/stories/" + slug)).status()).toBe(404);

    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Nhập gói này" }).click();
    await expect(page.getByText(/fixture\.zip|uploads\/.+Đang chờ/)).toBeVisible();
    await exec(process.execPath, ["scripts/comic-import.mts", "worker", "--db", "story_db", "--once"]);
    await page.getByRole("button", { name: "Quản lý truyện", exact: true }).click();
    const row = page.getByRole("listitem").filter({ hasText: comic.title });
    await expect(row.getByText(/Bản nháp/)).toBeVisible();
    const href = await row.getByRole("link", { name: "Xem trước" }).getAttribute("href");
    const id = href!.split("/").at(-1)!;
    const imageUrl = "/api/v1/comic-media/" + id + "/0-1";
    expect((await request.get(imageUrl)).status()).toBe(404);
    expect((await request.get(imageUrl + "?preview=1")).status()).toBe(404);
    expect((await context.request.get(imageUrl + "?preview=1")).status()).toBe(200);
    page.once("dialog", (dialog) => dialog.accept());
    await row.getByRole("button", { name: "Xuất bản", exact: true }).click();
    await expect(row.getByText(/Đã xuất bản/)).toBeVisible();

    const reader = await guest.newPage();
    await keepBrowsersReadOnly(reader);
    await reader.goto("/");
    await expect(reader.getByRole("heading", { name: comic.title, exact: true }).first()).toBeVisible();
    await reader.goto("/truyen?type=comic&q=" + encodeURIComponent("Ten thay the " + token));
    await reader.getByRole("link", { name: comic.title, exact: true }).click();
    await expect(reader.getByRole("heading", { name: "Nguồn và ghi công" })).toBeVisible();
    await reader.getByRole("link", { name: "Đọc từ đầu" }).click();
    await expect(reader).toHaveURL(/\/chuong\/0$/);
    const images = reader.getByRole("list", { name: "Các trang truyện" }).getByRole("img");
    await expect(images).toHaveCount(2);
    await expect.poll(() => images.first().evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(85);
    await images.last().scrollIntoViewIfNeeded();
    await expect.poll(() => images.last().evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(92);
    expect(await reader.locator("html").evaluate((node) => node.scrollWidth)).toBe(360);
    const image = await request.get(imageUrl);
    expect(image.status()).toBe(200);
    expect(image.headers()["content-type"]).toBe("image/png");
    expect((await image.body()).equals(first)).toBe(true);
    await reader.screenshot({ path: info.outputPath("comic-reader-360.png") });
    await reader.getByRole("link", { name: "Chương sau", exact: true }).click();
    await expect(reader).toHaveURL(/\/chuong\/1.5$/);
    page.once("dialog", (dialog) => dialog.accept());
    await row.getByRole("button", { name: "Gỡ", exact: true }).click();
    await expect(row.getByText(/Đã gỡ/)).toBeVisible();
    expect((await request.get(imageUrl)).status()).toBe(404);
  } finally {
    await Promise.all([context.close(), member.close(), guest.close()]);
    await cleanup();
  }
});
