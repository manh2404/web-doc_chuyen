import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Đọc truyện tiếng Việt",
  description: "Bản thử nghiệm của website đọc truyện và nghe audio.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi">
      <body className="flex min-h-screen flex-col bg-background font-sans text-foreground antialiased">
        <header className="border-b border-line">
          <nav
            aria-label="Điều hướng chính"
            className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-6 py-5 sm:px-8"
          >
            <Link href="/" className="text-lg font-bold tracking-tight">
              Đọc truyện
            </Link>
            <Link
              href="/#may-chu"
              className="text-sm font-medium text-muted hover:text-foreground hover:underline"
            >
              Kiểm tra máy chủ
            </Link>
          </nav>
        </header>
        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-6 py-12 sm:px-8 sm:py-20">
          {children}
        </main>
      </body>
    </html>
  );
}
