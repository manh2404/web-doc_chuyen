import { expect, test, type APIRequestContext, type Locator, type Page } from "@playwright/test";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { promisify } from "node:util";
import { usesIsolatedTestDb } from "../src/server/db/config.mts";
import { baseURL, cleanup, data, emails, genreSlug, register, signInWithForm, slugs } from "./account-fixtures";

const adminPath = "/api/v1/admin";
const publicPath = "/api/v1/stories/";
const exec = promisify(execFile);
const title = "Bản thảo thử luồng đọc truyện";
const content = Array.from({ length: 25 }, (_, i) => "Đoạn " + (i + 1) +
  ". Mỗi sáng, con đường bên sông lại đổi màu. Lan thong thả đi qua hàng cây và ghi chép những điều mình nhìn thấy.").join("\n\n");
type Identity = { id: string; role: string };
type Story = { id: string; slug: string; version: number };
type Chapter = { id: string; version: number; chapterNumber: number };
type Progress = { version: number; textPosition: number; audioPositionSeconds: number; chapter: { id: string } | null; unavailable: boolean };

function waveFixture() {
  const count = 8000 * 18;
  const wav = Buffer.alloc(44 + count * 2);
  wav.write("RIFF", 0); wav.writeUInt32LE(wav.length - 8, 4); wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(16000, 28); wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(count * 2, 40);
  for (let sample = 0; sample < count; sample += 1) wav.writeInt16LE(Math.round(1800 * Math.sin(sample * Math.PI * 440 / 4000)), 44 + sample * 2);
  return wav;
}

async function uploadMedia(page: Page, kind: "image" | "audio", name: string, buffer: Buffer) {
  await page.goto("/admin/media");
  await page.getByLabel("Loại media").selectOption(kind);
  await page.locator('input[type="file"]').setInputFiles({ name, mimeType: kind === "image" ? "image/png" : "audio/wav", buffer });
  await page.getByRole("button", { name: "Tải lên", exact: true }).click();
  const card = page.getByRole("listitem").filter({ hasText: name });
  await expect(card.getByText("Sẵn sàng · Riêng tư")).toBeVisible({ timeout: 35_000 });
  return card.getByRole("textbox", { name: "Asset ID của " + name }).inputValue();
}

async function confirmed(page: Page, button: Locator) {
  page.once("dialog", (dialog) => dialog.accept());
  await button.click();
}

async function draftChapter(page: Page, audioAsset?: string) {
  await page.getByLabel("Số chương").fill("1");
  await page.getByLabel("Tên chương").fill("Quãng đường nhỏ");
  await page.getByLabel("Nội dung chương").fill(content);
  if (audioAsset) await page.getByLabel("Mã audio chương").fill(audioAsset);
  await page.getByRole("button", { name: "Tạo bản nháp chương" }).click();
  await expect(page.getByText("Đã tạo chương ở trạng thái bản nháp.")).toBeVisible();
}

async function readProgress(api: APIRequestContext, path: string): Promise<Progress> {
  return data(await api.get(path), 200);
}

async function savePosition(page: Page, fraction: number, useButton = true) {
  await page.bringToFront();
  await page.locator(".reader-copy").evaluate((article, part) => {
    const top = article.getBoundingClientRect().top + scrollY - 32;
    const span = Math.max(1, Math.min(article.clientHeight - innerHeight * 0.55, document.documentElement.scrollHeight - innerHeight - top));
    window.scrollTo({ top: Math.round(top + span * part), behavior: "instant" });
  }, fraction);
  if (useButton) await page.getByRole("button", { name: "Lưu tiến độ" }).evaluate((button) => (button as HTMLButtonElement).click());
}

