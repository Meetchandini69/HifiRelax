import { footerAbout, footerGroups, footerNotice } from "../../../../../lib/footerContent.js";
import { Router } from "express";
import { pool } from "@workspace/db";
import { requireAuth, requireAdmin, type AuthRequest } from "./middleware.js";
import { hashPassword, verifyPassword } from "../../lib/password.js";
import { isWorkers } from "../../lib/runtime.js";
import { writeFileSync, mkdirSync, existsSync, readdirSync, unlinkSync } from "fs";
import { resolve } from "path";
import { getPublicSiteUrl, invalidateSettingsCache } from "../../lib/seoRenderer.js";
import { generateSitemaps } from "../../lib/sitemap.js";

const router = Router();

async function getSetting(key: string): Promise<string> {
  const r = await pool.query("SELECT value FROM ec_settings WHERE key=$1", [key]);
  return r.rows[0]?.value ?? "";
}

async function getAllSettings(): Promise<Record<string, string>> {
  const r = await pool.query("SELECT key, value FROM ec_settings");
  const out: Record<string, string> = {};
  r.rows.forEach((row: any) => { out[row.key] = row.value; });
  out.footer_about ??= footerAbout;
  out.footer_notice ??= footerNotice;
  if (!out.footer_link_groups && (!out.footer_links || out.footer_links === "[]")) {
    out.footer_link_groups = JSON.stringify(footerGroups);
  }
  return out;
}

async function setSetting(key: string, value: string) {
  await pool.query(
    `INSERT INTO ec_settings (key, value, updated_at) VALUES ($1, $2, NOW())
     ON CONFLICT (key) DO UPDATE SET value=$2, updated_at=NOW()`,
    [key, value]
  );
}

