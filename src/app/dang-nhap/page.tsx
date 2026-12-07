import { AuthForm } from "@/features/account/auth-form";
import { signInTarget } from "@/features/account/sign-in-target";

export const metadata = { title: "Đăng nhập", robots: { index: false } };

export default async function Page({ searchParams }: PageProps<"/dang-nhap">) {
  return <AuthForm mode="signin" returnTo={signInTarget((await searchParams).tiep)} />;
}
