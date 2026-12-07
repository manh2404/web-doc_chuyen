"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import type { jobDto } from "@/server/comics/jobs.mts";
import type { Publication } from "@/server/stories/schema.mts";
import { storyRequest } from "./client-api";
import { publicationLabels } from "./admin-controls";

type Job = ReturnType<typeof jobDto>;
type Snapshot = {
  writeEnabled: boolean;
  registry: { key: string; name: string; adapter: "local" | "peppercarrot"; enabled: boolean; syncEnabled: boolean }[];
  grants: { key: string; licenseName: string; status: "verified" | "pending" | "revoked"; expired: boolean; workId: string }[];
  jobs: Job[];
  imported: { id: string; title: string; slug: string; publicationStatus: Publication; rightsRef: string }[];
};
const tabs = [["input", "Nhập truyện"], ["sources", "Nguồn truyện"], ["jobs", "Tiến trình"], ["comics", "Quản lý truyện"]] as const;
const statuses = { queued: "Đang chờ", running: "Đang chạy", partial: "Hoàn thành một phần",
  succeeded: "Hoàn thành", failed: "Thất bại", cancelled: "Đã dừng" };
const rightsStatus = { verified: "Đã xác minh", pending: "Chờ xác minh", revoked: "Đã thu hồi" } as const;
const active = (job: Job) => job.status === "queued" || job.status === "running";
const database = "story_db";
const actionPath = "/admin/import";

