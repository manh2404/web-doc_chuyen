import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { SiteHeader } from "@/features/layout/site-header";
import { publicGenres } from "@/server/stories/home.mts";
import "./globals.css";
import "./site.css";

const themeScript = 'try{const a=localStorage.getItem("hien-truyen-theme");document.documentElement.dataset.siteTheme=(a==="light"||a==="dark")?a:(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light")}catch{}';

export const metadata: Metadata = {
  title: { default: "Hiên Truyện · Thư viện truyện tiếng Việt", template: "%s · Hiên Truyện" },
  description: "Khám phá truyện tiếng Việt, chương mới và tủ sách để đọc tiếp đúng chỗ.",
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3001"),
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [cookieJar, genres] = await Promise.all([cookies(), publicGenres().catch(() => [])]);
  const signedSession = cookieJar.has("story.session_token") || cookieJar.has("__Secure-story.session_token");
  return <html lang="vi" suppressHydrationWarning>
    <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
    <body className="site-body">
      <a className="site-skip" href="#main">Đến nội dung chính</a>
      <SiteHeader genres={genres} signedSession={signedSession} />
      <main id="main" tabIndex={-1} className="story-wrap site-main">{children}</main>
      <footer className="site-footer">
        <div className="story-wrap site-footer-inner">
          <div><Link href="/" className="site-footer-brand">Hiên Truyện</Link><p>Thư viện truyện tiếng Việt.</p></div>
          <nav aria-label="Liên kết chân trang">
            <Link href="/truyen">Thư viện</Link><Link href="/the-loai">Thể loại</Link><Link href="/tu-sach">Tủ sách</Link>
          </nav>
        </div>
      </footer>
    </body>
  </html>;
}
