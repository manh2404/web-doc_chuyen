import { notFound } from "next/navigation";
import { cache } from "react";
import { Reader } from "@/features/stories/reader";
import { getChapter } from "@/server/stories/catalog.mts";
import { chapterPathNumber } from "@/server/stories/schema.mts";
import { chapterLabel } from "@/features/stories/chapter-label";
import { BreadcrumbData } from "@/features/layout/breadcrumb-data";

export const dynamic = "force-dynamic";
const load = cache(async (slug: string, number: string) => {
  const parsed = chapterPathNumber.safeParse(number);
  return parsed.success ? getChapter(slug, parsed.data) : null;
});

export async function generateMetadata({ params }: PageProps<"/truyen/[slug]/chuong/[chapterNumber]">) {
  const { slug, chapterNumber } = await params;
  const page = await load(slug, chapterNumber);
  return page ? { title: `${chapterLabel(page.chapter)}. ${page.chapter.title}`,
    description: `Đọc ${chapterLabel(page.chapter).toLowerCase()} "${page.chapter.title}" của truyện ${page.story.title}.`,
    alternates: { canonical: `/truyen/${slug}/chuong/${page.chapter.chapterNumber}` } } :
    { title: "Không tìm thấy chương", robots: { index: false } };
}

export default async function Page({ params, searchParams }: PageProps<"/truyen/[slug]/chuong/[chapterNumber]">) {
  const { slug, chapterNumber } = await params;
  const page = await load(slug, chapterNumber);
  if (!page) notFound();
  const resume = (await searchParams).tiep === "1";
  return <>
    <BreadcrumbData items={[{ label: "Trang chủ", href: "/" }, { label: page.story.title, href: "/truyen/" + slug },
      { label: chapterLabel(page.chapter), href: "/truyen/" + slug + "/chuong/" + page.chapter.chapterNumber }]} />
    <Reader key={page.chapter.id} data={page} resume={resume} />
  </>;
}
