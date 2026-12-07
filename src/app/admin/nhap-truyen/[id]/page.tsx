import Link from "next/link";
import { notFound } from "next/navigation";
import { ObjectId } from "mongodb";
import { ComicPages } from "@/features/stories/comic-pages";
import { getMongoDb } from "@/server/db/mongodb.mts";
import { chapters, requireStoryRights, stories } from "@/server/comics/repository.mts";
import { requireStaffPage } from "@/server/stories/admin-page";
import { chapterPathNumber, objectId } from "@/server/stories/schema.mts";

export default async function Page({ params, searchParams }: PageProps<"/admin/nhap-truyen/[id]">) {
  await requireStaffPage(true);
  const parsed = objectId.safeParse((await params).id);
  if (!parsed.success) notFound();
  const db = await getMongoDb();
  const id = new ObjectId(parsed.data);
  const story = await stories(db).findOne({ _id: id, type: "comic" });
  if (!story) notFound();
  const approved = await requireStoryRights(db, story).then(() => true, () => false);
  const query = chapterPathNumber.safeParse((await searchParams).chuong);
  const chapter = await chapters(db).findOne({ storyId: id, ...(query.success && { chapterNumber: query.data }) },
    { sort: { chapterNumber: 1 } });
  const book = chapter?.pendingComic ?? chapter?.comic;
  const media = "/api/v1/comic-media/" + id.toHexString() + "/";
  return <section className="story-panel grid gap-4">
    <Link className="story-link" href="/admin/nhap-truyen">Về quản trị nhập truyện</Link>
    <h2 className="story-title text-xl">{story.title}</h2>
    <p className="text-sm text-muted">Hồ sơ quyền {story.rightsRef}</p>
    {approved ? <>
      {story.comicCover && <ComicPages pages={[{ order: 1, url: media + "cover?preview=1",
        width: story.comicCover.width, height: story.comicCover.height }]} />}
      <form className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1">Số chương
          <input className="story-input" name="chuong" inputMode="decimal" defaultValue={chapter?.chapterNumber} />
        </label>
        <button className="story-outline">Xem chương</button>
      </form>
      {chapter && book ? <>
        <h3 className="font-semibold">{book.title} · {book.pages.length} trang</h3>
        <ComicPages pages={book.pages.map((page, index) => ({ order: index + 1, width: page.width, height: page.height,
          url: media + chapter.chapterNumber + "-" + (index + 1) + "?preview=1" }))} />
      </> : <p>Chưa có chương ảnh phù hợp.</p>}
    </> : <p role="status">Hồ sơ quyền đang hết hiệu lực hoặc chưa được xác minh.</p>}
  </section>;
}
