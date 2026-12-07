import { createHash, timingSafeEqual } from "node:crypto";

const idPattern = /^[a-f0-9]{24}$/;
export type Asset = {
  id: string; kind: "image" | "audio"; originalName: string; status: string; visibility: string; createdBy: string;
  durationSeconds?: number; variants: { name: string; url: string | null }[];
};
export type MediaRef = {
  assetId: string; key: string; ownerType: "product" | "story" | "chapter"; ownerId: string;
  kind: Asset["kind"]; published: boolean;
};

function config() {
  const url = process.env.MEDIA_API_URL;
  const key = process.env.MEDIA_SERVICE_KEY;
  if (!url || !key || key.length < 32) throw new MediaLinkError(503, "Chưa cấu hình kho media trong .env.local.");
  return { origin: new URL(url).origin, key };
}

export class MediaLinkError extends Error {
  readonly status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

export function internalMediaRequest(request: Request) {
  const authorization = request.headers.get("authorization") ?? "";
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(authorization), hash("Bearer " + config().key));
}

async function raw(path: string, request: RequestInit & { duplex?: "half" } = {}, authenticated = true) {
  const { origin, key } = config();
  const headers = new Headers(request.headers);
  if (authenticated) headers.set("Authorization", "Bearer " + key);
  return fetch(origin + "/api/v1" + path, {
    ...request, headers, cache: "no-store", redirect: "error",
    signal: AbortSignal.timeout(request.duplex || path.includes("-files/") || path.startsWith("/files/") ? 180_000 : 12_000),
  }).catch(() => { throw new MediaLinkError(503, "Kho media tạm thời không khả dụng."); });
}

async function requestData<T>(path: string, method = "GET", payload?: object): Promise<T> {
  const result = await raw(path, { method, ...(payload && {
    headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
  }) });
  const data = await result.json().catch(() => null);
  if (!result.ok || !data) throw new MediaLinkError(result.status, data?.error?.message ?? "Không thực hiện được thao tác media.");
  return data.data as T;
}

export const getAsset = (id: string) => requestData<Asset>("/assets/" + id);

const refPath = (ref: MediaRef) => "/assets/" + ref.assetId + "/references/" + ref.key;
const identity = (ref: MediaRef) => ref.assetId + "/" + ref.key;
const refData = (ref: MediaRef, state: "pending" | "active") => ({
  ownerType: ref.ownerType, ownerId: ref.ownerId, state, published: state === "active" && ref.published,
});

export async function stageMedia(desired: MediaRef[], previous: MediaRef[] = [], editorId?: string) {
  const existing = new Set(previous.map(identity));
  for (const ref of desired) {
    if (existing.has(identity(ref))) continue;
    const asset = await getAsset(ref.assetId);
    if (asset.kind !== ref.kind || asset.status !== "ready" || (editorId && asset.createdBy !== editorId)) {
      throw new MediaLinkError(400, "Chọn media đã xử lý thuộc đúng loại và đúng quyền.");
    }
    await requestData(refPath(ref), "PUT", refData(ref, "pending"));
  }
}

export async function syncMedia(desired: MediaRef[], previous: MediaRef[] = []) {
  try {
    for (const ref of desired) await requestData(refPath(ref), "PUT", refData(ref, "active"));
    const keep = new Set(desired.map(identity));
    for (const ref of previous) if (!keep.has(identity(ref))) await requestData(refPath(ref), "DELETE");
  } catch (error) {
    // Both old active and new pending references remain discoverable by reconciliation.
    console.warn("[media] Đợi đối soát liên kết", error instanceof MediaLinkError ? error.status : "Error");
  }
}

const allowedHeaders = ["accept-ranges", "cache-control", "content-length", "content-range", "content-type", "etag", "x-content-type-options"];

