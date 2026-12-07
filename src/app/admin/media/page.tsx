import { MediaManager } from "@/features/media/media-panel";
import { requireStaffPage } from "@/server/stories/admin-page";

export default async function Page() {
  await requireStaffPage();
  return <MediaManager allowAudio />;
}
