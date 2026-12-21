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
    `SELECT c.*, NULL::text AS template_area, NULL::text AS template_slug
       FROM ec_page_content c WHERE c.page_key=$1
     UNION ALL
     SELECT c.*, l.area AS template_area, l.area_slug AS template_slug
       FROM ec_locations l JOIN ec_page_content c ON c.page_key='area_gandhipuram'
      WHERE $1 = 'area_' || l.area_slug AND l.city_slug='coimbatore'
        AND l.area_slug <> 'gandhipuram'
        AND NOT EXISTS (SELECT 1 FROM ec_page_content WHERE page_key=$1)
     LIMIT 1`, [key]);
  const record = result.rows[0];
  if (!record) return null;
  const { template_area: area, template_slug: slug, ...content } = record;
  if (!area) return sanitizePageContent(content);
  const rename = (value: string) => value?.replace(/\bGandhipuram\b/gi, () => area);
  const escapedArea = sanitizeHtml(area.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;"), { allowedTags: [] });
  const localHtml = (value: string) => sanitizeHtml(value || "", {
    ...pageHtmlOptions,
    textFilter: text => text.replace(/\bGandhipuram\b/gi, () => escapedArea),
    transformTags: {
      "*": (tagName, attribs) => {
        for (const attr of ["title", "alt"]) if (attribs[attr]) attribs[attr] = rename(attribs[attr]);
        if (tagName === "a" && attribs.href) {
          try {
            const url = new URL(attribs.href, "https://vipnightqueens.com/escorts/gandhipuram");
            if (/^https?:$/.test(url.protocol) && /^(www\.)?vipnightqueens\.com$/i.test(url.hostname)
                && !/^[?#]/.test(attribs.href) && /^\/escorts\/(?:coimbatore\/)?gandhipuram\/?$/i.test(url.pathname)) {
              attribs.href = `/escorts/${encodeURIComponent(slug)}${url.search}${url.hash}`;
            }
          } catch { /* Preserve non-directory links. */ }
          attribs.rel = "noopener noreferrer";
        }
        return { tagName, attribs };
      },
    },
  });
  return {
    ...content, id: undefined, page_key: key, slug_ref: slug, page_name: rename(content.page_name),
    content_heading: rename(content.content_heading), meta_title: rename(content.meta_title),
    meta_description: rename(content.meta_description), content_html: localHtml(content.content_html),
    content_sections: (content.content_sections || []).map((s: Record<string, any>) => ({
      ...s, heading: rename(s.heading), content_html: localHtml(s.content_html),
    })),
    faq_json: (content.faq_json || []).map((f: { q: string; a: string }) => ({ q: rename(f.q), a: rename(f.a) })),
    featured_profile_ids: [], featured_profile_count: 0,
  };
}