async function fileResponse(path: string, request: Request, authenticated: boolean) {
  const headers = new Headers();
  for (const name of ["range", "if-range", "if-none-match"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const upstream = await raw(path, { method: request.method, headers }, authenticated);
  const received = new Headers();
  for (const name of allowedHeaders) {
    const value = upstream.headers.get(name);
    if (value) received.set(name, value);
  }
  received.set("Cache-Control", authenticated ? "private, no-store" : (received.get("Cache-Control") ?? "no-store"));
  return new Response(upstream.body, { status: upstream.status, headers: received });
}

const variants = ["w320", "w768", "w1440", "audio"];
export async function publicMedia(request: Request, id: string, variant: string) {
  if (!idPattern.test(id) || !variants.includes(variant)) return new Response(null, { status: 404 });
  try { return await fileResponse("/files/" + id + "/" + variant, request, false); }
  catch { return new Response(null, { status: 503, headers: { "Cache-Control": "no-store" } }); }
}

export async function adminMedia(request: Request, segments: string[], actor: { id: string; role: "admin" | "editor" }, audio: boolean,
  canPreviewRelated?: (asset: Asset) => Promise<boolean>) {
  const [route = "assets", id, action] = segments;
  const fail = (status: number, message: string) => { throw new MediaLinkError(status, message); };
  const method = request.method;
  const kind = new URL(request.url).searchParams.get("kind") ?? "image";
  if (segments.length < 2 && route === "assets" && method === "GET") {
    if (kind !== "image" && !(audio && kind === "audio")) return fail(400, "Loại media chưa hợp lệ.");
    const query = new URLSearchParams({ kind });
    const page = new URL(request.url).searchParams.get("page");
    if (page) query.set("page", page);
    if (actor.role === "editor") query.set("createdBy", actor.id);
    return raw("/assets?" + query);
  }
  if (segments.length < 2 && route === "assets" && method === "POST") {
    if (kind !== "image" && !(audio && kind === "audio")) return fail(400, "Loại media chưa hợp lệ.");
    const contentType = request.headers.get("content-type") ?? "";
    if (!/^multipart\/form-data;\s*boundary=/i.test(contentType) || !request.body) return fail(415, "Chọn một tệp để tải lên.");
    const max = (kind === "audio" ? 100 : 10) * 1024 ** 2;
    if (Number(request.headers.get("content-length")) > max + 16384) return fail(413, "Tệp vượt giới hạn tải lên.");
    return raw("/assets?kind=" + kind, { method, body: request.body, duplex: "half",
      headers: { "Content-Type": contentType, "X-Media-Actor": actor.id } });
  }
  if (!id || !idPattern.test(id) || segments.length > 3) return fail(404, "Không tìm thấy đường dẫn media.");
  if (route === "jobs" && !action && method === "GET") {
    const upstream = await raw("/jobs/" + id);
    if (actor.role === "editor" && upstream.ok) {
      const { data } = await upstream.clone().json();
      if (data?.createdBy !== actor.id) return fail(404, "Không tìm thấy tác vụ.");
    }
    return upstream;
  }
  if (route !== "assets" && route !== "preview") return fail(404, "Không tìm thấy đường dẫn media.");
  const asset = await getAsset(id);
  if (actor.role === "editor" && asset.createdBy !== actor.id) {
    const readOnly = (method === "GET" || method === "HEAD") && (route === "preview" || !action);
    if (!readOnly || !await canPreviewRelated?.(asset)) return fail(404, "Không tìm thấy tệp.");
  }
  if (route === "preview" && action && variants.includes(action) && (method === "GET" || method === "HEAD")) {
    return fileResponse("/private-files/" + id + "/" + action, request, true);
  }
  if (route === "assets" && ((!action && ["GET","DELETE"].includes(method)) || (action === "retry" && method === "POST"))) {
    return raw("/assets/" + id + (action ? "/" + action : ""), { method });
  }
  return fail(404, "Không tìm thấy đường dẫn media.");
}

export function mediaFailure(error: MediaLinkError) {
  return Response.json({ error: { code: "MEDIA_REQUEST", message: error.message } }, {
    status: error.status, headers: { "Cache-Control": "no-store" },
  });
}
