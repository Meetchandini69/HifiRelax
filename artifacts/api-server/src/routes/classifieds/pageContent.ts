import { Router } from "express";
import { pool } from "@workspace/db";
import { requireAuth, requireAdmin } from "./middleware.js";
import sanitizeHtml from "sanitize-html";

export const pageContentRouter = Router();
const pageHtmlOptions: sanitizeHtml.IOptions = {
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

function sanitizePageContent(record: Record<string, any>) {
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

// ── Public: get content for a single page key ────────────────────────────────
pageContentRouter.get("/", async (req, res) => {
  const { page_key } = req.query as { page_key: string };
  if (!page_key) {
    res.json(null);
    return;
  }
  const r = await pool.query(
    `SELECT * FROM ec_page_content WHERE page_key=$1`,
    [page_key]
  );
  res.json(r.rows[0] ? sanitizePageContent(r.rows[0]) : null);
});

// ── Admin: list all page-content records ────────────────────────────────────
pageContentRouter.get("/admin/list", requireAuth, requireAdmin, async (_req, res) => {
  const r = await pool.query(
    `SELECT * FROM ec_page_content ORDER BY page_type, page_name`
  );
  res.json(r.rows.map((row: Record<string, any>) => sanitizePageContent(row)));
});

// ── Admin: get all known pages (derived from locations + fixed) w/ content status
pageContentRouter.get("/admin/all-pages", requireAuth, requireAdmin, async (_req, res) => {
  const locs = await pool.query(
    `SELECT DISTINCT state, state_slug, city, city_slug, area, area_slug FROM ec_locations ORDER BY state, city, area`
  );
  const existing = await pool.query(`SELECT page_key, content_heading, faq_json FROM ec_page_content`);
  const contentMap = new Map(existing.rows.map((r: any) => [r.page_key, r]));

  const pages: any[] = [];

  // Fixed: all listings
  const lKey = "listings_all";
  pages.push({
    page_key: lKey, page_type: "listings", page_name: "India / All listings",
    slug_ref: "", has_content: contentMap.has(lKey),
    content_heading: contentMap.get(lKey)?.content_heading || null,
    faq_count: (contentMap.get(lKey)?.faq_json || []).length,
  });

  // States
  const seenStates = new Set<string>();
  for (const l of locs.rows) {
    if (!seenStates.has(l.state_slug)) {
      seenStates.add(l.state_slug);
      const key = `state_${l.state_slug}`;
      pages.push({
        page_key: key, page_type: "state", page_name: `India / ${l.state}`,
        slug_ref: l.state_slug, has_content: contentMap.has(key),
        content_heading: contentMap.get(key)?.content_heading || null,
        faq_count: (contentMap.get(key)?.faq_json || []).length,
      });
    }
  }

  // Cities
  const seenCities = new Set<string>();
  for (const l of locs.rows) {
    if (!seenCities.has(l.city_slug)) {
      seenCities.add(l.city_slug);
      const key = `city_${l.city_slug}`;
      pages.push({
        page_key: key, page_type: "city", page_name: `India / ${l.state} / ${l.city}`,
        slug_ref: l.city_slug, has_content: contentMap.has(key),
        content_heading: contentMap.get(key)?.content_heading || null,
        faq_count: (contentMap.get(key)?.faq_json || []).length,
      });
    }
  }

  // Areas
  for (const l of locs.rows) {
    const key = `area_${l.area_slug}`;
    pages.push({
      page_key: key, page_type: "area", page_name: `India / ${l.state} / ${l.city} / ${l.area}`,
      slug_ref: l.area_slug, has_content: contentMap.has(key),
      content_heading: contentMap.get(key)?.content_heading || null,
      faq_count: (contentMap.get(key)?.faq_json || []).length,
    });
  }

  const customPages = await pool.query(
    `SELECT page_key, page_type, page_name, slug_ref, content_heading, faq_json
     FROM ec_page_content WHERE page_type='custom' ORDER BY page_name`
  );
  for (const page of customPages.rows) {
    pages.push({
      ...page,
      has_content: true,
      faq_count: (page.faq_json || []).length,
    });
  }

  res.json(pages);
});

// ── Admin: upsert page content ───────────────────────────────────────────────
pageContentRouter.post("/admin/upsert", requireAuth, requireAdmin, async (req, res) => {
  const { page_key, page_type, page_name, slug_ref, content_heading, content_html, content_sections, faq_json, featured_profile_ids, featured_profile_count } = req.body;
  const metaTitle = req.body.meta_title ?? "";
  const metaDescription = req.body.meta_description ?? "";
  if (!page_key) {
    res.status(400).json({ error: "page_key required" });
    return;
  }
  if (page_type === "custom" && (
    typeof slug_ref !== "string" ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug_ref) ||
    page_key !== `custom_${slug_ref}` ||
    typeof page_name !== "string" ||
    !page_name.trim()
  )) {
    res.status(400).json({ error: "Custom pages need a title and a valid lowercase URL slug" });
    return;
  }
  if (typeof metaTitle !== "string" || metaTitle.length > 300 ||
      typeof metaDescription !== "string" || metaDescription.length > 500) {
    res.status(400).json({ error: "Meta title must be up to 300 characters and meta description up to 500 characters" });
    return;
  }

  const safeSections = Array.isArray(content_sections)
    ? content_sections.map((section: Record<string, unknown>) => ({
      ...section,
      content_html: sanitizeHtml(typeof section?.content_html === "string" ? section.content_html : "", pageHtmlOptions),
    }))
    : [];
  const safeHtml = sanitizeHtml(typeof content_html === "string" ? content_html : "", pageHtmlOptions);

  const r = await pool.query(
    `INSERT INTO ec_page_content (page_key, page_type, page_name, slug_ref, content_heading, content_html, content_sections, faq_json, featured_profile_ids, featured_profile_count, meta_title, meta_description, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,NOW())
     ON CONFLICT (page_key) DO UPDATE SET
       page_type=EXCLUDED.page_type, page_name=EXCLUDED.page_name, slug_ref=EXCLUDED.slug_ref,
        content_heading=EXCLUDED.content_heading, content_html=EXCLUDED.content_html,
        content_sections=EXCLUDED.content_sections, faq_json=EXCLUDED.faq_json,
        featured_profile_ids=EXCLUDED.featured_profile_ids,
        featured_profile_count=EXCLUDED.featured_profile_count,
        meta_title=EXCLUDED.meta_title, meta_description=EXCLUDED.meta_description, updated_at=NOW()
     RETURNING *`,
    [page_key, page_type || "area", page_name || page_key, slug_ref || null,
      content_heading || null, safeHtml || null, JSON.stringify(safeSections), JSON.stringify(faq_json || []),
      JSON.stringify(featured_profile_ids || []), Number(featured_profile_count) || 0, metaTitle.trim() || null, metaDescription.trim() || null]
  );
  res.json(sanitizePageContent(r.rows[0]));
});

// ── Admin: delete page content ───────────────────────────────────────────────
pageContentRouter.delete("/admin/:id", requireAuth, requireAdmin, async (req, res) => {
  await pool.query(`DELETE FROM ec_page_content WHERE id=$1`, [req.params.id]);
  res.json({ ok: true });
});
