import { expect, type APIRequestContext, type APIResponse, type Page } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { readFile, readdir, unlink } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { MongoClient } from "mongodb";
import { isolatedMongoUri, usesIsolatedTestDb } from "../src/server/db/config.mts";

export const baseURL = "http://localhost:3001";
export const token = randomBytes(6).toString("hex");
export const emails = ["admin", "editor", "member", "other"].map((role) => "storyqa-" + token + "-" + role + "@example.test");
export const slugs = ["main", "empty"].map((kind) => "storyqa-" + token + "-" + kind);
export const genreSlug = "storyqa-" + token;
const started = Date.now();
const password = randomBytes(18).toString("base64url");

export async function data<T>(response: APIResponse, status: number): Promise<T> {
  const body = await response.json().catch(() => null);
  const pathname = new URL(response.url()).pathname;
  const code = body?.error?.code ?? body?.code;
  const hint = typeof code === "string" && /^[A-Z_0-9]+$/.test(code) ? " (" + code + ")" : "";
  expect(response.status(), pathname + hint).toBe(status);
  return body?.data as T;
}

async function testMail() {
  const directory = join(process.cwd(), ".dev-mail");
  const entries = await readdir(directory).catch((error) => {
    if (error.code === "ENOENT") return [];
    throw error;
  });
  const found = [];
  for (const entry of entries) {
    if (!/^\d+-verify-[0-9a-f-]+\.txt$/.test(entry) || Number(entry.split("-")[0]) < started) continue;
    const path = join(directory, entry);
    const body = await readFile(path, "utf8");
    const email = emails.find((candidate) => body.startsWith("To: " + candidate + "\n"));
    if (email) found.push({ email, path, url: body.trimEnd().split("\n").at(-1)! });
  }
  return found;
}

async function postAuth(api: APIRequestContext, path: string, input: object) {
  let response = await api.post("/api/auth/" + path, { data: input });
  if (response.status() === 429) {
    await pause(11_000);
    response = await api.post("/api/auth/" + path, { data: input });
  }
  await data(response, 200);
}

async function signIn(api: APIRequestContext, email: string) {
  await postAuth(api, "sign-in/email", { email, password });
}

export async function signInWithForm(page: Page, email: string) {
  await page.goto("/dang-nhap");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/tai-khoan$/);
}

export async function register(api: APIRequestContext, email: string) {
  await postAuth(api, "sign-up/email", { email, name: email.split("@")[0], password, callbackURL: baseURL + "/dang-nhap" });
  let link: string | undefined;
  for (let tries = 0; tries < 30 && !link; tries += 1) {
    link = (await testMail()).find((item) => item.email === email)?.url;
    if (!link) await pause(300);
  }
  expect(Boolean(link), "Đã nhận thư xác minh thử").toBe(true);
  expect(new URL(link!).origin).toBe(baseURL);
  const result = await api.get(link!, { maxRedirects: 0 });
  expect([302, 303, 307]).toContain(result.status());
  await signIn(api, email);
}

export async function cleanup() {
  if (!usesIsolatedTestDb()) throw new Error("Tiến trình kiểm thử cần MongoDB local tách riêng.");
  const client = new MongoClient(isolatedMongoUri, { serverSelectionTimeoutMS: 5000 });
  try {
    const db = client.db("story_db");
    const [users, stories] = await Promise.all([
      db.collection("auth_users").find({ email: { $in: emails } }).project({ _id: 1 }).toArray(),
      db.collection("stories").find({ slug: { $in: slugs } }).project({ _id: 1 }).toArray(),
    ]);
    const ids = users.map(({ _id }) => _id);
    const owners = ids.map(String);
    const storyIds = stories.map(({ _id }) => _id);
    for (const collection of ["bookshelves", "reading_progress", "profiles"]) {
      await db.collection(collection).deleteMany({ authUserId: { $in: owners } });
    }
    for (const collection of ["auth_sessions", "auth_accounts"]) {
      await db.collection(collection).deleteMany({ userId: { $in: [...ids, ...owners] } });
    }
    await db.collection("chapters").deleteMany({ storyId: { $in: storyIds } });
    await db.collection("stories").deleteMany({ _id: { $in: storyIds }, slug: { $in: slugs } });
    await db.collection("genres").deleteOne({ slug: genreSlug });
    await db.collection("content_audit").deleteMany({ actorUserId: { $in: owners } });
    await db.collection("auth_verifications").deleteMany({ identifier: { $in: emails } });
    await db.collection("auth_users").deleteMany({ _id: { $in: ids }, email: { $in: emails } });
  } finally {
    await client.close();
  }
  for (const mail of await testMail()) await unlink(mail.path);
}
