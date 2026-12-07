import { createHash, randomUUID } from "node:crypto";
import { lstat, mkdir, open, readdir, realpath, rename, unlink, writeFile } from "node:fs/promises";
import { basename, dirname, extname, isAbsolute, relative, resolve } from "node:path";
import sharp from "sharp";
import { openPromise, type Entry } from "yauzl";
import { ImportError, limits, manifestPath, naturalOrder, type ComicAsset } from "./model.mts";

export type Input = {
  manifests: string[];
  read(path: string, max: number): Promise<Buffer>;
  archive(path: string): Promise<Input>;
  entries: string[];
  close(): void;
};

export const importRoot = () => resolve(/* turbopackIgnore: true */ process.env.COMIC_IMPORT_ROOT || "import-data/incoming");
export const comicStorage = () => resolve(/* turbopackIgnore: true */ process.env.COMIC_STORAGE_ROOT || "import-data/storage");
export const isPicture = (path: string) => /\.(jpg|jpeg|png|webp)$/i.test(path);
const isArchive = (path: string) => /\.(zip|cbz)$/i.test(path);
export const checksum = (buffer: Buffer | string) => createHash("sha256").update(buffer).digest("hex");

function safePath(path: string) {
  if (!manifestPath.safeParse(path).success) throw new ImportError("INPUT_PATH", "Đường dẫn tệp không hợp lệ.");
  return path;
}

async function checkedPath(root: string, path: string) {
  let current = root;
  for (const segment of safePath(path).split("/")) {
    current = resolve(current, segment);
    const stat = await lstat(current).catch((error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT") throw new ImportError("MISSING_FILE", "Thiếu tệp trong gói nhập.");
      throw error;
    });
    if (stat.isSymbolicLink()) throw new ImportError("INPUT_LINK", "Gói nhập chứa liên kết tệp.");
  }
  const returned = relative(root, await realpath(current));
  if (isAbsolute(returned) || returned.split(/[\\/]/)[0] === "..") throw new ImportError("INPUT_PATH", "Tệp nằm ngoài thư mục nhập.");
  return current;
}

async function readFileBounded(file: string, max: number) {
  const handle = await open(file);
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || stat.size > max) throw new ImportError("FILE_LIMIT", "Tệp vượt giới hạn hoặc không phải tệp thường.");
    const bytes = Buffer.alloc(stat.size + 1);
    const { bytesRead } = await handle.read({ buffer: bytes, length: bytes.length, position: 0 });
    if (bytesRead !== stat.size) throw new ImportError("FILE_CHANGED", "Tệp thay đổi trong lúc nhập.", true);
    return bytes.subarray(0, bytesRead);
  } finally { await handle.close(); }
}

async function zipInput(file: string): Promise<Input> {
  if ((await lstat(file)).size > limits.archive) throw new ImportError("ARCHIVE_LIMIT", "Archive vượt 512 MiB.");
  const zip = await openPromise(file, { strictFileNames: true, autoClose: false, validateEntrySizes: true })
    .catch(() => { throw new ImportError("INVALID_ZIP", "Không mở được archive ZIP/CBZ."); });
  const index = new Map<string, Entry>();
  const seen = new Set<string>();
  try {
    if (zip.entryCount > limits.entries) throw new ImportError("ARCHIVE_LIMIT", "Archive chứa quá nhiều mục.");
    let total = 0;
    for await (const entry of zip.eachEntry()) {
      const path = safePath(entry.fileName.replace(/\/$/, ""));
      const identity = path.normalize("NFC").toLowerCase();
      const mode = (entry.externalFileAttributes >>> 16) & 0o170000;
      const directory = entry.fileName.endsWith("/");
      if (seen.has(identity) || (mode !== 0 && mode !== (directory ? 0o040000 : 0o100000)) ||
        (entry.generalPurposeBitFlag & 1) !== 0) throw new ImportError("ARCHIVE_ENTRY", "Archive có mục trùng, liên kết hoặc mã hóa.");
      seen.add(identity);
      if (directory) continue;
      total += entry.uncompressedSize;
      if (total > limits.uncompressed || entry.uncompressedSize > limits.image ||
        entry.uncompressedSize > Math.max(1, entry.compressedSize) * 200) {
        throw new ImportError("ARCHIVE_LIMIT", "Mục archive vượt giới hạn giải nén hoặc tỷ lệ nén.");
      }
      index.set(path, entry);
    }
    const entries = [...index.keys()].sort(naturalOrder);
    return { entries, manifests: entries.filter(isManifest), close: () => zip.close(),
      archive: async () => { throw new ImportError("NESTED_ZIP", "Đặt CBZ cạnh manifest bên ngoài archive."); },
      async read(path, max) {
        const entry = index.get(safePath(path));
        if (!entry) throw new ImportError("MISSING_FILE", "Thiếu tệp trong archive.");
        if (entry.uncompressedSize > max) throw new ImportError("FILE_LIMIT", "Tệp vượt giới hạn.");
        const stream = await zip.openReadStreamPromise(entry);
        const buffers: Buffer[] = [];
        let size = 0;
        for await (const chunk of stream) {
          const buffer = Buffer.from(chunk);
          size += buffer.length;
          if (size > max) throw new ImportError("FILE_LIMIT", "Tệp vượt giới hạn.");
          buffers.push(buffer);
        }
        return Buffer.concat(buffers, size);
      } };
  } catch (error) {
    zip.close();
    if (error instanceof ImportError) throw error;
    throw new ImportError("INVALID_ZIP", "Danh mục archive không hợp lệ.");
  }
}

