import { getPageContent } from "./localityPageContent.js";
import { privatePageTitle, pageGraph, localityQuestions, type Locality } from "../../../../lib/publicSeo.js";
import { FAQ_DATA } from "../../../../lib/homeQuestions.js";
/**
 * seoRenderer.ts
 *
 * Server-side metadata injection for the classifieds SPA.
 *
 * Flow:
 *  1. Express catch-all calls renderWithMeta(req.path)
 *  2. We load the built index.html from classifieds/dist/
 *  3. We query the DB for route-specific title / description / canonical
 *     (respecting any admin-configured seo_* setting overrides)
 *  4. We replace the placeholder meta tags in the HTML with real values
 *  5. Return the modified HTML — View Source now matches Inspect Element
 */

import { readFileSync, existsSync } from "fs";
import { resolve } from "path";
import { pool } from "@workspace/db";
import { logger } from "./logger.js";

// ─── Types ────────────────────────────────────────────────────────────────────

interface MetaTags {
  title: string;
  description: string;
  canonical: string;
  ogImage: string;
  robots: string;
  siteName: string;
  schema: string;
  locality?: Locality;
  faqKey?: string;
  label?: string;
  statusCode?: number;
}

// ─── Settings cache (1 min TTL) ───────────────────────────────────────────────

let _settingsCache: Record<string, string> | null = null;
let _settingsCacheAt = 0;
const SETTINGS_TTL_MS = 60_000;

async function getSettings(): Promise<Record<string, string>> {
  const now = Date.now();
  if (_settingsCache && now - _settingsCacheAt < SETTINGS_TTL_MS) {
    return _settingsCache;
  }
  try {
    const r = await pool.query("SELECT key, value FROM ec_settings");
    const out: Record<string, string> = {};
    for (const row of r.rows) out[row.key] = row.value ?? "";
    _settingsCache = out;
    _settingsCacheAt = now;
    return out;
  } catch (err) {
    logger.warn({ err }, "seoRenderer: failed to load settings, using cache");
    return _settingsCache ?? {};
  }
}

export function invalidateSettingsCache(): void {
  _settingsCache = null;
  _settingsCacheAt = 0;
}

// ─── index.html cache (invalidated on deploy) ─────────────────────────────────

let _htmlCache: string | null = null;

// On Cloudflare Workers there is no dist/ on disk: the Worker entry installs a
// loader that fetches index.html from the static-assets binding instead.
let _indexHtmlLoader: (() => Promise<string | null>) | null = null;

export function setIndexHtmlLoader(loader: () => Promise<string | null>): void {
  _indexHtmlLoader = loader;
}

export function hasIndexHtmlLoader(): boolean {
  return _indexHtmlLoader !== null;
}

async function loadIndexHtml(): Promise<string | null> {
  if (_htmlCache) return _htmlCache;
  if (_indexHtmlLoader) {
    _htmlCache = await _indexHtmlLoader();
    return _htmlCache;
  }
  for (const p of getDistCandidates("index.html")) {
    if (existsSync(p)) {
      _htmlCache = readFileSync(p, "utf-8");
      return _htmlCache;
    }
  }
  return null;
}

export function invalidateHtmlCache(): void {
  _htmlCache = null;
}

// ─── Dist path resolution ─────────────────────────────────────────────────────
// Resolution strategy (most-to-least reliable):
//
//  1. Relative to __dirname (esbuild injects globalThis.__dirname as the
//     directory of the *running bundle file*).
//     - Replit dev:  <workspace>/artifacts/api-server/dist  → ../../classifieds/dist ✓
//     - Railway:     /app/artifacts/api-server/dist         → ../../classifieds/dist ✓
//
//  2-4. process.cwd() fallbacks for edge cases (running ts-node, Jest, etc.)

