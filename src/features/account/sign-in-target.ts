const base = "https://hien-truyen.invalid";

export function signInTarget(raw: unknown) {
  if (typeof raw !== "string" || raw.length > 500 || !raw.startsWith("/") || raw.startsWith("//") || /[\\\p{Cc}]/u.test(raw)) {
    return "/tai-khoan";
  }
  const target = new URL(raw, base);
  if (target.origin !== base || !/^\/(?:truyen(?:\/[a-z0-9-]+(?:\/chuong\/\d+(?:\.\d{1,3})?)?)?|tu-sach)$/.test(target.pathname)) {
    return "/tai-khoan";
  }
  return target.pathname + target.search + target.hash;
}
