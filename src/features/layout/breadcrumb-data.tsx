export function BreadcrumbData({ items }: { items: { label: string; href: string }[] }) {
  const origin = new URL(process.env.APP_URL ?? "http://localhost:3001").origin;
  const json = JSON.stringify({
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: items.map(({ label, href }, index) => ({
      "@type": "ListItem", position: index + 1, name: label, item: new URL(href, origin).href,
    })),
  }).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
