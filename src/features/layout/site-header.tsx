"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { storyRequest } from "@/features/stories/client-api";
import { Icon } from "./icons";
import { SearchBox } from "./search-box";
import { ThemeToggle } from "./theme";

type GenreLink = { id: string; slug: string; name: string };
type Profile = { displayName: string; role: "admin" | "editor" | "member" };

const navigation = [
  ["/", "Trang chủ"], ["/xep-hang", "Xếp hạng"], ["/truyen", "Tìm truyện"],
  ["/tu-sach", "Tủ sách"], ["/tu-sach?xem=lich-su", "Lịch sử"],
] as const;

function GenreMenu({ genres }: { genres: GenreLink[] }) {
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function outside(event: PointerEvent) {
      if (!menu.current?.contains(event.target as Node)) menu.current?.removeAttribute("open");
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape" || !menu.current?.open) return;
      menu.current.open = false;
      menu.current.querySelector("summary")?.focus();
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  return <details className="site-genres" ref={menu}>
    <summary>Thể loại <Icon name="down" width={15} height={15} /></summary>
    <div className="site-genre-popover">
      <Link className="site-genre-all" href="/the-loai" onClick={() => menu.current?.removeAttribute("open")}>Tất cả thể loại</Link>
      {genres.map(({ id, slug, name }) => <Link key={id} href={`/truyen?genre=${slug}`}
        onClick={() => menu.current?.removeAttribute("open")}>{name}</Link>)}
    </div>
  </details>;
}

function AccountMenu({ signedSession }: { signedSession: boolean }) {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!signedSession) return;
    const controller = new AbortController();
    void storyRequest<Profile>("/me", { signal: controller.signal }).then(setProfile).catch(() => {});
    return () => controller.abort();
  }, [signedSession]);
  async function signOut() {
    setBusy(true);
    setError("");
    try {
      const result = await fetch("/api/auth/sign-out", { method: "POST", body: "{}",
        headers: { "Content-Type": "application/json" } });
      if (!result.ok) throw new Error();
      setProfile(null);
      router.push("/");
      router.refresh();
    } catch {
      setError("Chưa đăng xuất được. Hãy thử lại.");
    } finally { setBusy(false); }
  }
  if (!signedSession) return <div className="site-auth">
    <Link href="/dang-ky" className="site-register">Đăng ký</Link>
    <Link href="/dang-nhap" className="site-sign-in">Đăng nhập</Link>
  </div>;
  if (!profile) return <Link className="site-sign-in" href="/tai-khoan">Tài khoản</Link>;
  return <details className="site-account">
    <summary aria-label="Tài khoản"><span className="site-avatar">{Array.from(profile.displayName.trim())[0]?.toUpperCase() || "H"}</span>
      <span className="site-account-name">{profile.displayName}</span><Icon name="down" width={14} height={14} /></summary>
    <div className="site-account-popover">
      <Link href="/tai-khoan">Tài khoản</Link>
      <Link href="/tu-sach">Tủ sách</Link>
      {profile.role !== "member" && <Link href="/admin">Quản trị nội dung</Link>}
      <button type="button" disabled={busy} onClick={() => void signOut()}>{busy ? "Đang đăng xuất…" : "Đăng xuất"}</button>
      {error && <p role="alert" className="site-muted">{error}</p>}
    </div>
  </details>;
}

export function SiteHeader({ genres, signedSession }: { genres: GenreLink[]; signedSession: boolean }) {
  const pathname = usePathname();
  const drawer = useRef<HTMLDialogElement>(null);
  const link = ([href, title]: typeof navigation[number], mobile = false) => <Link key={href} href={href}
    aria-current={pathname === href ? "page" : undefined} onClick={mobile ? () => drawer.current?.close() : undefined}>{title}</Link>;
  return <header className="site-header">
    <div className="site-masthead">
      <div className="story-wrap site-masthead-inner">
        <button className="site-icon site-hamburger" type="button" aria-label="Mở điều hướng" onClick={() => drawer.current?.showModal()}>
          <Icon name="menu" />
        </button>
        <Link className="site-brand" href="/"><span className="site-brand-mark"><Icon name="book" /></span><span>Hiên Truyện</span></Link>
        <SearchBox />
        <div className="site-tools"><ThemeToggle /><AccountMenu key={String(signedSession)} signedSession={signedSession} /></div>
      </div>
    </div>
    <nav className="site-nav" aria-label="Thư viện">
      <div className="story-wrap site-nav-inner">
        {link(navigation[0])}<GenreMenu genres={genres} />{navigation.slice(1).map((item) => link(item))}
      </div>
    </nav>
    <dialog className="site-drawer" ref={drawer} aria-label="Điều hướng Hiên Truyện" onClick={(event) => {
      if (event.currentTarget === event.target) drawer.current?.close();
    }}>
      <div className="site-drawer-content">
        <div className="site-drawer-top"><strong>Hiên Truyện</strong>
          <button className="site-icon" type="button" aria-label="Đóng điều hướng" onClick={() => drawer.current?.close()}><Icon name="close" /></button>
        </div>
        <nav aria-label="Thư viện trên điện thoại">
          {navigation.map((item) => link(item, true))}
          <Link href="/the-loai" onClick={() => drawer.current?.close()}>Tất cả thể loại</Link>
          <div className="site-drawer-genres">{genres.map(({ id, slug, name }) =>
            <Link key={id} href={`/truyen?genre=${slug}`} onClick={() => drawer.current?.close()}>{name}</Link>)}</div>
          {!signedSession && <Link href="/dang-ky" onClick={() => drawer.current?.close()}>Đăng ký</Link>}
        </nav>
      </div>
    </dialog>
  </header>;
}