function getDistCandidates(file = ""): string[] {
  const suffix = file ? `/${file}` : "";
  // __dirname is injected by esbuild banner (globalThis.__dirname)
  const dir: string = (globalThis as Record<string, unknown>)["__dirname"] as string ?? "";
  return [
    // Primary: relative to the bundle's own directory (always correct)
    ...(dir ? [resolve(dir, `../../classifieds/dist${suffix}`)] : []),
    // Fallbacks: relative to process.cwd()
    resolve(process.cwd(), `../classifieds/dist${suffix}`),
    resolve(process.cwd(), `artifacts/classifieds/dist${suffix}`),
    resolve(process.cwd(), `../../artifacts/classifieds/dist${suffix}`),
  ];
}

export function distExists(): boolean {
  return getDistCandidates().some(existsSync);
}

export function getDistDir(): string {
  for (const p of getDistCandidates()) {
    if (existsSync(p)) return p;
  }
  return getDistCandidates()[0];
}

// ─── HTML injection helpers ───────────────────────────────────────────────────

function escHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escAttr(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function injectMetaTags(html: string, m: MetaTags): string {
  let out = html;
  const t   = escHtml(m.title);
  const ta  = escAttr(m.title);
  const d   = escAttr(m.description);
  const c   = escAttr(m.canonical);
  const img = escAttr(m.ogImage);
  const r   = escAttr(m.robots);
  let schema = "";
  if (m.schema.trim()) {
    try {
      const json = JSON.stringify(JSON.parse(m.schema)).replace(/</g, "\\u003c");
      schema = `<script type="application/ld+json" data-seo-schema="1">${json}</script>`;
    } catch (error) {
      logger.warn({ error }, "seoRenderer: invalid JSON-LD schema setting");
    }
  }

  // <title>
  out = out.replace(/<title>[^<]*<\/title>/i, `<title>${t}</title>`);

  // meta description
  out = out.replace(
    /<meta\s+name="description"[^>]*>/i,
    `<meta name="description" content="${d}" />`,
  );

  // robots
  out = out.replace(
    /<meta\s+name="robots"[^>]*>/i,
    `<meta name="robots" content="${r}" />`,
  );

  // canonical
  out = out.replace(
    /<link\s+rel="canonical"[^>]*>/i,
    `<link rel="canonical" href="${c}" />`,
  );

  // Open Graph
  out = out.replace(/<meta\s+property="og:title"[^>]*>/i,       `<meta property="og:title" content="${ta}" />`);
  out = out.replace(/<meta\s+property="og:description"[^>]*>/i,  `<meta property="og:description" content="${d}" />`);
  out = out.replace(/<meta\s+property="og:url"[^>]*>/i,          `<meta property="og:url" content="${c}" />`);
  out = out.replace(/<meta\s+property="og:site_name"[^>]*>/i,    `<meta property="og:site_name" content="${escAttr(m.siteName)}" />`);
  if (img) {
    out = out.replace(/<meta\s+property="og:image"[^>]*>/i,      `<meta property="og:image" content="${img}" />`);
  }

  // Twitter Card
  out = out.replace(/<meta\s+name="twitter:title"[^>]*>/i,       `<meta name="twitter:title" content="${ta}" />`);
  out = out.replace(/<meta\s+name="twitter:description"[^>]*>/i, `<meta name="twitter:description" content="${d}" />`);
  if (img) {
    out = out.replace(/<meta\s+name="twitter:image"[^>]*>/i,     `<meta name="twitter:image" content="${img}" />`);
  }
  if (schema) out = out.replace(/<\/head>/i, () => `${schema}</head>`);

  return out;
}

// ─── Route → MetaTags ─────────────────────────────────────────────────────────

const PRIVATE_PREFIXES = ["/admin", "/dashboard", "/login", "/register"];

function normalizeSiteUrl(value: string): string {
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    return url.origin;
  } catch {
    return "";
  }
}

