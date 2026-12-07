"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { Asset } from "@/server/media/client";

const endpoint = "/api/v1/admin/media";
const labels: Record<string, string> = {
  uploaded: "Chờ xử lý", processing: "Đang xử lý", ready: "Sẵn sàng",
  failed: "Xử lý thất bại", deleting: "Đang xóa",
};
type Listing = { assets: Asset[]; page: number; hasMore: boolean };

async function request<T>(path: string, options?: RequestInit) {
  const response = await fetch(endpoint + path, { ...options, cache: "no-store" });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new Error(result?.error?.message ?? "Chưa kết nối được kho media.");
  return result.data as T;
}

export function MediaPicker({ name, label, initial, kind = "image" }: {
  name: string; label: string; initial?: string | null; kind?: Asset["kind"];
}) {
  const [result, setResult] = useState<Asset[]>();
  const [error, setError] = useState("");
  async function show() {
    setError("");
    try {
      const listing = await request<Listing>("?kind=" + kind);
      setResult(listing.assets.filter((asset) => asset.status === "ready"));
    } catch (error) { setError(error instanceof Error ? error.message : "Kho media chưa sẵn sàng."); }
  }
  return <div className="grid gap-2">
    <label className="grid gap-1 text-sm">{label}
      <input className="story-input" pattern="[a-f0-9]{24}" maxLength={24} name={name} defaultValue={initial ?? ""} placeholder="Asset ID tùy chọn" />
    </label>
    <button type="button" className="story-outline justify-self-start text-sm" onClick={() => void show()}>Xem tệp sẵn sàng</button>
    {error && <p className="text-sm text-red-800" role="alert">{error}</p>}
    {result && (result.length ? <ul className="grid gap-1 text-sm">{result.map((asset) =>
      <li key={asset.id}><button type="button" className="underline text-accent text-left" onClick={(event) => {
        const field = event.currentTarget.closest("form")?.elements.namedItem(name);
        if (field instanceof HTMLInputElement) field.value = asset.id;
        setResult(undefined);
      }}>{asset.originalName}</button></li>)}</ul> : <p className="text-sm text-muted">Chưa có tệp sẵn sàng. Tải lên trong Kho media.</p>)}
  </div>;
}

