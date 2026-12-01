export default function Home() {
  return (
    <div className="grid items-center gap-10 md:grid-cols-[minmax(0,1fr)_19rem] md:gap-14">
      <div>
        <h1 className="font-serif text-4xl font-bold tracking-tight sm:text-6xl">
          Đọc truyện tiếng Việt
        </h1>
        <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted">
          Bản thử nghiệm cho website đọc truyện. Danh sách truyện, trang đọc và audio theo chương sẽ được bổ sung theo lộ trình.
        </p>
      </div>

      <section
        id="may-chu"
        aria-labelledby="may-chu-heading"
        className="rounded-2xl border border-line bg-surface p-6"
      >
        <h2 id="may-chu-heading" className="text-lg font-semibold">
          Kiểm tra máy chủ
        </h2>
        <p className="mt-2 text-muted">
          Mở phản hồi API để kiểm tra ứng dụng đang chạy.
        </p>
        <a
          href="/api/v1/health"
          className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-accent px-4 py-2 font-semibold text-on-accent hover:underline"
        >
          Xem phản hồi API
        </a>
      </section>
    </div>
  );
}