function getIndexSiteUrl(html: string): string {
  const link = html.match(/<link\b[^>]*\brel=["']canonical["'][^>]*>/i)?.[0];
  const href = link?.match(/\bhref=["']([^"']+)["']/i)?.[1];
  return href ? normalizeSiteUrl(href) : "";
}

export async function getPublicSiteUrl(): Promise<string> {
  const settings = await getSettings();
  return normalizeSiteUrl(settings.site_url || "") || getIndexSiteUrl((await loadIndexHtml()) || "");
}

function textFromHtml(value: string): string {
  return value
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

async function resolveMetaForPath(
  path: string,
  settings: Record<string, string>,
  fallbackSiteUrl: string,
): Promise<MetaTags> {
  const siteName = settings["site_name"] || "EliteEscorts";
  const siteUrl  = normalizeSiteUrl(settings["site_url"] || "") || fallbackSiteUrl;
  let ogImage  = settings["og_image_url"] || "";

  const isPrivate = PRIVATE_PREFIXES.some(
    (pfx) => path === pfx || path.startsWith(pfx + "/"),
  );
  const robots    = isPrivate ? "noindex, nofollow" : "index, follow";
  let canonical = `${siteUrl}${path}`;
  let locality: Locality | undefined;
  let label: string | undefined;

  // Admin-configurable SEO key overrides stored in ec_settings
  const ovTitle = (key: string) => settings[`seo_${key}_title`] || "";
  const ovDesc  = (key: string) => settings[`seo_${key}_desc`]  || "";

  const mk = (base: string, key?: string): string =>
    (key ? ovTitle(key) : "") || base;
  const md = (base: string, key?: string): string =>
    (key ? ovDesc(key) : "") || base;

  const meta = (title: string, description: string, seoKey?: string): MetaTags => {
    let canonicalOverride = "";
    if (seoKey && settings[`seo_${seoKey}_canonical`]) {
      try {
        const parsed = new URL(settings[`seo_${seoKey}_canonical`], canonical);
        if (parsed.protocol === "http:" || parsed.protocol === "https:") canonicalOverride = parsed.href;
      } catch {}
    }
    return {
      title,
      description,
      canonical: canonicalOverride || canonical,
      locality, label, faqKey: seoKey,
      ogImage: (seoKey && settings[`seo_${seoKey}_og_image`]) || ogImage || siteUrl + "/opengraph.jpg",
      robots: isPrivate ? "noindex, nofollow" : (seoKey && settings[`seo_${seoKey}_robots`]) || robots,
      siteName,
      schema: seoKey ? settings[`seo_${seoKey}_schema`] || "" : "",
    };
  };

  if (path === "/blog") {
    const seoKey = "blog";
    return meta(
      `${mk("Health, Lifestyle & Relationships Blog", seoKey)} | ${siteName}`,
      md("Articles about wellbeing, everyday lifestyle and building stronger relationships.", seoKey),
      seoKey,
    );
  }
  const blogMatch = path.match(/^\/blog\/([^/]+)$/);
  if (blogMatch) {
    try {
      const result = await pool.query(
        "SELECT title, excerpt, cover_image_url, meta_title, meta_description FROM ec_blog_posts WHERE slug=$1 AND status='published'",
        [blogMatch[1]],
      );
      if (result.rows[0]) {
        const post = result.rows[0];
        return {
          ...meta(post.meta_title || `${post.title} | ${siteName}`, post.meta_description || post.excerpt || "Health, lifestyle and relationship articles."),
          ogImage: post.cover_image_url || ogImage,
        };
      }
      return { ...meta(`Article not found | ${siteName}`, "This article is not available."), robots: "noindex, nofollow", statusCode: 404 };
    } catch (error) {
      logger.warn({ error }, "seoRenderer: blog query failed");
      return { ...meta(`Article unavailable | ${siteName}`, "This article is temporarily unavailable."), robots: "noindex, nofollow", statusCode: 503 };
    }
  }

  const customPageMatch = path.match(/^\/pages\/([a-z0-9]+(?:-[a-z0-9]+)*)$/);
  if (customPageMatch) {
    try {
      const result = await pool.query(
        "SELECT page_name, content_heading, content_html, content_sections, meta_title, meta_description FROM ec_page_content WHERE page_type='custom' AND slug_ref=$1 LIMIT 1",
        [customPageMatch[1]],
      );
      const page = result.rows[0];
      if (!page) {
        return { ...meta(`Page not found | ${siteName}`, "This page is not available."), robots: "noindex, nofollow", statusCode: 404 };
      }
      const sections = Array.isArray(page.content_sections)
        ? page.content_sections.map((section: { content_html?: string }) => section.content_html || "").join(" ")
        : "";
      const description = textFromHtml(sections || page.content_html || "").slice(0, 160);
      const seoKey = `custom_${customPageMatch[1]}`;
      return meta(
        page.meta_title || `${mk(page.page_name, seoKey)} | ${siteName}`,
        page.meta_description || md(description || page.content_heading || page.page_name, seoKey),
        seoKey,
      );
    } catch (error) {
      logger.warn({ error, slug: customPageMatch[1] }, "seoRenderer: custom page query failed");
      return { ...meta(`Page unavailable | ${siteName}`, "This page is temporarily unavailable."), robots: "noindex, nofollow", statusCode: 503 };
    }
  }

  // ── / (Home) ────────────────────────────────────────────────────────────
  if (path === "/") {
    return meta(
      `${mk("Verified Escort Profiles in Tamil Nadu", "home")} | ${siteName}`,
      md(
        "Browse 100% verified independent escort profiles across Tamil Nadu. Chennai, Coimbatore and all major cities. Safe, discreet and trusted.",
        "home",
      ),
      "home",
    );
  }

  // ── /escorts ────────────────────────────────────────────────────────────
  if (path === "/escorts") {
    return meta(
      `${mk("Browse All Escorts in Tamil Nadu", "escorts")} | ${siteName}`,
      md(`Browse all verified independent escort listings across Tamil Nadu on ${siteName}.`, "escorts"),
      "escorts",
    );
  }

  // ── /escorts/:area_slug/:profile_slug ────────────────────────────────────
  const profileMatch = path.match(/^\/escorts\/([^/]+)\/([^/]+)$/);
  if (profileMatch) {
    const profileSlug = profileMatch[2];
    try {
      const r = await pool.query(
        `SELECT p.title, p.name, p.age, p.services, p.photos, p.meta_title, p.meta_description,
                l.area, l.area_slug, l.city, l.city_slug, l.state, l.state_slug
         FROM ec_profiles p
         JOIN ec_locations l ON p.location_id = l.id
         WHERE p.slug = $1 AND p.status = 'approved'
         LIMIT 1`,
        [profileSlug],
      );
      if (r.rows.length > 0) {
        const p    = r.rows[0];
        locality = p;
        if (Array.isArray(p.photos) && p.photos[0]) ogImage = p.photos[0];
        label = p.title;
        if (p.area_slug) canonical = `${siteUrl}/escorts/${p.area_slug}/${profileSlug}`;
        const svcs: string[] = Array.isArray(p.services)
          ? p.services
          : JSON.parse(p.services || "[]");
        return meta(
          p.meta_title || `${p.title} – ${p.area}, ${p.city} | ${siteName}`,
          p.meta_description || `${p.name}${p.age ? `, ${p.age} yrs,` : ""} independent escort in ${p.area}, ${p.city}, ${p.state}. Services: ${svcs.slice(0, 5).join(", ")}. Contact directly.`,
        );
      }
      return { ...meta(`Profile not found | ${siteName}`, "This profile is not available."), robots: "noindex, nofollow", statusCode: 404 };
    } catch (err) {
      logger.warn({ err }, `seoRenderer: profile query failed for "${profileSlug}"`);
      return { ...meta(`Profile unavailable | ${siteName}`, "This profile is temporarily unavailable."), robots: "noindex, nofollow", statusCode: 503 };
    }
  }

  // ── /escorts/:slug (city or area) ────────────────────────────────────────
  const locMatch = path.match(/^\/escorts\/([^/]+)$/);
  if (locMatch && path !== "/escorts/tamilnadu") {
    const slug = locMatch[1];
    try {
      const cityR = await pool.query(
        `SELECT DISTINCT city, city_slug, state, state_slug
         FROM ec_locations WHERE city_slug = $1 LIMIT 1`,
        [slug],
      );
      if (cityR.rows.length > 0) {
        const c   = cityR.rows[0];
        locality = c;
        label = c.city;
        const key = `city_${slug}`;
        return meta(
          `${mk(`Escorts in ${c.city}, ${c.state}`, key)} | ${siteName}`,
          md(
            `Browse verified escort listings in ${c.city}, ${c.state}. Find independent escorts near you. All profiles manually approved.`,
            key,
          ),
          key,
        );
      }

 const areaR = await pool.query(
`
SELECT
    l.area_slug, l.city_slug, l.state_slug,
    l.area,
    l.city,
    l.state,
    COUNT(p.id)::int AS listing_count
FROM ec_locations l
LEFT JOIN ec_profiles p
       ON p.location_id=l.id
      AND p.status='approved'
WHERE l.area_slug=$1
GROUP BY l.id
LIMIT 1
`,
[slug]
);

if (areaR.rows.length > 0) {

    const a = areaR.rows[0];
    locality = a;
    label = a.area;

    const titleTemplate =
      settings["seo_area_title_template"] ||
      "{count}+ Verified Independent Escorts in {area}";

    const descTemplate =
      settings["seo_area_desc_template"] ||
      "Explore {count}+ verified independent escorts in {area}, {city}.";

    const title = titleTemplate
      .replaceAll("{count}", String(a.listing_count))
      .replaceAll("{area}", a.area)
      .replaceAll("{city}", a.city)
      .replaceAll("{state}", a.state)
      .replaceAll("{site_name}", siteName);

    const description = descTemplate
      .replaceAll("{count}", String(a.listing_count))
      .replaceAll("{area}", a.area)
      .replaceAll("{city}", a.city)
      .replaceAll("{state}", a.state)
      .replaceAll("{site_name}", siteName);

    const seoKey = `area_${slug}`;
    return meta(
      `${mk(title, seoKey)} | ${siteName}`,
      md(description, seoKey),
      seoKey,
    );
}
    } catch (err) {
      logger.warn({ err }, `seoRenderer: location query failed for "${slug}"`);
      return { ...meta(`Page unavailable | ${siteName}`, "This page is temporarily unavailable."), robots: "noindex, nofollow", statusCode: 503 };
    }
    return { ...meta(`Location not found | ${siteName}`, "This location is not available."), robots: "noindex, nofollow", statusCode: 404 };
  }

  // ── /:state_slug ─────────────────────────────────────────────────────────
  // Must be a single-segment path that isn't a known app route or private prefix
  const isKnownRoute =
    isPrivate ||
    path.startsWith("/escorts") ||
    path.startsWith("/api") ||
    path.includes(".");

  if (path === "/escorts/tamilnadu" || !isKnownRoute && /^\/[^/]+$/.test(path)) {
    const stateSlug = path.split("/").pop()!;
    try {
      const sr = await pool.query(
        `SELECT DISTINCT state FROM ec_locations WHERE state_slug = $1 LIMIT 1`,
        [stateSlug],
      );
      if (sr.rows.length > 0) {
        const stateName = sr.rows[0].state as string;
        locality = {state: stateName, state_slug: stateSlug};
        label = stateName;
        const key       = `state_${stateSlug}`;
        const citiesR   = await pool.query(
          `SELECT DISTINCT city FROM ec_locations WHERE state_slug = $1 ORDER BY city`,
          [stateSlug],
        );
        const cityList = (citiesR.rows as any[]).map((r) => r.city).join(", ");
        return meta(
          `${mk(`Escorts in ${stateName} – Browse by City`, key)} | ${siteName}`,
          md(
            `Find verified escort listings across all cities in ${stateName}. Browse escorts in ${cityList}.`,
            key,
          ),
          key,
        );
      }
    } catch (err) {
      logger.warn({ err }, `seoRenderer: state query failed for "${stateSlug}"`);
      return { ...meta(`Page unavailable | ${siteName}`, "This page is temporarily unavailable."), robots: "noindex, nofollow", statusCode: 503 };
    }
    return { ...meta(`Page not found | ${siteName}`, "This page is not available."), robots: "noindex, nofollow", statusCode: 404 };
  }

  // ── Private and fixed public pages ────────────────────────────────────────
  const fixedRoutes = new Set([
    "/",
    "/escorts",
    "/blog",
    "/login",
    "/register",
    "/admin",
    "/dashboard",
    "/dashboard/post",
    "/dashboard/settings",
    "/admin/profiles",
    "/admin/locations",
    "/admin/settings",
    "/admin/boosts",
    "/admin/page-content",
    "/admin/users",
    "/admin/blog",
  ]);
  const dynamicPrivateRoute = /^\/dashboard\/boost\/[^/]+$/.test(path);
  if (!fixedRoutes.has(path) && !dynamicPrivateRoute) {
    return { ...meta(`Page not found | ${siteName}`, "This page is not available."), robots: "noindex, nofollow", statusCode: 404 };
  }

  if (isPrivate) {
    const title = privatePageTitle(path);
    return meta(`${title} | ${siteName}`, title);
  }
  return meta(
    siteName,
    "Browse 100% verified independent escort profiles across Tamil Nadu. Chennai, Coimbatore and all major cities. Safe, discreet and trusted.",
  );
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Returns the built index.html with page-specific metadata injected into
 * <head>, ready to send as an HTTP response.
 *
 * Returns null if the dist directory hasn't been built yet (dev mode).
 */
export async function renderWithMeta(reqPath: string): Promise<{ html: string; statusCode: number; robots: string } | null> {
  const html = await loadIndexHtml();
  if (!html) return null;

  const path     = reqPath.split("?")[0].replace(/\/+$/, "") || "/";
  const settings = await getSettings();
  const fallbackSiteUrl = getIndexSiteUrl(html);
  const meta     = await resolveMetaForPath(path, settings, fallbackSiteUrl);

  if (!meta.statusCode && !meta.robots.includes("noindex") && !meta.schema && meta.canonical.startsWith("http")) {
    const place = [meta.locality?.area, meta.locality?.city, meta.locality?.state].filter(Boolean).join(", ");
    let configured;
    if ((place || path === "/escorts") && meta.faqKey) {
      try {
        const content = await getPageContent(path === "/escorts" ? "listings_all" : meta.faqKey);
        configured = content?.faq_json;
        if (meta.locality?.area || meta.locality?.city) {
          if (content?.meta_title) meta.title = content.meta_title;
          if (content?.meta_description) meta.description = content.meta_description;
        }
      } catch (error) { logger.warn({ error }, "Could not load locality FAQ"); }
    }
    const questions = path === "/" ? FAQ_DATA : localityQuestions(path === "/escorts" ? "Tamil Nadu" : place, configured);
    meta.schema = JSON.stringify(pageGraph(path, meta.canonical, meta.title, meta.description, meta.locality, questions, meta.label));
  }
  const template = path.startsWith("/blog/") ? html.replace(/<meta\s+property="og:type"[^>]*>/i, '<meta property="og:type" content="article" />') : html;
  return {
    html: injectMetaTags(template, meta),
    statusCode: meta.statusCode || 200,
    robots: meta.robots,
  };
}
