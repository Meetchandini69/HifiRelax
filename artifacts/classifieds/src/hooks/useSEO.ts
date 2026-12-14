import { pageGraph, type Locality, type Question } from "../../../../lib/publicSeo";
import { useEffect } from "react";
import { useLocation } from "wouter";
import { useSettings } from "@/contexts/SettingsContext";

function setMeta(name: string, content: string) {
  if (!content) return;
  let el = document.querySelector(`meta[name="${name}"]`) as HTMLMetaElement;
  if (!el) { el = document.createElement("meta"); el.name = name; document.head.appendChild(el); }
  el.content = content;
}

function setOgMeta(property: string, content: string) {
  if (!content) return;
  let el = document.querySelector(`meta[property="${property}"]`) as HTMLMetaElement;
  if (!el) { el = document.createElement("meta"); el.setAttribute("property", property); document.head.appendChild(el); }
  el.content = content;
}

function setCanonical(url: string) {
  let el = document.querySelector('link[rel="canonical"]') as HTMLLinkElement;
  if (!el) { el = document.createElement("link"); el.rel = "canonical"; document.head.appendChild(el); }
  el.href = url;
}

function setJsonLd(schema: string) {
  const existing = document.querySelector('script[data-seo-schema]');
  if (existing) existing.remove();
  if (!schema?.trim()) return;
  try {
    JSON.parse(schema);
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.setAttribute("data-seo-schema", "1");
    script.textContent = schema;
    document.head.appendChild(script);
  } catch (_) {}
}

function setRobots(value: string) {
  let el = document.querySelector('meta[name="robots"]') as HTMLMetaElement;
  if (!value) {
    if (el) el.remove();
    return;
  }
  if (!el) { el = document.createElement("meta"); el.name = "robots"; document.head.appendChild(el); }
  el.content = value;
}

interface SEOOptions {
  locality?: Locality;
  questions?: Question[];
  ready?: boolean;
  privatePage?: boolean;
  image?: string;
  title: string;
  description?: string;
  canonical?: string;      // full URL (backward compat)
  canonicalPath?: string;  // path only — base taken from settings.site_url or window.location.origin
  seoKey?: string;         // e.g. "home", "escorts", "state_tamilnadu", "city_coimbatore"
  appendSiteName?: boolean;
}

export function useSEO({ locality, questions, ready = true, privatePage = false, image, title, description, canonical, canonicalPath, seoKey, appendSiteName = true }: SEOOptions) {
  const { settings } = useSettings();
  const [currentPath] = useLocation();
  const siteName = settings.site_name || "EliteEscorts";
  const ogImage = settings.og_image_url || "";

  const canonicalBase = (settings.site_url || window.location.origin).replace(/\/$/, "");

  // Priority: explicit canonicalPath prop → explicit canonical URL → current wouter path (always correct)
  const resolvedCanonical = canonicalPath != null
    ? `${canonicalBase}${canonicalPath}`
    : canonical != null
    ? canonical
    : `${canonicalBase}${currentPath}`;

  useEffect(() => {
    const overrideTitle     = seoKey ? settings[`seo_${seoKey}_title`]     : "";
    const overrideDesc      = seoKey ? settings[`seo_${seoKey}_desc`]      : "";
    const overrideSchema    = seoKey ? settings[`seo_${seoKey}_schema`]    : "";
    const overrideCanonical = seoKey ? settings[`seo_${seoKey}_canonical`] : "";
    const overrideRobots    = seoKey ? settings[`seo_${seoKey}_robots`]    : "";
    const overrideOgImage   = seoKey ? settings[`seo_${seoKey}_og_image`]  : "";

    const finalTitle     = overrideTitle || title;
    const finalDesc      = overrideDesc  || description || "";
    let finalCanonical = resolvedCanonical;
    try { finalCanonical = new URL(overrideCanonical || resolvedCanonical, canonicalBase).href; } catch {}
    const finalOgImage   = overrideOgImage || image || ogImage || canonicalBase + "/opengraph.jpg";

    const documentTitle = finalTitle ? (appendSiteName ? `${finalTitle} | ${siteName}` : finalTitle) : siteName;
    document.title = documentTitle;
    if (finalDesc) setMeta("description", finalDesc);

    setOgMeta("og:title", documentTitle);
    setOgMeta("og:description", finalDesc);
    setOgMeta("og:type", currentPath.startsWith("/blog/") ? "article" : "website");
    setOgMeta("og:site_name", siteName);
    if (finalOgImage) setOgMeta("og:image", finalOgImage);
    setOgMeta("og:url",    finalCanonical);

    setMeta("twitter:card",        "summary_large_image");
    setMeta("twitter:title", documentTitle);
    setMeta("twitter:description", finalDesc);
    if (finalOgImage) setMeta("twitter:image", finalOgImage);

    setCanonical(finalCanonical);
    setRobots(ready && !privatePage ? overrideRobots : "noindex, nofollow");
    setJsonLd(ready && !privatePage ? overrideSchema || JSON.stringify(pageGraph(currentPath, finalCanonical, finalTitle, finalDesc, locality, questions)) : "");

    return () => { document.title = siteName; setRobots(""); setJsonLd(""); };
  }, [title, description, resolvedCanonical, currentPath, seoKey, settings, appendSiteName, locality, questions, ready, privatePage, image]);
}