export function ComicImportAdmin() {
  const [tab, setTab] = useState<(typeof tabs)[number][0]>("input");
  const [data, setData] = useState<Snapshot | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [path, setPath] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [source, setSource] = useState("");
  const refresh = useCallback(async () => {
    try { setData(await storyRequest<Snapshot>(actionPath)); }
    catch (problem) { setError(true); setMessage(problem instanceof Error ? problem.message : "Chưa tải được quản trị nhập truyện."); }
  }, []);
  useEffect(() => { void Promise.resolve().then(refresh); }, [refresh]);
  const polling = Boolean(data?.jobs.some(active));
  useEffect(() => {
    if (!polling) return;
    const timer = window.setInterval(() => void refresh(), 2500);
    return () => window.clearInterval(timer);
  }, [polling, refresh]);

  async function operation<T>(task: () => Promise<T>, message: string) {
    setMessage("");
    setError(false);
    setBusy(true);
    try { const result = await task(); setMessage(message); await refresh(); return result; }
    catch (problem) { setError(true); setMessage(problem instanceof Error ? problem.message : "Chưa thực hiện được thao tác."); }
    finally { setBusy(false); }
  }
  const send = <T,>(payload: object) =>
    storyRequest<T>(actionPath, { method: "POST", body: payload });

  async function enqueue(mode: "dry-run" | "import" | "sync", input: { input?: string; source?: string }) {
    if (mode !== "dry-run" && !window.confirm("Nhập vào story_db và lưu chương ở trạng thái chờ xuất bản?")) return;
    const result = await operation(() => send<{ id: string }>({ action: "job", requestKey: crypto.randomUUID(),
      data: { mode, database, ...input } }), "Đã thêm tác vụ vào hàng đợi.");
    if (result) setTab("jobs");
  }

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) return;
    const extension = file.name.split(".").at(-1)?.toLowerCase() ?? "";
    const result = await operation(() => storyRequest<{ path: string }>(actionPath + "/upload?database=" + database +
      "&type=" + encodeURIComponent(extension), { method: "POST", body: file }), "Đã tải gói lên. Hãy chạy kiểm tra trước khi nhập.");
    if (result) setPath(result.path);
  }

  async function registry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const value = String(fields.get("registry") ?? "");
    const verified = fields.has("verify");
    if (verified && !window.confirm("Xác nhận đã xem bằng chứng và các quyền khai báo cho đúng tác phẩm?")) return;
    await operation(async () => {
      let doc: { source?: object; rights?: object };
      try { doc = JSON.parse(value); }
      catch { throw new Error("Hồ sơ phải là JSON hợp lệ."); }
      return send({ action: "registry", database, source: doc?.source, rights: doc?.rights, verified });
    }, verified ? "Đã lưu hồ sơ xác minh." : "Đã lưu hồ sơ chờ xác minh.");
  }

  function change(action: string, parameters: object, feedback: string, confirm?: string) {
    if (confirm && !window.confirm(confirm)) return;
    void operation(() => send({ action, database, ...parameters }), feedback);
  }

  const disabled = busy || !data?.writeEnabled;
  return <div className="grid gap-4">
    <nav className="flex flex-wrap gap-2" aria-label="Nhập truyện tranh">
      {tabs.map(([key, title]) => <button key={key} type="button" className={tab === key ? "story-button" : "story-outline"}
        aria-pressed={tab === key} onClick={() => setTab(key)}>{title}</button>)}
      <button type="button" onClick={() => void refresh()} className="story-outline">Làm mới</button>
    </nav>
    {message && <p className={error ? "story-error" : "story-notice"} role={error ? "alert" : "status"}>{message}</p>}
    {!data && !error && <p role="status">Đang tải hồ sơ và tác vụ…</p>}
    {data && !data.writeEnabled && <p className="story-notice">Bật COMIC_IMPORT_ALLOW_WRITE=1 trong môi trường development để nhập dữ liệu.</p>}
    {data && tab === "input" && <div className="grid gap-4 lg:grid-cols-2">
      <section className="story-panel grid content-start gap-4">
        <h2 className="story-title text-xl">Nhập từ tệp</h2>
        <p className="text-sm text-muted">Đặt thư mục hoặc gói có manifest trong thư mục nhập. ZIP chứa manifest và ảnh là cách tải lên cùng lúc.</p>
        <form onSubmit={upload} className="grid gap-2">
          <label className="grid gap-1">Tệp ZIP, CBZ hoặc JSON
            <input type="file" className="story-input" accept=".zip,.cbz,.json" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
          </label>
          <button type="submit" className="story-outline justify-self-start" disabled={disabled || !file}>Tải gói lên</button>
        </form>
        <label className="grid gap-1">Đường dẫn gói trong thư mục nhập
          <input className="story-input" placeholder="bo-truyen/manifest.json" value={path} onChange={(event) => setPath(event.target.value)} />
        </label>
        <div className="flex flex-wrap gap-2">
          <button className="story-outline" disabled={disabled || !path.trim()} onClick={() => void enqueue("dry-run", { input: path.trim() })}>Chạy kiểm tra</button>
          <button className="story-button" disabled={disabled || !path.trim()} onClick={() => void enqueue("import", { input: path.trim() })}>Nhập bản nháp</button>
        </div>
      </section>
      <section className="story-panel grid content-start gap-4">
        <h2 className="story-title text-xl">Nhập và đồng bộ từ nguồn</h2>
        <label className="grid gap-1">Nguồn đã bật đồng bộ
          <select className="story-input" value={source} onChange={(event) => setSource(event.target.value)}>
            <option value="">Chọn nguồn</option>
            {data.registry.filter((item) => item.adapter !== "local" && item.enabled && item.syncEnabled).map((item) =>
              <option key={item.key} value={item.key}>{item.name}</option>)}
          </select>
        </label>
        <div className="flex flex-wrap gap-2">
          <button className="story-outline" disabled={disabled || !source} onClick={() => void enqueue("dry-run", { source })}>Kiểm tra nguồn</button>
          <button className="story-button" disabled={disabled || !source} onClick={() => void enqueue("sync", { source })}>Đồng bộ chương</button>
        </div>
      </section>
    </div>}
    {data && tab === "sources" && <div className="grid gap-4 lg:grid-cols-2">
      <section className="story-panel grid content-start gap-4">
        <h2 className="story-title text-xl">Nguồn và hồ sơ quyền</h2>
        {data.registry.length ? <ul className="divide-y divide-line">{data.registry.map((item) => <li key={item.key} className="flex flex-wrap items-center justify-between gap-2 py-2">
          <span>{item.name} <small className="text-muted">({item.key})</small></span>
          {item.adapter !== "local" && item.enabled && <button className="story-outline" disabled={disabled}
            onClick={() => change("schedule", { key: item.key, enabled: !item.syncEnabled }, "Đã cập nhật quyền đồng bộ của nguồn.")}>
            {item.syncEnabled ? "Tắt đồng bộ" : "Bật đồng bộ"}
          </button>}
        </li>)}</ul> : <p className="text-sm text-muted">Chưa đăng ký nguồn truyện.</p>}
        <ul className="divide-y divide-line">{data.grants.map((grant) => <li key={grant.key} className="flex flex-wrap items-center justify-between gap-2 py-2">
          <div><p>{grant.workId} · {grant.licenseName}</p>
            <p className="text-sm text-muted">{grant.key} · {grant.expired ? "Đã hết hạn" : rightsStatus[grant.status]}</p></div>
          {grant.status !== "revoked" && <button className="story-outline" disabled={disabled}
            onClick={() => change("revoke", { key: grant.key }, "Đã thu hồi quyền.", "Gỡ khỏi thư viện các truyện thuộc hồ sơ quyền này?")}>Thu hồi</button>}
        </li>)}</ul>
      </section>
      <form onSubmit={registry} className="story-panel grid content-start gap-3">
        <h2 className="story-title text-xl">Đăng ký nguồn và quyền</h2>
        <label className="grid gap-1">Hồ sơ JSON gồm source và rights
          <textarea className="story-input font-mono" rows={10} name="registry" required placeholder={'{\n  "source": { ... },\n  "rights": { ... }\n}'} />
        </label>
        <label className="flex items-start gap-2"><input type="checkbox" name="verify" /> Tôi đã đối chiếu bằng chứng và quyền đăng lại.</label>
        <button type="submit" className="story-button justify-self-start" disabled={disabled}>Lưu hồ sơ</button>
      </form>
    </div>}
    {data && tab === "jobs" && <section className="story-panel grid gap-3">
      <h2 className="story-title text-xl">Tiến trình tác vụ</h2>
      {data.jobs.length ? data.jobs.map((job) => <div key={job.id} className="grid gap-2 rounded-lg border border-line p-3">
        <div className="flex flex-wrap justify-between gap-2">
          <strong className="break-all">{job.input ?? job.source} · {statuses[job.status]}</strong>
          <small>{job.mode === "dry-run" ? "Kiểm tra" : job.mode === "sync" ? "Đồng bộ" : "Nhập"} · Lượt {job.attempt}</small>
        </div>
        <p className="text-sm">{job.report.discovered} bộ · {job.report.chapterCount} chương · {job.report.pageCount} trang · {job.report.bytes.toLocaleString("vi-VN")} byte</p>
        <p className="text-sm text-muted">{job.report.chaptersCreated} chương mới · {job.report.chaptersUpdated} cập nhật · {job.report.chaptersSkipped} giữ nguyên · {job.report.failed} lỗi · {job.report.rejected} bị chặn</p>
        {job.cursor && active(job) && <p className="break-all text-sm text-muted" role="status">Đang xử lý {job.cursor}</p>}
        {job.report.errors.length > 0 && <details><summary>Chi tiết lỗi</summary><ul className="mt-2 list-inside list-disc text-sm">
          {job.report.errors.map((item, index) => <li key={index} className="break-all">{item.unit} · {item.code} · {item.message}</li>)}</ul></details>}
        <div className="flex flex-wrap gap-2">
          {active(job) && <button className="story-outline" disabled={disabled || job.cancelRequested}
            onClick={() => change("cancel", { id: job.id }, "Đã yêu cầu dừng tác vụ.")}>Dừng</button>}
          {["partial", "failed", "cancelled"].includes(job.status) && job.attempt < 3 &&
            <button className="story-outline" disabled={disabled} onClick={() => change("retry", { id: job.id }, "Đã đưa lại vào hàng đợi.")}>Thử lại</button>}
          {job.mode === "dry-run" && job.status === "succeeded" && <button className="story-button" disabled={disabled}
            onClick={() => void enqueue(job.source ? "sync" : "import", job.source ? { source: job.source } : { input: job.input })}>
            {job.source ? "Đồng bộ nguồn này" : "Nhập gói này"}
          </button>}
        </div>
      </div>) : <p className="text-sm text-muted">Chưa có tác vụ nhập.</p>}
    </section>}
    {data && tab === "comics" && <section className="story-panel grid gap-3">
      <h2 className="story-title text-xl">Truyện tranh đã nhập</h2>
      {data.imported.length ? <ul className="divide-y divide-line">{data.imported.map((story) => <li key={story.id}
        className="grid gap-2 py-3 md:grid-cols-[1fr_auto]">
        <div><strong>{story.title}</strong><p className="text-sm text-muted">{publicationLabels[story.publicationStatus]} · {story.rightsRef}</p></div>
        <div className="flex flex-wrap gap-2">
          <Link className="story-outline" href={"/admin/nhap-truyen/" + story.id}>Xem trước</Link>
          <Link className="story-outline" href={"/admin/truyen/" + story.id}>Sửa thông tin</Link>
          <button className="story-button" disabled={disabled} onClick={() => change("publish", { id: story.id }, "Đã xuất bản nội dung ảnh.",
            "Kiểm tra quyền và xuất bản các chương ảnh đã nhập?")}>{story.publicationStatus === "published" ? "Xuất bản cập nhật" : "Xuất bản"}</button>
          {story.publicationStatus === "published" && <button className="story-outline" disabled={disabled}
            onClick={() => change("archive", { id: story.id }, "Đã gỡ truyện khỏi thư viện.", "Ẩn truyện và các trang ảnh khỏi thư viện?")}>Gỡ</button>}
        </div>
      </li>)}</ul> : <p className="text-sm text-muted">Chưa có truyện tranh nhập vào thư viện.</p>}
    </section>}
  </div>;
}
