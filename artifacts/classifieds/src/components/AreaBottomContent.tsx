import { useMemo, type ComponentProps } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useSettings } from "@/contexts/SettingsContext";
import PageContentSection from "./PageContentSection";

type ContentProps = ComponentProps<typeof PageContentSection>;
type Section = NonNullable<ContentProps["content_sections"]>[number];
type Area = { area: string; area_slug: string; city_slug: string };

function bottomSections(content?: Pick<ContentProps, "content_sections" | "content_html"> | null): Section[] {
  const sections = content?.content_sections?.filter(section => section.content_html?.trim()) || [];
  if (sections.length) return sections.filter(section => (section.placement || "bottom") === "bottom");
  return content?.content_html?.trim() ? [{ content_html: content.content_html }] : [];
}

export function localizeSection(section: Section, place: Area, siteUrl: string): Section {
  const rename = (text: string) => text.replace(/\bGandhipuram\b/gi, () => place.area);
  const template = document.createElement("template");
  template.innerHTML = section.content_html || "";
  const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) walker.currentNode.textContent = rename(walker.currentNode.textContent || "");
  const hosts = new Set([window.location.hostname.replace(/^www\./, "")]);
  try { hosts.add(new URL(siteUrl).hostname.replace(/^www\./, "")); } catch {}
  for (const link of template.content.querySelectorAll("a[href]")) {
    const href = link.getAttribute("href")!;
    if (href.startsWith("#") || href.startsWith("?")) continue;
    try {
      const url = new URL(href, new URL("/escorts/gandhipuram", window.location.origin));
      if (hosts.has(url.hostname.replace(/^www\./, "")) && /^\/escorts\/gandhipuram\/?$/i.test(url.pathname)) {
        link.setAttribute("href", `/escorts/${encodeURIComponent(place.area_slug)}${url.search}${url.hash}`);
      }
    } catch { /* Keep links that cannot be resolved as local directory URLs. */ }
  }
  return { ...section, heading: section.heading && rename(section.heading), content_html: template.innerHTML };
}

export default function AreaBottomContent({ place, ...props }: ContentProps & { place: Area }) {
  const { settings } = useSettings();
  const inherit = place.city_slug === "coimbatore" && place.area_slug !== "gandhipuram" && !bottomSections(props).length;
  const { data } = useQuery({
    queryKey: ["page-content", "area_gandhipuram"],
    queryFn: () => api.getPageContent("area_gandhipuram"),
    enabled: inherit,
  });
  const sections = useMemo(() => inherit && data
    ? bottomSections(data).map(section => localizeSection(section, place, settings.site_url))
    : props.content_sections, [inherit, data, place, settings.site_url, props.content_sections]);
  return <PageContentSection {...props} content_sections={sections} />;
}
