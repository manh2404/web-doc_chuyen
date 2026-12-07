import { AuthForm } from "@/features/account/auth-form";

export default async function Page({ searchParams }: PageProps<"/dat-lai-mat-khau">) {
  const { token } = await searchParams;
  return <AuthForm mode="reset" token={typeof token === "string" ? token : undefined} />;
}