// Public: get non-sensitive settings (for frontend)
router.get("/public", async (_req, res) => {
  try {
    const settings = await getAllSettings();
    // Only expose safe keys
    const safe = [
      "site_name","site_tagline","site_url","header_logo_text","header_phone","header_announcement",
      "blog_heading","blog_intro",
      "footer_notice","footer_social_facebook","footer_social_instagram","footer_social_x","footer_social_youtube","footer_social_pinterest",
      "footer_about","footer_copyright","footer_links","footer_link_groups","footer_contact_email",
      "footer_logo_url","footer_bg_color","footer_badge_image_url","footer_badge_link_url","footer_badge_alt",
      "theme_color","og_image_url","watermark_text","gsc_meta",
    ];
    // Also expose all seo_* keys
    const out: Record<string, string> = {};
    safe.forEach(k => { if (settings[k] !== undefined) out[k] = settings[k]; });
    Object.keys(settings).forEach(k => { if (k.startsWith("seo_")) out[k] = settings[k]; });
    res.json(out);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Admin: get all settings
router.get("/", requireAdmin as any, async (_req, res) => {
  try {
    res.json(await getAllSettings());
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Admin: bulk update settings
router.put("/", requireAdmin as any, async (req, res) => {
  try {
    const updates = req.body as Record<string, string>;
    for (const [key, value] of Object.entries(updates)) {
      await setSetting(key, value ?? "");
    }
    invalidateSettingsCache();
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Admin: update own profile (email/password)
router.put("/profile", requireAdmin as any, async (req: AuthRequest, res) => {
  const { name, email, password, current_password } = req.body;
  try {
    const userQ = await pool.query("SELECT * FROM ec_users WHERE id=$1", [req.user!.id]);
    if (userQ.rows.length === 0) return res.status(404).json({ error: "User not found" });
    const user = userQ.rows[0];

    if (password) {
      const { ok } = await verifyPassword(current_password || "", user.password_hash);
      if (!ok) return res.status(400).json({ error: "Current password is incorrect" });
      const hashed = await hashPassword(password);
      await pool.query("UPDATE ec_users SET name=$1, email=$2, password_hash=$3 WHERE id=$4",
        [name || user.name, email || user.email, hashed, user.id]);
    } else {
      await pool.query("UPDATE ec_users SET name=$1, email=$2 WHERE id=$3",
        [name || user.name, email || user.email, user.id]);
    }
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Admin: list all users
router.get("/users", requireAdmin as any, async (_req, res) => {
  try {
    const r = await pool.query(
      `SELECT u.id, u.name, u.email, u.role, u.status, u.created_at,
              COUNT(p.id) as profile_count
       FROM ec_users u
       LEFT JOIN ec_profiles p ON p.user_id = u.id
       GROUP BY u.id ORDER BY u.created_at DESC`
    );
    res.json(r.rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Admin: update user status (active/paused)
router.put("/users/:id/status", requireAdmin as any, async (req, res) => {
  const { status } = req.body;
  if (!["active","paused"].includes(status)) return res.status(400).json({ error: "Invalid status" });
  try {
    await pool.query("UPDATE ec_users SET status=$1 WHERE id=$2", [status, req.params.id]);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Admin: delete user
router.delete("/users/:id", requireAdmin as any, async (req: AuthRequest, res) => {
  if (String(req.user!.id) === req.params.id) return res.status(400).json({ error: "Cannot delete your own account" });
  try {
    await pool.query("DELETE FROM ec_profiles WHERE user_id=$1", [req.params.id]);
    await pool.query("DELETE FROM ec_users WHERE id=$1", [req.params.id]);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Helper: resolve path to classifieds public folder
function getPublicDir(): string {
  // When running: cd artifacts/api-server && node ...
  // process.cwd() = /path/to/project/artifacts/api-server
  // ../classifieds/public = /path/to/project/artifacts/classifieds/public
  return resolve(process.cwd(), "../classifieds/public");
}

// Admin: get SEO files content
router.get("/seo-files", requireAdmin as any, async (_req, res) => {
  try {
    const keys = ["sitemap_xml", "sitemap_html", "sitemap_mode", "gsc_filename", "gsc_content", "gsc_meta", "robots_txt"];
    const r = await pool.query(
      `SELECT key, value FROM ec_settings WHERE key = ANY($1)`,
      [keys]
    );
    const out: Record<string, string> = {};
    r.rows.forEach((row: any) => { out[row.key] = row.value; });
    if (!out.sitemap_mode) {
      out.sitemap_mode = /<changefreq>[\s\S]*<priority>/i.test(out.sitemap_xml || "") ? "auto" : "manual";
    }
    res.json(out);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Admin: save SEO files content — writes to DB + public folder
router.post("/seo-files", requireAdmin as any, async (req, res) => {
  const robots = req.body.robots_txt;
  if (robots !== undefined && (typeof robots !== "string" || Buffer.byteLength(robots, "utf8") > 500000 || robots.includes("\0"))) {
    res.status(400).json({ error: "robots.txt must be plain text up to 500 KB without null characters" });
    return;
  }
  const sitemapMode = req.body.sitemap_mode;
  if (sitemapMode !== undefined && !["auto", "manual"].includes(sitemapMode)) {
    res.status(400).json({ error: "sitemap_mode must be auto or manual" });
    return;
  }
  const { sitemap_xml, sitemap_html, gsc_filename, gsc_content, gsc_meta } = req.body as Record<string, string>;
  try {
    // Save to DB
    const entries: [string, string][] = [
      ["sitemap_xml", sitemap_xml ?? ""],
      ["sitemap_html", sitemap_html ?? ""],
      ["gsc_filename", gsc_filename ?? ""],
      ["gsc_content", gsc_content ?? ""],
      ["gsc_meta", gsc_meta ?? ""],
    ];
    for (const [key, value] of entries) {
      await setSetting(key, value);
    }
    if (sitemapMode !== undefined) await setSetting("sitemap_mode", sitemapMode);
    if (robots !== undefined) await setSetting("robots_txt", robots.replace(/^\uFEFF/, ""));

    // On Node, also mirror the files into classifieds/public. Workers have no
    // writable disk; there the Worker serves these files from ec_settings.
    if (!isWorkers) writeSeoFiles({ sitemap_xml, sitemap_html, gsc_filename, gsc_content });

    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

function writeSeoFiles({ sitemap_xml, sitemap_html, gsc_filename, gsc_content }: Record<string, string | undefined>) {
    const publicDir = getPublicDir();
    if (!existsSync(publicDir)) mkdirSync(publicDir, { recursive: true });

    // Write sitemap.xml
    if (sitemap_xml?.trim()) {
      writeFileSync(resolve(publicDir, "sitemap.xml"), sitemap_xml, "utf-8");
    }

    // Write sitemap.html
    if (sitemap_html?.trim()) {
      writeFileSync(resolve(publicDir, "sitemap.html"), sitemap_html, "utf-8");
    }

    // Remove old GSC file(s) before writing new one
    if (existsSync(publicDir)) {
      readdirSync(publicDir)
        .filter(f => f.startsWith("google") && f.endsWith(".html"))
        .forEach(f => unlinkSync(resolve(publicDir, f)));
    }

    // Write GSC verification file
    if (gsc_filename?.trim() && gsc_content?.trim()) {
      const safeName = gsc_filename.trim().replace(/[^a-zA-Z0-9.\-_]/g, "");
      writeFileSync(resolve(publicDir, safeName), gsc_content, "utf-8");
    }
}

// Admin: generate sitemap XML + HTML from live DB data
router.get("/generate-sitemap", requireAdmin as any, async (_req, res) => {
  try {
    const siteUrl = await getPublicSiteUrl();
    if (!siteUrl) {
      res.status(400).json({ error: "Set a valid HTTP or HTTPS Site URL in SEO settings before generating a sitemap" });
      return;
    }
    res.json(await generateSitemaps(siteUrl));
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export { router as settingsRouter };