test("quản trị, nội dung nháp, quyền cá nhân và xung đột giữa hai tab", async ({ browser, request }) => {
  test.skip(!usesIsolatedTestDb(), "Chỉ ghi vào MongoDB kiểm thử riêng.");
  expect((await (await request.get("/api/v1/ready")).json()).data.isolatedTest).toBe(true);
  const options = { baseURL, extraHTTPHeaders: { Origin: baseURL } };
  const admin = await browser.newContext(options);
  const editor = await browser.newContext(options);
  const member = await browser.newContext(options);
  const other = await browser.newContext(options);
  const [a, e, m, o] = [admin.request, editor.request, member.request, other.request];
  const page = await admin.newPage();
  let mediaImage: string | undefined;
  let mediaAudio: string | undefined;
  let main!: Story;
  let empty!: Story;
  let first!: Chapter;
  let third!: Chapter;

  try {
    await test.step("tạo tài khoản đã xác minh và cấp quyền", async () => {
      await register(a, emails[0]);
      await exec(process.execPath, ["scripts/bootstrap-admin.mts", emails[0]]);
      expect((await data<Identity>(await a.get("/api/v1/me"), 200)).role).toBe("admin");
      await register(e, emails[1]);
      await register(m, emails[2]);
      await register(o, emails[3]);
      await page.goto("/admin/thanh-vien?q=" + encodeURIComponent(emails[1]));
      await page.getByRole("combobox", { name: /^Vai trò của/ }).selectOption("editor");
      await confirmed(page, page.getByRole("button", { name: "Lưu vai trò" }));
      await expect(page.getByText("Đã cập nhật quyền thành viên.")).toBeVisible();
      expect((await data<Identity>(await e.get("/api/v1/me"), 200)).role).toBe("editor");
      await data(await request.get(adminPath + "/stories"), 401);
      await data(await m.get(adminPath + "/stories"), 403);
      await data(await e.get(adminPath + "/members"), 403);
      await data(await a.post(adminPath + "/stories", { data: { title: "x".repeat(410 * 1024) } }), 413);
    });

    if (process.env.DUAWEB_MEDIA_E2E === "1" && process.env.MEDIA_API_URL === "http://localhost:4019") {
      await test.step("admin tải ảnh và audio; editor bị chặn xem asset của người khác", async () => {
        mediaImage = await uploadMedia(page, "image", slugs[0] + ".png", await readFile("public/images/stories/hero.png"));
        mediaAudio = await uploadMedia(page, "audio", slugs[0] + ".wav", waveFixture());
        await data(await m.get(adminPath + "/media"), 403);
        await data(await e.get(adminPath + "/media/preview/" + mediaAudio + "/audio"), 404);
        expect((await a.get(adminPath + "/media/preview/" + mediaAudio + "/audio")).status()).toBe(200);
        expect((await request.get("/api/v1/media/" + mediaAudio + "/audio")).status()).toBe(404);
      });
    }
    await test.step("tạo thể loại và truyện từ quản trị, giữ kín bản nháp", async () => {
      await page.goto("/admin/the-loai");
      await page.getByLabel("Tên thể loại").fill("Thể loại kiểm thử");
      await page.getByLabel("Slug đường dẫn").fill(genreSlug);
      await page.getByRole("textbox", { name: "Mô tả", exact: true }).fill("Mô tả trước khi sửa.");
      await page.getByRole("button", { name: "Lưu thể loại" }).click();
      await expect(page.getByRole("heading", { name: "Sửa thể loại" })).toBeVisible();
      await page.getByRole("textbox", { name: "Mô tả", exact: true }).fill("Mô tả đã cập nhật.");
      await confirmed(page, page.getByRole("button", { name: "Lưu thể loại" }));
      await expect(page.getByText("Mô tả đã cập nhật.", { exact: true })).toBeVisible();

      await page.goto("/admin/truyen");
      await page.getByLabel("Tên truyện", { exact: true }).fill(title);
      await page.getByLabel("Slug đường dẫn").fill(slugs[0]);
      await page.getByLabel("Tác giả", { exact: true }).fill("Tác giả kiểm thử");
      await page.getByLabel("Giới thiệu").fill("Một truyện do bài kiểm thử tạo và tự dọn.");
      await page.getByLabel("Nguồn và quyền sử dụng").fill("Văn bản tự viết cho kiểm thử.");
      await page.getByLabel("Thể loại kiểm thử").check();
      if (mediaImage) {
        await page.getByLabel("Mã ảnh bìa").fill(mediaImage);
        await page.getByLabel("Mô tả ảnh bìa").fill("Bìa truyện kiểm thử");
        await page.locator('textarea[name="illustrations"]').fill(mediaImage + " | Minh họa đã tải lên");
      }
      await page.getByRole("button", { name: "Tạo bản nháp", exact: true }).click();
      await expect(page).toHaveURL(/\/admin\/truyen\/[a-f0-9]{24}$/);
      main = await data(await a.get(adminPath + "/stories/" + page.url().split("/").at(-1)), 200);
      await data(await request.get(publicPath + slugs[0]), 404);
      await data(await e.get(adminPath + "/stories/" + main.id), 403);
      const editorUser = await data<Identity>(await e.get("/api/v1/me"), 200);
      await page.getByRole("checkbox", { name: emails[1].split("@")[0] }).check();
      await confirmed(page, page.getByRole("button", { name: "Lưu phân công" }));
      await expect(page.getByText("Đã lưu phân công.")).toBeVisible();
      await data(await e.get(adminPath + "/stories/" + main.id), 200);
      await data(await e.put(adminPath + "/stories/" + main.id + "/editors", { data: { editorUserIds: [editorUser.id] } }), 403);
      await page.getByRole("link", { name: "Quản lý chương" }).click();
      await draftChapter(page, mediaAudio);
      const firstList = await data<{ chapters: Chapter[] }>(await e.get(adminPath + "/stories/" + main.id + "/chapters"), 200);
      first = firstList.chapters[0];
      await data(await request.get(publicPath + slugs[0] + "/chapters/1"), 404);
      if (mediaAudio) expect((await request.get("/api/v1/media/" + mediaAudio + "/audio")).status()).toBe(404);
      if (mediaAudio) {
        expect((await e.get(adminPath + "/media/preview/" + mediaAudio + "/audio")).status()).toBe(200);
        await data(await e.delete(adminPath + "/media/assets/" + mediaAudio), 404);
      }

      empty = await data(await a.post(adminPath + "/stories", { data: {
        title: "Truyện thử chưa có chương", slug: slugs[1], author: "Tác giả kiểm thử", description: "Dùng để thử mục lục trống.",
        rightsNote: "Văn bản tự viết cho kiểm thử.", genreIds: [], completionStatus: "ongoing", cover: null, featured: false,
      } }), 201);
      await data(await a.patch(adminPath + "/stories/" + empty.id, { data: { version: empty.version, publicationStatus: "published" } }), 200);
      await data(await e.patch(adminPath + "/stories/" + empty.id, { data: { title: "Thay tên" } }), 403);
      const assigned = await data<{ stories: Story[] }>(await e.get(adminPath + "/stories"), 200);
      expect(assigned.stories.map((item) => item.id)).toEqual([main.id]);
      const emptyPage = await member.newPage();
      await emptyPage.goto("/truyen/" + slugs[1]);
      await expect(emptyPage.getByText("Truyện chưa có chương công khai.")).toBeVisible();
      await expect(emptyPage.getByRole("link", { name: "Đọc từ đầu" })).toHaveCount(0);
      await emptyPage.close();
    });

    await test.step("biên tập viên sửa và xuất bản truyện được phân công", async () => {
      const chapterPath = adminPath + "/stories/" + main.id + "/chapters";
      const second = await data<Chapter>(await e.post(chapterPath, { data: { chapterNumber: 2, title: "Khúc giữa chưa công khai", content } }), 201);
      third = await data(await e.post(chapterPath, { data: { chapterNumber: 3, title: "Về đến nhà", content } }), 201);
      await data(await m.get(chapterPath), 403);
      await data(await e.patch(adminPath + "/chapters/" + first.id, { data: { version: first.version, title: "Quãng đường mới" } }), 200);
      await data(await e.patch(adminPath + "/chapters/" + first.id, { data: { version: first.version, title: "Sửa bằng bản cũ" } }), 409);
      const editorPage = await editor.newPage();
      await editorPage.goto("/admin/truyen/" + main.id + "/chuong");
      await editorPage.getByRole("button", { name: /Chương 1 · Quãng đường mới/ }).click();
      await confirmed(editorPage, editorPage.getByRole("button", { name: "Xuất bản chương" }));
      await expect(editorPage.getByText("Đã xuất bản chương.")).toBeVisible();
      await data(await e.post(adminPath + "/chapters/" + third.id + "/publish", { data: { version: third.version } }), 200);
      await data(await request.get(publicPath + slugs[0] + "/chapters/1"), 404);
      await editorPage.getByRole("link", { name: "Về thông tin truyện" }).click();
      await confirmed(editorPage, editorPage.getByRole("button", { name: "Xuất bản truyện" }));
      await expect(editorPage.getByText("Đã xuất bản truyện.")).toBeVisible();
      const published = await data<{ chapters: Chapter[] }>(await request.get(publicPath + slugs[0] + "/chapters"), 200);
      expect(published.chapters.map((item) => item.id)).toEqual([first.id, third.id]);
      const detail = await data<{ previous: Chapter | null; next: Chapter | null }>(await request.get(publicPath + slugs[0] + "/chapters/1"), 200);
      expect(detail.previous).toBeNull();
      expect(detail.next?.chapterNumber).toBe(3);
      await data(await request.get(publicPath + slugs[0] + "/chapters/" + second.chapterNumber), 404);
      for (const input of [{ chapterNumber: 2.5, numberLabel: "Ngoại truyện" }, { chapterNumber: 10 }]) {
        const added = await data<Chapter>(await e.post(chapterPath, { data: { ...input, title: "Cuộc gặp bên sông", content } }), 201);
        await data(await e.post(adminPath + "/chapters/" + added.id + "/publish", { data: { version: added.version } }), 200);
      }
      const ordered = await data<{ chapters: Chapter[] }>(await request.get(publicPath + slugs[0] + "/chapters"), 200);
      expect(ordered.chapters.map((chapter) => chapter.chapterNumber)).toEqual([1, 2.5, 3, 10]);
      const filtered = await data<{ chapters: Chapter[] }>(await request.get(publicPath + slugs[0] + "/chapters?q=ngoai%20truyen"), 200);
      expect(filtered.chapters.map((chapter) => chapter.chapterNumber)).toEqual([2.5]);
      const fraction = await data<{ next: Chapter }>(await request.get(publicPath + slugs[0] + "/chapters/2.5"), 200);
      expect(fraction.next.chapterNumber).toBe(3);
      await data(await request.get(publicPath + slugs[0] + "/chapters/2.5001"), 400);
      const sitemap = await (await request.get("/sitemap.xml")).text();
      expect(sitemap).toContain(slugs[0] + "/chuong/1");
      expect(sitemap).not.toContain(slugs[0] + "/chuong/2</loc>");
      await editorPage.close();
    });

    await test.step("tủ sách, lưu tiến độ và xử lý hai tab", async () => {
      const storyURL = "/truyen/" + slugs[0];
      const progressPath = "/api/v1/progress/" + main.id;
      const memberPage = await member.newPage();
      await memberPage.goto(storyURL);
      if (mediaImage) {
        await expect(memberPage.getByRole("img", { name: "Bìa truyện kiểm thử" })).toBeVisible();
        await expect.poll(() => memberPage.getByRole("img", { name: "Minh họa đã tải lên" }).evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
      }
      await memberPage.getByRole("button", { name: "Thêm vào tủ sách" }).click();
      await expect(memberPage.getByText("Đã thêm vào tủ sách.")).toBeVisible();
      expect(await data(await o.get("/api/v1/bookshelf"), 200)).toEqual([]);
      await data(await o.delete("/api/v1/bookshelf/" + main.id), 200);
      expect(await data<{ storyId: string }[]>(await m.get("/api/v1/bookshelf"), 200)).toEqual(
        expect.arrayContaining([expect.objectContaining({ storyId: main.id })]),
      );
      expect((await readProgress(o, progressPath)).version).toBe(0);

      const operation = { chapterId: first.id, textPosition: 0.05, expectedVersion: 0, operationId: randomUUID() };
      expect((await data<Progress>(await m.put(progressPath, { data: operation }), 200)).version).toBe(1);
      expect((await data<Progress>(await m.put(progressPath, { data: operation }), 200)).version).toBe(1);
      await data(await m.put(progressPath, { data: { ...operation, textPosition: 0.06 } }), 409);
      const otherId = (await data<Identity>(await o.get("/api/v1/me"), 200)).id;
      await data(await m.put(progressPath, { data: { ...operation, authUserId: otherId } }), 400);
      await data(await request.get(progressPath), 401);
      await data(await m.put("/api/v1/progress/" + empty.id, { data: operation }), 404);

      const chapterURL = storyURL + "/chuong/1";
      const tabA = await member.newPage();
      const tabB = await member.newPage();
      await Promise.all([tabA.goto(chapterURL), tabB.goto(chapterURL)]);
      for (const tab of [tabA, tabB]) await expect(tab.getByRole("button", { name: "Lưu tiến độ" })).toBeEnabled();
      await savePosition(tabA, 0.25, false);
      await expect.poll(async () => (await readProgress(m, progressPath)).textPosition).toBeCloseTo(0.25, 2);
      await savePosition(tabB, 0.72);
      await expect(tabB.getByText("Chọn vị trí muốn dùng.")).toBeVisible();
      await tabB.getByRole("button", { name: "Dùng vị trí đã lưu" }).click();
      await expect(tabB.getByText("Đã dùng vị trí lưu trong tài khoản.")).toBeVisible();
      expect((await readProgress(m, progressPath)).textPosition).toBeCloseTo(0.25, 2);
      await tabB.waitForFunction(() => window.scrollY > 500);
      await savePosition(tabA, 0.38);
      await expect.poll(async () => (await readProgress(m, progressPath)).textPosition).toBeCloseTo(0.38, 2);
      await savePosition(tabB, 0.66);
      await expect(tabB.getByText("Chọn vị trí muốn dùng.")).toBeVisible();
      await tabB.getByRole("button", { name: "Giữ vị trí này" }).click();
      await expect.poll(async () => (await readProgress(m, progressPath)).textPosition).toBeCloseTo(0.66, 2);
      await tabB.waitForFunction(() => window.scrollY > 500);
      await data(await m.put(progressPath, { data: operation }), 409);
      expect((await readProgress(o, progressPath)).version).toBe(0);
      await tabA.close();
      await tabB.close();

      await memberPage.goto("/tu-sach");
      await expect(memberPage.getByRole("link", { name: title })).toBeVisible();
      await expect(memberPage.getByText(/66%$/)).toBeVisible();
      await memberPage.getByRole("link", { name: "Đọc tiếp" }).click();
      await expect(memberPage).toHaveURL(/\/chuong\/1\?tiep=1$/);
      await memberPage.waitForFunction(() => window.scrollY > 500);
      await memberPage.getByText("Tùy chọn đọc", { exact: true }).click();
      await memberPage.getByLabel("Chế độ màu").selectOption("dark");
      await expect.poll(async () => (await data<{ readingPreferences: { theme: string } }>(await m.get("/api/v1/me"), 200)).readingPreferences.theme).toBe("dark");
      await memberPage.reload();
      await expect(memberPage.locator(".reader-page")).toHaveAttribute("data-theme", "dark");

      await data(await m.post("/api/auth/sign-out", { data: {} }), 200);
      await memberPage.goto("/tu-sach");
      await expect(memberPage.getByText("Đăng nhập để mở tủ sách và đồng bộ vị trí đọc.")).toBeVisible();
      await signInWithForm(memberPage, emails[2]);
      expect((await readProgress(m, progressPath)).textPosition).toBeCloseTo(0.66, 2);
      await memberPage.goto(chapterURL);
      await memberPage.bringToFront();
      if (mediaAudio) {
        await expect(memberPage.getByRole("button", { name: "Lưu tiến độ" })).toBeEnabled();
        const path = "/api/v1/media/" + mediaAudio + "/audio";
        const range = await memberPage.request.get(path, { headers: { Range: "bytes=400-799" } });
        expect(range.status()).toBe(206);
        expect((await range.body()).byteLength).toBe(400);
        const audio = memberPage.locator("audio");
        await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.duration)).toBeGreaterThan(17);
        await memberPage.getByLabel("Tốc độ phát").selectOption("1.5");
        expect(await audio.evaluate((player: HTMLAudioElement) => player.playbackRate)).toBe(1.5);
        await audio.click({ position: { x: 20, y: 26 } });
        await expect.poll(() => audio.evaluate((player: HTMLAudioElement) => player.paused)).toBe(false);
        await audio.click({ position: { x: 20, y: 26 } });
        await expect.poll(() => audio.evaluate((player: HTMLAudioElement) => player.paused)).toBe(true);
        await audio.evaluate((player: HTMLAudioElement) => { player.currentTime = 7; });
        await expect.poll(() => audio.evaluate((player: HTMLAudioElement) => ({
          time: Math.round(player.currentTime), seeking: player.seeking, ready: player.readyState > 1,
        }))).toEqual({ time: 7, seeking: false, ready: true });
        await expect.poll(async () => (await readProgress(m, progressPath)).audioPositionSeconds).toBeCloseTo(7, 1);
        await memberPage.reload();
        await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.currentTime)).toBeCloseTo(7, 1);
      }
      const latest = await data<{ chapters: Chapter[] }>(await a.get(adminPath + "/stories/" + main.id + "/chapters"), 200);
      const latestFirst = latest.chapters.find((item) => item.id === first.id)!;
      await data(await a.post(adminPath + "/chapters/" + first.id + "/archive", { data: { version: latestFirst.version } }), 200);
      await data(await request.get(publicPath + slugs[0] + "/chapters/1"), 404);
      if (mediaAudio) expect((await request.get("/api/v1/media/" + mediaAudio + "/audio")).status()).toBe(404);
      await expect(memberPage.getByRole("heading", { name: "Chương đã được gỡ" })).toBeVisible({ timeout: 20_000 });
      expect(await readProgress(m, progressPath)).toMatchObject({ chapter: null, unavailable: true });
      await data(await m.put(progressPath, { data: { ...operation, operationId: randomUUID() } }), 404);
      expect((await data<{ removed: number }>(await o.delete(progressPath), 200)).removed).toBe(0);
      await memberPage.goto("/tu-sach?xem=lich-su");
      await expect(memberPage.getByRole("link", { name: title })).toBeVisible();
      await confirmed(memberPage, memberPage.getByRole("button", { name: "Xóa toàn bộ lịch sử" }));
      await expect(memberPage.getByText("Bạn chưa có lịch sử đọc.")).toBeVisible();
      const removed = await readProgress(m, progressPath);
      expect(removed.chapter).toBeNull();
      expect(removed.unavailable).toBe(false);
      expect((await data<{ storyId: string }[]>(await m.get("/api/v1/bookshelf"), 200)).some((item) => item.storyId === main.id)).toBe(true);
    });
  } finally {
    if (mediaImage && main) {
      await a.patch(adminPath + "/stories/" + main.id, { data: { publicationStatus: "archived", cover: null, illustrations: [] } }).catch(() => {});
    }
    if (mediaAudio && main && first) {
      const list = await a.get(adminPath + "/stories/" + main.id + "/chapters").catch(() => null);
      const children = list?.ok() ? (await list.json()).data?.chapters as Chapter[] : [];
      const chapter = children?.find((value) => value.id === first.id);
      if (chapter) await a.patch(adminPath + "/chapters/" + first.id, { data: { audioAssetId: null, version: chapter.version } }).catch(() => {});
    }
    for (const id of [mediaImage, mediaAudio]) if (id) await a.delete(adminPath + "/media/assets/" + id).catch(() => {});
    await Promise.all([admin.close(), editor.close(), member.close(), other.close()]);
    await cleanup();
  }
});