function isManifest(path: string) { return /^manifest(?:[.-][\w-]+)?\.json$/i.test(basename(path)); }

export async function localInput(input = "."): Promise<Input> {
  const base = await realpath(/* turbopackIgnore: true */ importRoot()).catch(() => { throw new ImportError("IMPORT_ROOT", "Chưa có thư mục đầu vào."); });
  const path = input === "." ? base : await checkedPath(base, input);
  const stats = await lstat(path);
  if (stats.isFile() && isArchive(path)) return zipInput(path);
  const root = stats.isDirectory() ? path : dirname(path);
  const walk = async (prefix = "", depth = 0): Promise<string[]> => {
    if (depth > 12) throw new ImportError("INPUT_DEPTH", "Thư mục quá sâu.");
    const found: string[] = [];
    const directory = prefix ? await checkedPath(root, prefix.slice(0, -1)) : root;
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const name = safePath(prefix + entry.name);
      if (entry.isSymbolicLink()) throw new ImportError("INPUT_LINK", "Gói nhập chứa liên kết tệp.");
      if (entry.isDirectory()) found.push(...await walk(name + "/", depth + 1));
      else if (entry.isFile()) found.push(name);
      if (found.length > limits.entries) throw new ImportError("INPUT_LIMIT", "Thư mục chứa quá nhiều tệp.");
    }
    return found;
  };
  const entries = stats.isDirectory() ? (await walk()).sort(naturalOrder) : [basename(path)];
  return { entries, manifests: stats.isFile() ? entries.filter((entry) => extname(entry).toLowerCase() === ".json") : entries.filter(isManifest),
    read: async (name, max) => readFileBounded(await checkedPath(root, name), max),
    archive: async (name) => zipInput(await checkedPath(root, name)), close() {} };
}

const inputFormats = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp" } as const;
export async function inspectImage(bytes: Buffer): Promise<ComicAsset> {
  if (!bytes.length || bytes.length > limits.image) throw new ImportError("IMAGE_SIZE", "Ảnh rỗng hoặc vượt 10 MiB.");
  const image = sharp(bytes, { limitInputPixels: limits.pixels, failOn: "warning" });
  try {
    const info = await image.metadata();
    const format = info.format as keyof typeof inputFormats;
    const { width, height } = info.autoOrient;
    if (!Object.hasOwn(inputFormats, format) || !width || !height || width * height > limits.pixels || (info.pages ?? 1) !== 1) {
      throw new Error("image");
    }
    await image.stats();
    return { sha256: checksum(bytes), width, height, sizeBytes: bytes.length, mime: inputFormats[format] };
  } catch { throw new ImportError("INVALID_IMAGE", "Chỉ nhận ảnh JPEG, PNG hoặc WebP tĩnh đọc được và trong giới hạn pixel."); }
}

export function blobPath(sha256: string) {
  if (!/^[a-f0-9]{64}$/.test(sha256)) throw new ImportError("INVALID_CHECKSUM", "Mã kiểm ảnh không hợp lệ.");
  return resolve(comicStorage(), sha256.slice(0, 2), sha256);
}

export async function saveBlob(asset: ComicAsset, bytes: Buffer) {
  if (asset.sha256 !== checksum(bytes) || asset.sizeBytes !== bytes.length) throw new ImportError("CHECKSUM_MISMATCH", "Ảnh đổi nội dung trong lúc nhập.");
  const path = blobPath(asset.sha256);
  const existing = await lstat(path).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error;
    return null;
  });
  if (existing?.isFile() && existing.size === asset.sizeBytes && checksum(await readFileBounded(path, limits.image)) === asset.sha256) return;
  await mkdir(dirname(path), { recursive: true });
  const temporary = path + "." + randomUUID() + ".part";
  try {
    await writeFile(temporary, bytes, { flag: "wx" });
    await rename(temporary, path);
  } finally { await unlink(temporary).catch(() => {}); }
}

export async function verifyBlob(asset: ComicAsset) {
  const bytes = await readFileBounded(blobPath(asset.sha256), limits.image).catch(() => null);
  return Boolean(bytes && bytes.length === asset.sizeBytes && checksum(bytes) === asset.sha256);
}

export async function coverThumbnail(bytes: Buffer) {
  return sharp(bytes, { limitInputPixels: limits.pixels, failOn: "warning" }).rotate()
    .resize({ width: 320, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
}
