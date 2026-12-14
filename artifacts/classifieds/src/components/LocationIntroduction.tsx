import type { ComponentProps } from "react";
import PageContentSection from "./PageContentSection";

interface LocationData {
  state: string;
  city?: string;
  area?: string;
  listing_count?: number;
  verified_count?: number;
  popular_services?: string[];
  areas?: { listing_count: string | number }[];
  cities?: { listing_count: string | number }[];
}

type Props = ComponentProps<typeof PageContentSection> & { place: LocationData };

function fillText(html: string, values: Record<string, string>) {
  if (!html.includes("{{")) return html;
  const doc = new DOMParser().parseFromString(html, "text/html");
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    node.textContent = node.textContent?.replace(/\{\{(\w+)\}\}/g, (token, key) => values[key] ?? token) || "";
  }
  return doc.body.innerHTML;
}

export default function LocationIntroduction({ place, content_sections, ...props }: Props) {
  const regions = place.areas ?? place.cities ?? [];
  const count = Number(place.listing_count ?? regions.reduce((sum, row) => sum + Number(row.listing_count), 0));
  const profiles = count === 1 ? "profile" : "profiles";
  const services = place.popular_services ?? [];
  const verified = Number(place.verified_count ?? 0);
  const values: Record<string, string> = {
    area: place.area || "", city: place.city || "", state: place.state,
    profileCount: String(count), verifiedCount: String(verified),
    services: new Intl.ListFormat("en-IN").format(services),
    minPrice: place.area ? "3,000" : "", maxPrice: place.area ? "5,000" : "",
  };
  for (let i = 0; i < 5; i++) values[`service${i + 1}`] = services[i] ?? "";
  if (content_sections?.some(section => section.placement === "top" && section.content_html?.trim())) {
    return <PageContentSection {...props} content_sections={content_sections.map(section =>
      section.placement === "top" ? { ...section, content_html: fillText(section.content_html || "", values) } : section
    )} />;
  }
  return <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
    <div className="space-y-3 rounded-xl border border-gray-200 bg-white p-5 text-sm leading-relaxed text-gray-700">
      {place.area ? <>
        <p>{count ? <>Browse {count} {place.area} call girl {profiles} on VNQ. {verified > 0 && <>{verified} verified {verified === 1 ? "profile includes" : "profiles include"} photos. </>}
          {services.length > 0 && <>Frequently listed services include {new Intl.ListFormat("en-IN").formatToParts(services).map((part, i) =>
            part.type === "element" ? <strong key={i}>{part.value}</strong> : part.value)}. </>}
          The local price guide is ₹3,000–₹5,000 per hour.</> : <>There are currently no listings in {place.area}, {place.city}.</>}</p>
        {count > 0 && <p>Explore listings in {place.area}, {place.city} to view photos and compare profile details.</p>}
      </> : place.city ? <p>VNQ lists {count} {profiles} in {place.city}, {place.state}. Browse by neighbourhood to see local listings and compare profiles.</p>
      : <p>Explore the VNQ directory for {place.state}. Choose a city to browse its local areas and photos. The state directory currently lists {count} {profiles}.</p>}
    </div>
  </div>;
}
