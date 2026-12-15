export interface Locality {
  name?: string;
  state?: string;
  state_slug?: string;
  city?: string;
  city_slug?: string;
  area?: string;
  area_slug?: string;
}

export interface Question { q: string; a: string }

export function localityQuestions(place?: string, configured?: Question[]) {
  const questions = Array.isArray(configured) ? configured.filter(item => item?.q?.trim() && item?.a?.trim()) : [];
  if (questions.length || !place) return questions;
  return [{ q: `Which location does this listing page cover?`, a: `This page covers ${place}.` }];
}

export function pageGraph(path: string, canonical: string, title: string, description: string,
                          locality: Locality = {}, questions: Question[] = [], label?: string) {
  const url = new URL(canonical);
  const profile = /^\/escorts\/[^/]+\/[^/]+\/?$/.test(path);
  const personName = profile ? locality.name?.trim() : undefined;
  const article = path.startsWith("/blog/");
  const collection = path === "/" || path === "/blog" || path === "/escorts" || !!locality.state;
  const crumbs = [{ name: "Home", item: url.origin + "/" }];
  function add(name: string, item: string) {
    if (!crumbs.some(crumb => crumb.item === item)) crumbs.push({ name, item });
  }
  if (locality.state || path.startsWith("/escorts")) add("Escorts", url.origin + "/escorts");
  if (article) add("Blog", url.origin + "/blog");
  if (locality.state && locality.state_slug) add(locality.state, url.origin + (locality.state_slug === "tamilnadu" ? "/escorts/" : "/") + locality.state_slug);
  if (locality.city && locality.city_slug) add(locality.city, url.origin + "/escorts/" + locality.city_slug);
  if (locality.area && locality.area_slug) add(locality.area, url.origin + "/escorts/" + locality.area_slug);
  add(label || title, canonical);
  return { "@context": "https://schema.org", "@graph": [
    { "@type": personName ? "ProfilePage" : !profile && collection ? "CollectionPage" : "WebPage",
      ...(personName && { mainEntity: { "@type": "Person", "@id": canonical + "#person", name: personName } }),
      "@id": canonical + "#page", url: canonical, name: title, description,
      breadcrumb: { "@id": canonical + "#breadcrumb" } },
    { "@type": "BreadcrumbList", "@id": canonical + "#breadcrumb",
      itemListElement: crumbs.map((crumb, i) => ({ "@type": "ListItem", position: i + 1, ...crumb })) },
    ...(questions.length ? [{ "@type": "FAQPage", "@id": canonical + "#faq",
      mainEntity: questions.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }] : [])
  ] };
}


export function privatePageTitle(path: string) {
  const names: Record<string, string> = { login: "Sign in", register: "Create account", admin: "Administration", dashboard: "Dashboard", post: "Post a profile", "page-content": "Page content" };
  const key = path.includes("/boost/") ? "boost" : path.split("/").filter(Boolean).pop() || "";
  return names[key] || key.charAt(0).toUpperCase() + key.slice(1);
}
