import Link from "next/link";
import { publicGenres } from "@/server/stories/home.mts";

export const metadata = { title: "Thể loại", alternates: { canonical: "/the-loai" } };
export const dynamic = "force-dynamic";
export default async function Page() {
  const genres = await publicGenres();
  return <section className="space-y-6">
    <h1 className="story-title text-3xl">Thể loại</h1>
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {genres.map((genre) => <Link key={genre.id} className="story-panel block hover:border-accent" href={`/truyen?genre=${genre.slug}`}>
        <h2 className="story-title text-xl">{genre.name}</h2>{genre.description && <p className="mt-2 text-muted">{genre.description}</p>}
        <p className="mt-2 text-sm text-muted">{genre.count} truyện</p>
      </Link>)}
    </div>
    {!genres.length && <p className="story-panel">Chưa có thể loại.</p>}
  </section>;
}
