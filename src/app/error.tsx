"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section>
      <h1 className="text-3xl font-bold">Không tải được trang</h1>
      <p className="mt-3 text-muted">Vui lòng thử tải lại nội dung.</p>
      <button
        type="button"
        onClick={reset}
        className="mt-5 min-h-11 rounded-lg bg-accent px-4 py-2 font-semibold text-on-accent hover:underline"
      >
        Thử lại
      </button>
    </section>
  );
}
