import { redirect } from "next/navigation";
import { requireStaffPage } from "@/server/stories/admin-page";

export default async function AdminPage() {
  await requireStaffPage();
  redirect("/admin/truyen");
}
