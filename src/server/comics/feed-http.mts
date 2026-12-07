import { lookup } from "node:dns/promises";
import { request } from "node:https";
import { setTimeout as delay } from "node:timers/promises";
import ipaddr from "ipaddr.js";
import { ImportError } from "./model.mts";

const allowedHosts = new Set(["www.peppercarrot.com", "peppercarrot.com"]);
export function checkFeedUrl(url: URL) {
  if (url.protocol !== "https:" || !allowedHosts.has(url.hostname) || url.port || url.username || url.password ||
    url.search || url.hash || !url.pathname.startsWith("/0_sources/")) {
    throw new ImportError("SOURCE_URL", "URL nằm ngoài phạm vi API nguồn được duyệt.");
  }
}

export const publicAddress = (value: string) => ipaddr.isValid(value) && ipaddr.process(value).range() === "unicast";
type Download = { bytes?: Buffer; etag?: string; modified?: string };
type Headers = { etag?: string; modified?: string };
class Transient extends Error {
  readonly retryAfter: number;
  constructor(retryAfter = 0) { super("Temporary source failure"); this.retryAfter = retryAfter; }
}

function retryAfter(value?: string) {
  if (!value) return 0;
  return /^\d+$/.test(value) ? Number(value) * 1000 : Math.max(0, Date.parse(value) - Date.now()) || 0;
}

async function fetchPinned(url: URL, max: number, validators: Headers, redirects = 0): Promise<Download> {
  checkFeedUrl(url);
  const addresses = await lookup(url.hostname, { all: true }).catch(() => { throw new Transient(); });
  if (!addresses.length || addresses.some((entry) => !publicAddress(entry.address))) {
    throw new ImportError("SOURCE_ADDRESS", "DNS nguồn trả địa chỉ ngoài phạm vi mạng công khai.");
  }
  const address = addresses.find((item) => item.family === 4) ?? addresses[0];
  const res = await new Promise<import("node:http").IncomingMessage>((resolve, reject) => {
    const req = request(url, { agent: false, family: address.family, signal: AbortSignal.timeout(20_000),
      lookup: (_host, _options, done) => done(null, address.address, address.family),
      headers: { "Accept-Encoding": "identity", "User-Agent": "HienTruyen/1.0 (licensed Pepper&Carrot API)",
        ...(validators.etag && { "If-None-Match": validators.etag }),
        ...(validators.modified && { "If-Modified-Since": validators.modified }) } }, resolve);
    req.once("error", () => reject(new Transient()));
    req.end();
  });
  try {
    const status = res.statusCode ?? 0;
    if (status === 304) return {};
    if ([301, 302, 303, 307, 308].includes(status)) {
      if (redirects >= 3 || !res.headers.location) throw new ImportError("SOURCE_REDIRECT", "Redirect nguồn vượt giới hạn.");
      return await fetchPinned(new URL(res.headers.location, url), max, validators, redirects + 1);
    }
    if (status === 429 || status === 408 || status >= 500) throw new Transient(retryAfter(res.headers["retry-after"]));
    if (status !== 200) throw new ImportError("SOURCE_HTTP", "Nguồn trả HTTP " + status + ".");
    if (Number(res.headers["content-length"]) > max || (res.headers["content-encoding"] && res.headers["content-encoding"] !== "identity")) {
      throw new ImportError("SOURCE_LIMIT", "Phản hồi vượt giới hạn hoặc dùng mã hóa không hỗ trợ.");
    }
    const chunks: Buffer[] = [];
    let length = 0;
    for await (const part of res) {
      const chunk = Buffer.from(part);
      length += chunk.length;
      if (length > max) throw new ImportError("SOURCE_LIMIT", "Phản hồi nguồn vượt giới hạn.");
      chunks.push(chunk);
    }
    return { bytes: Buffer.concat(chunks, length), etag: res.headers.etag, modified: res.headers["last-modified"] };
  } catch (error) {
    if (error instanceof ImportError || error instanceof Transient) throw error;
    throw new Transient();
  } finally { res.destroy(); }
}

export async function downloadFeedAsset(url: URL, max: number, validators: Headers = {}) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try { return await fetchPinned(url, max, validators); }
    catch (error) {
      if (!(error instanceof Transient)) throw error;
      if (attempt === 2 || error.retryAfter > 30_000) throw new ImportError("SOURCE_RETRY", "Nguồn tạm thời chưa phản hồi. Hãy thử lại sau.", true);
      await delay(Math.max(error.retryAfter, 400 * 2 ** attempt + Math.random() * 250));
    }
  }
  throw new ImportError("SOURCE_RETRY", "Đã hết lượt thử nguồn.", true);
}