export function MediaManager({ allowAudio = false }: { allowAudio?: boolean }) {
  const [kind, setKind] = useState<Asset["kind"]>("image");
  const [page, setPage] = useState(1);
  const [list, setList] = useState<Listing>();
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string>();
  const [job, setJob] = useState<{ id: string; state: string; errorCode?: string; attempts: number }>();

  const refresh = useCallback(async () => {
    try {
      setList(await request<Listing>("?kind=" + kind + "&page=" + page));
      return true;
    } catch (error) {
      setError(error instanceof Error ? error.message : "Kho media chưa sẵn sàng.");
      return false;
    }
  }, [kind, page]);

  useEffect(() => {
    const controller = new AbortController();
    void request<Listing>("?kind=" + kind + "&page=" + page, { signal: controller.signal })
      .then(setList).catch((error: Error) => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  }, [kind, page]);
  useEffect(() => {
    const running = Boolean(list?.assets.some(({ status }) => ["uploaded", "processing", "deleting"].includes(status)));
    if (!running && !job) return;
    if (!running && job && ["succeeded", "failed"].includes(job.state)) return;
    const timer = setInterval(() => {
      void refresh();
      if (job && !["succeeded", "failed"].includes(job.state)) {
        void request<{ status: string; attempts: number; errorCode?: string }>("/jobs/" + job.id)
          .then((data) => setJob({ id: job.id, state: data.status, attempts: data.attempts, errorCode: data.errorCode }))
          .catch(() => {});
      }
    }, 2500);
    return () => clearInterval(timer);
  }, [job, list, refresh]);

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const payload = new FormData(form);
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const data = await request<{ jobId: string }>("?kind=" + kind, { method: "POST", body: payload });
      form.reset();
      setNotice("Đã nhận tệp. Worker sẽ tạo bản phát hành.");
      setJob({ id: data.jobId, state: "queued", attempts: 0 });
      if (page !== 1) setPage(1);
      else await refresh();
    } catch (error) { setError(error instanceof Error ? error.message : "Không tải lên được."); }
    finally { setBusy(false); }
  }

  async function action(asset: Asset, remove: boolean) {
    if (remove && !window.confirm("Xếp lịch xóa tệp " + asset.originalName + "?")) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await request<{ jobId: string }>("/assets/" + asset.id + (remove ? "" : "/retry"),
        { method: remove ? "DELETE" : "POST" });
      setJob({ id: result.jobId, state: "queued", attempts: 0 });
      setNotice(remove ? "Đã xếp lịch xóa tệp." : "Đã xếp lịch xử lý lại.");
      await refresh();
    } catch (error) { setError(error instanceof Error ? error.message : "Thao tác media chưa hoàn tất."); }
    finally { setBusy(false); }
  }

  return <section className="space-y-4">
    <h2 className="text-3xl font-semibold">Kho media</h2>
    {allowAudio && <label className="grid max-w-xs gap-1 text-sm">Loại media
      <select value={kind} onChange={(event) => { setKind(event.target.value as Asset["kind"]); setPage(1); setList(undefined); setPreview(undefined); setError(""); }} className="story-input">
        <option value="image">Ảnh</option><option value="audio">Audio</option>
      </select>
    </label>}
    <form onSubmit={upload} className="story-panel flex flex-wrap items-end gap-3">
      <label className="grid min-w-0 flex-1 gap-2 text-sm">Tệp tải lên
        <input key={kind} name="file" type="file" required className="story-input" accept={kind === "image" ? "image/jpeg,image/png,image/webp" : ".mp3,.wav,.m4a"} />
        <span className="text-muted">{kind === "image" ? "JPEG, PNG, WebP · tối đa 10 MiB" : "MP3, WAV, M4A · tối đa 100 MiB"}</span>
      </label>
      <button className="story-button" type="submit" disabled={busy}>{busy ? "Đang gửi…" : "Tải lên"}</button>
    </form>
    {error && <p className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-900" role="alert">{error}</p>}
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {job && <p className="text-sm text-muted">{job.state === "succeeded" ? "Tác vụ hoàn tất." : job.state === "failed"
      ? "Tác vụ thất bại sau " + job.attempts + " lượt. " + (job.errorCode ?? "") : "Tác vụ đang xử lý · lượt " + job.attempts}</p>}
    {!error && !list && <p role="status">Đang tải kho media…</p>}
    {list?.assets.length === 0 && <p className="story-panel">Kho đang trống.</p>}
    {!!list?.assets.length && <ul className="grid gap-3 md:grid-cols-2">
      {list.assets.map((asset) => <li className="story-panel min-w-0 space-y-3" key={asset.id}>
        <div><p className="break-all font-semibold">{asset.originalName}</p>
          <p className="text-sm text-muted">{labels[asset.status] ?? asset.status} · {asset.visibility === "public" ? "Công khai" : "Riêng tư"}
            {asset.durationSeconds !== undefined && " · " + Math.round(asset.durationSeconds) + " giây"}</p></div>
        {asset.status === "ready" && <input className="story-input text-sm" aria-label={"Asset ID của " + asset.originalName} readOnly value={asset.id} onFocus={(event) => event.currentTarget.select()} />}
        {preview === asset.id && asset.status === "ready" && (asset.kind === "image" ?
          // Authenticated previews bypass the public optimizer and its cache.
          // eslint-disable-next-line @next/next/no-img-element
          <img className="max-h-60 rounded" src={endpoint + "/preview/" + asset.id + "/w320"} alt={asset.originalName} /> :
          <audio controls className="w-full" src={endpoint + "/preview/" + asset.id + "/audio"} />)}
        <div className="flex flex-wrap gap-3">
          {asset.status === "ready" && <button type="button" className="story-outline" onClick={() => setPreview(preview === asset.id ? undefined : asset.id)}>
            {preview === asset.id ? "Đóng xem trước" : "Xem trước"}
          </button>}
          {["failed", "deleting"].includes(asset.status) && <button type="button" className="story-outline" disabled={busy} onClick={() => void action(asset, false)}>Thử lại</button>}
          {["ready", "failed"].includes(asset.status) && <button type="button" className="story-outline" disabled={busy} onClick={() => void action(asset, true)}>Xóa tệp</button>}
        </div>
      </li>)}
    </ul>}
    <nav aria-label="Phân trang media" className="flex gap-3">
      {page > 1 && <button className="story-outline" onClick={() => setPage(page - 1)}>Trang trước</button>}
      {list?.hasMore && <button className="story-outline" onClick={() => setPage(page + 1)}>Trang sau</button>}
    </nav>
  </section>;
}
