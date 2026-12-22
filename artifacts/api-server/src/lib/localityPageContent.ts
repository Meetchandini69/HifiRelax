import { pool } from "@workspace/db";
import sanitizeHtml from "sanitize-html";


export const pageHtmlOptions: sanitizeHtml.IOptions = {
  allowedTags: [
    ...sanitizeHtml.defaults.allowedTags,
    "article", "section", "main", "header", "footer", "nav", "figure", "figcaption",
    "table", "thead", "tbody", "tr", "th", "td",
  ],
  allowedAttributes: {
    "*": ["class"],
    a: ["href", "name", "target", "title", "rel", "class"],
    img: ["src", "alt", "title", "width", "height", "loading"],
    td: ["colspan", "rowspan"],
    th: ["colspan", "rowspan", "scope"],
  },
  allowedSchemes: ["http", "https", "mailto", "tel"],
  transformTags: {
    a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer" }),
  },
};

export function sanitizePageContent(record: Record<string, any>) {
  const clean = (html: unknown) => sanitizeHtml(typeof html === "string" ? html : "", pageHtmlOptions);
  return {
    ...record,
    content_html: clean(record.content_html),
    content_sections: Array.isArray(record.content_sections)
      ? record.content_sections.map((section: Record<string, unknown>) => ({
        ...section,
        content_html: clean(section.content_html),
      }))
      : [],
  };
}


export async function getPageContent(key: string) {
  const result = await pool.query(
    `SELECT c.*, NULL::text AS template_area, NULL::text AS template_slug, NULL::text AS template_city, NULL::text AS template_city_slug
       FROM ec_page_content c WHERE c.page_key=$1
     UNION ALL
     SELECT c.*, CASE WHEN $1 = 'city_' || l.city_slug THEN l.city ELSE l.area END AS template_area,
            CASE WHEN $1 = 'city_' || l.city_slug THEN l.city_slug ELSE l.area_slug END AS template_slug,
            l.city AS template_city, l.city_slug AS template_city_slug
       FROM ec_locations l JOIN ec_page_content c ON c.page_key='area_gandhipuram'
      WHERE ($1 = 'area_' || l.area_slug OR $1 = 'city_' || l.city_slug)
        AND NOT EXISTS (SELECT 1 FROM ec_page_content WHERE page_key=$1)
     LIMIT 1`, [key]);
  const record = result.rows[0];
  if (!record) return null;
  const { template_area: area, template_slug: slug, template_city: city, template_city_slug: citySlug, ...content } = record;
  if (!area) return sanitizePageContent(content);
  const cityPage = key.startsWith("city_");
  const localName = (word: string) => /^gandhipuram$/i.test(word) ? area : city;
  const rename = (value: string, escape = false) => (cityPage
    ? value?.replace(/\bGandhipuram\s*(?:,|\/|\bin\b)\s*Coimbatore\b/gi, "Coimbatore")
    : value)?.replace(/\b(?:Gandhipuram|Coimbatore)\b/gi, word => {
    const name = localName(word) || word;
    return escape ? name.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;") : name;
  });
  const localHtml = (value: string) => sanitizeHtml(value || "", {
    ...pageHtmlOptions,
    textFilter: text => rename(text, true),
    transformTags: {
      "*": (tagName, attribs) => {
        for (const attr of ["title", "alt"]) if (attribs[attr]) attribs[attr] = rename(attribs[attr]);
        if (tagName === "a" && attribs.href) {
          try {
            const url = new URL(attribs.href, "https://vipnightqueens.com/escorts/gandhipuram");
            if (/^https?:$/.test(url.protocol) && /^(www\.)?vipnightqueens\.com$/i.test(url.hostname)
                && !/^[?#]/.test(attribs.href)) {
              const destination = /^\/escorts\/(?:coimbatore\/)?gandhipuram\/?$/i.test(url.pathname) ? slug
                : /^\/escorts\/coimbatore\/?$/i.test(url.pathname) ? citySlug : null;
              if (destination) attribs.href = `/escorts/${encodeURIComponent(destination)}${url.search}${url.hash}`;
            }
          } catch { /* Preserve non-directory links. */ }
          attribs.rel = "noopener noreferrer";
        }
        return { tagName, attribs };
      },
    },
  });
  return {
    ...content, id: undefined, page_key: key, page_type: cityPage ? "city" : "area", slug_ref: slug, page_name: rename(content.page_name),
    content_heading: rename(content.content_heading), meta_title: rename(content.meta_title),
    meta_description: rename(content.meta_description), content_html: localHtml(content.content_html),
    content_sections: (content.content_sections || []).map((s: Record<string, any>) => ({
      ...s, heading: rename(s.heading), content_html: localHtml(s.content_html),
    })),
    faq_json: (content.faq_json || []).map((f: { q: string; a: string }) => ({ q: rename(f.q), a: rename(f.a) })),
    featured_profile_ids: [], featured_profile_count: 0,
  };
}
