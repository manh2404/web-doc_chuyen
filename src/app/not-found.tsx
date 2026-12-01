import Link from "next/link";

export default function NotFound() {
  return (
    <section>
      <h1 className="text-3xl font-bold">Không tìm thấy trang</h1>
      <p className="mt-3 text-muted">Trang này có thể đã đổi địa chỉ.</p>
      <Link href="/" className="mt-5 inline-block font-semibold text-accent underline">
        Về trang chủ
      </Link>
    </section>
  );
}
