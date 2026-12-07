import { Library } from "@/features/stories/library";
export const metadata = { title: "Tủ sách", robots: { index: false } };
export default async function Page({ searchParams }: PageProps<"/tu-sach">) {
  const historyOnly = (await searchParams).xem === "lich-su";
  return <Library historyOnly={historyOnly} />;
}
