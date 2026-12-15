import { footerGroups as starterFooterGroups, footerNotice } from "../../../../../lib/footerContent";
import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { useSettings, THEME_COLORS } from "@/contexts/SettingsContext";
import { api } from "@/lib/api";
import Navbar from "@/components/Navbar";
import AdminNav from "@/components/AdminNav";
import { toast } from "sonner";
import {
  User, Globe, Layout, Palette, Users,
  Save, Loader2, Trash2, PauseCircle, PlayCircle, Eye, EyeOff, ChevronDown, ChevronUp, FileCode,
} from "lucide-react";

const TABS = [
  { id: "profile",   label: "My Profile",      icon: User },
  { id: "seo",       label: "SEO / URL Master", icon: Globe },
  { id: "seofiles",  label: "SEO Files",        icon: FileCode },
  { id: "layout",    label: "Header & Footer",  icon: Layout },
  { id: "theme",     label: "Theme",            icon: Palette },
  { id: "users",     label: "Users",            icon: Users },
];

// ─── helper ──────────────────────────────────────────────────────────────────
function Field({ label, note, children }: { label: string; note?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      {note && <p className="text-xs text-gray-400 mb-1.5">{note}</p>}
      {children}
    </div>
  );
}
function Input({ value, onChange, placeholder, type = "text" }: any) {
  return (
    <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-300 bg-white" />
  );
}
function Textarea({ value, onChange, placeholder, rows = 3 }: any) {
  return (
    <textarea rows={rows} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-300 bg-white resize-none" />
  );
}
function SaveBtn({ loading, onClick }: { loading: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} disabled={loading}
      className="flex items-center gap-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm px-5 py-2.5 rounded-xl disabled:opacity-60 transition-colors">
      {loading ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
      {loading ? "Saving…" : "Save Changes"}
    </button>
  );
}

const ROBOTS_OPTIONS = [
  { value: "",                  label: "Default (index, follow)" },
  { value: "index, follow",     label: "index, follow" },
  { value: "noindex, follow",   label: "noindex, follow — hide from search engines" },
  { value: "index, nofollow",   label: "index, nofollow — don't follow links" },
  { value: "noindex, nofollow", label: "noindex, nofollow — hide page & don't follow links" },
];

type FooterLinkItem = { label: string; href: string };
type FooterLinkGroup = { heading: string; links: FooterLinkItem[] };

const DEFAULT_FOOTER_GROUPS: FooterLinkGroup[] = [
  { heading: "HELP / INFO", links: [] },
  { heading: "USEFUL LINKS", links: [] },
];

function parseFooterGroups(value: string, legacyValue = "[]"): FooterLinkGroup[] {
  try {
    const groups = JSON.parse(value || "null");
    if (Array.isArray(groups)) {
      return groups
        .filter(group => group && typeof group.heading === "string" && Array.isArray(group.links))
        .map(group => ({
          heading: group.heading,
          links: group.links.filter((link: FooterLinkItem) =>
            link && typeof link.label === "string" && typeof link.href === "string"
          ),
        }));
    }
  } catch {}
  try {
    const legacyLinks = JSON.parse(legacyValue || "[]");
    if (Array.isArray(legacyLinks) && legacyLinks.length) {
      return [{
        heading: "Quick Links",
        links: legacyLinks.filter((link: FooterLinkItem) =>
          link && typeof link.label === "string" && typeof link.href === "string"
        ),
      }];
    }
  } catch {}
  return DEFAULT_FOOTER_GROUPS;
}

// ─── SEO Row ─────────────────────────────────────────────────────────────────
function SeoRow({ label, keyPrefix, data, onChange, siteUrl }: {
  label: string; keyPrefix: string;
  data: Record<string,string>; onChange: (k: string, v: string) => void;
  siteUrl?: string;
}) {
  const [open, setOpen] = useState(false);
  const titleKey    = `seo_${keyPrefix}_title`;
  const descKey     = `seo_${keyPrefix}_desc`;
  const schemaKey   = `seo_${keyPrefix}_schema`;
  const canonicalKey = `seo_${keyPrefix}_canonical`;
  const robotsKey   = `seo_${keyPrefix}_robots`;
  const ogImageKey  = `seo_${keyPrefix}_og_image`;

  const robotsValue = data[robotsKey] ?? "";
  const isNoindex   = robotsValue.includes("noindex");

  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden">
      <button onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-3 text-left bg-gray-50 hover:bg-gray-100 transition-colors">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-sm font-semibold text-gray-900 shrink-0">{label}</span>
          {data[titleKey] && <span className="text-xs text-gray-400 truncate max-w-xs">{data[titleKey]}</span>}
          {isNoindex && (
            <span className="shrink-0 text-xs font-semibold bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded">noindex</span>
          )}
        </div>
        {open ? <ChevronUp size={15} className="text-gray-400 shrink-0" /> : <ChevronDown size={15} className="text-gray-400 shrink-0" />}
      </button>
      {open && (
        <div className="p-4 space-y-3 bg-white">
          <Field label="Meta Title">
            <Input value={data[titleKey] ?? ""} onChange={(v: string) => onChange(titleKey, v)} placeholder={`${label} – EliteEscorts`} />
          </Field>
          <Field label="Meta Description">
            <Textarea value={data[descKey] ?? ""} onChange={(v: string) => onChange(descKey, v)} placeholder="Brief description for search engines (150-160 chars)" rows={2} />
          </Field>
          <Field label="Canonical URL" note="Override the canonical URL for this page. Leave blank to use the auto-generated URL based on the Site URL + page path.">
            <Input value={data[canonicalKey] ?? ""} onChange={(v: string) => onChange(canonicalKey, v)} placeholder={siteUrl ? `${siteUrl.replace(/\/$/, "")}/escorts/example` : "https://yourdomain.com/page-path"} />
          </Field>
          <Field label="Social Share Image (OG Image)" note="Custom image shown when this page is shared on WhatsApp, Twitter, Facebook, etc. Paste a full image URL. Leave blank to use the global OG image.">
            <Input value={data[ogImageKey] ?? ""} onChange={(v: string) => onChange(ogImageKey, v)} placeholder="https://yourdomain.com/images/og-chennai.jpg" />
            {data[ogImageKey] && (
              <div className="mt-2 flex items-center gap-3">
                <img
                  src={data[ogImageKey]}
                  alt="OG preview"
                  className="h-14 w-24 object-cover rounded-lg border border-gray-200 bg-gray-100"
                  onError={e => { (e.target as HTMLImageElement).style.display = "none"; }}
                />
                <p className="text-xs text-gray-400">Preview of the social share image</p>
              </div>
            )}
          </Field>
          <Field label="Robots" note="Controls whether search engines index this page and follow its links. Use 'noindex' to hide a page from Google.">
            <select
              value={robotsValue}
              onChange={e => onChange(robotsKey, e.target.value)}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-300 bg-white"
            >
              {ROBOTS_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
            {isNoindex && (
              <p className="mt-1 text-xs text-amber-600 font-medium">⚠ This page will be hidden from search engines.</p>
            )}
          </Field>
          <Field label="Schema Markup (JSON-LD)" note='Paste a JSON-LD object, e.g. {"@context":"https://schema.org","@type":"WebPage",...}. Injected as <script type="application/ld+json"> in the page head.'>
            <Textarea value={data[schemaKey] ?? ""} onChange={(v: string) => onChange(schemaKey, v)} placeholder={'{\n  "@context": "https://schema.org",\n  "@type": "WebPage",\n  "name": "...",\n  "description": "..."\n}'} rows={5} />
          </Field>
        </div>
      )}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function AdminSettingsPage() {
  const { user, loading: authLoading } = useAuth();
  const { settings, refresh: refreshSettings } = useSettings();
  const [, nav] = useLocation();
  const [tab, setTab] = useState("profile");
  const [saving, setSaving] = useState(false);

  // Profile tab state
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [showPw, setShowPw] = useState(false);

  // SEO tab state
  const [seoData, setSeoData] = useState<Record<string,string>>({});
  const [locations, setLocations] = useState<any[]>([]);

  // Layout tab state
  const [layout, setLayout] = useState<Record<string,string>>({});
  const [customPages, setCustomPages] = useState<{ page_name: string; slug_ref: string }[]>([]);

  // Theme tab state
  const [themeColor, setThemeColor] = useState("rose");

  // SEO Files tab state
  const [seoFiles, setSeoFiles] = useState({ sitemap_xml: "", sitemap_html: "", sitemap_mode: "manual", gsc_filename: "", gsc_content: "", gsc_meta: "", robots_txt: "" });
  const [generating, setGenerating] = useState(false);
  const [sitemapStats, setSitemapStats] = useState<{ states: number; cities: number; areas: number; profiles: number; customPages: number; blogPosts: number; total: number } | null>(null);

  // Users tab state
  const [users, setUsers] = useState<any[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);

  useEffect(() => {
    if (!authLoading && (!user || user.role !== "admin")) nav("/login");
  }, [user, authLoading]);

  useEffect(() => {
    if (user?.role !== "admin") return;
    // Load full admin settings
    api.adminGetSettings().then((data: Record<string,string>) => {
      setSeoData(data);
      setLayout({
        header_logo_text:    data.header_logo_text    ?? settings.header_logo_text,
        header_phone:        data.header_phone        ?? settings.header_phone,
        header_announcement: data.header_announcement ?? settings.header_announcement,
        footer_notice: data.footer_notice ?? footerNotice,
        ...Object.fromEntries(["facebook", "instagram", "x", "youtube", "pinterest"].map(network => [`footer_social_${network}`, data[`footer_social_${network}`] ?? ""])),
        footer_about:        data.footer_about        ?? settings.footer_about,
        footer_copyright:    data.footer_copyright    ?? settings.footer_copyright,
        footer_links:        data.footer_links        ?? settings.footer_links,
        footer_contact_email:data.footer_contact_email?? settings.footer_contact_email,
        footer_link_groups: data.footer_link_groups || JSON.stringify(parseFooterGroups("", data.footer_links)),
        footer_logo_url: data.footer_logo_url ?? "",
        footer_bg_color: data.footer_bg_color ?? "#80165d",
        footer_badge_image_url: data.footer_badge_image_url ?? "",
        footer_badge_link_url: data.footer_badge_link_url ?? "",
        footer_badge_alt: data.footer_badge_alt ?? "Restricted to Adults",
        og_image_url:        data.og_image_url        ?? settings.og_image_url,
        site_name:           data.site_name           ?? settings.site_name,
        site_tagline:        data.site_tagline        ?? settings.site_tagline,
        watermark_text:      data.watermark_text      ?? settings.watermark_text,
      });
      setThemeColor(data.theme_color ?? "rose");
    }).catch(() => {});

    setAdminName(user.name || "");
    setAdminEmail(user.email || "");

    api.getLocations().then(setLocations).catch(() => {});
    api.adminGetAllPages()
      .then((pages: any[]) => setCustomPages(pages.filter(page => page.page_type === "custom")))
      .catch(() => {});
    api.adminGetSeoFiles().then((d: any) => setSeoFiles(prev => ({ ...prev, ...d }))).catch(() => {});
    loadUsers();
  }, [user]);

  const loadUsers = () => {
    setUsersLoading(true);
    api.adminGetAllUsers().then(setUsers).catch(() => {}).finally(() => setUsersLoading(false));
  };

  // ── Savers ──
  const saveProfile = async () => {
    if (newPw && newPw !== confirmPw) { toast.error("Passwords do not match"); return; }
    setSaving(true);
    try {
      await api.adminUpdateProfile({ name: adminName, email: adminEmail, password: newPw || undefined, current_password: currentPw });
      toast.success("Profile updated");
      setCurrentPw(""); setNewPw(""); setConfirmPw("");
    } catch (err: any) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const saveSEO = async () => {
    setSaving(true);
    try {
      const seoKeys: Record<string,string> = {};
      Object.entries(seoData).forEach(([k,v]) => { if (k.startsWith("seo_") || k === "site_url") seoKeys[k] = v; });
      await api.adminUpdateSettings(seoKeys);
      refreshSettings();
      toast.success("SEO settings saved");
    } catch (err: any) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const saveLayout = async () => {
    setSaving(true);
    try {
      await api.adminUpdateSettings(layout);
      refreshSettings();
      toast.success("Header & Footer saved");
    } catch (err: any) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const saveTheme = async () => {
    setSaving(true);
    try {
      await api.adminUpdateSettings({ theme_color: themeColor });
      refreshSettings();
      toast.success("Theme saved");
    } catch (err: any) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const [robotsChanged, setRobotsChanged] = useState(false);
  const saveSeoFiles = async () => {
    setSaving(true);
    try {
      const { robots_txt, ...otherFiles } = seoFiles;
      await api.adminSaveSeoFiles(robotsChanged ? { ...otherFiles, robots_txt } : otherFiles);
      setRobotsChanged(false);
      refreshSettings();
      toast.success("SEO files saved and published");
    } catch (err: any) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const generateSitemap = async () => {
    setGenerating(true);
    setSitemapStats(null);
    try {
      const result: any = await api.adminGenerateSitemap();
      setSeoFiles(f => ({ ...f, sitemap_xml: result.sitemap_xml, sitemap_html: result.sitemap_html, sitemap_mode: "auto" }));
      setSitemapStats(result.stats);
      toast.success(`Sitemap generated — ${result.stats.total} URLs`);
    } catch (err: any) { toast.error(err.message); }
    finally { setGenerating(false); }
  };

  const toggleUserStatus = async (u: any) => {
    const newStatus = u.status === "active" ? "paused" : "active";
    try {
      await api.adminUpdateUserStatus(u.id, newStatus);
      toast.success(`User ${newStatus === "paused" ? "paused" : "reactivated"}`);
      loadUsers();
    } catch (err: any) { toast.error(err.message); }
  };

  const deleteUser = async (u: any) => {
    if (!confirm(`Delete ${u.name} (${u.email}) and all their profiles? This cannot be undone.`)) return;
    try {
      await api.adminDeleteUser(u.id);
      toast.success("User deleted");
      loadUsers();
    } catch (err: any) { toast.error(err.message); }
  };

  if (authLoading) return null;

  // Group locations for SEO section
  const states  = [...new Set(locations.map(l => ({ slug: l.state_slug, label: l.state })).filter(x => x.slug).map(x => JSON.stringify(x)))].map(x => JSON.parse(x));
  const cities  = [...new Set(locations.map(l => ({ slug: l.city_slug, label: l.city })).filter(x => x.slug).map(x => JSON.stringify(x)))].map(x => JSON.parse(x));
  const areas   = locations.map(l => ({ slug: l.area_slug, label: `${l.area} (${l.city})` })).filter(x => x.slug);

  const onSeoChange = (k: string, v: string) => setSeoData(prev => ({ ...prev, [k]: v }));
  const footerGroups = parseFooterGroups(layout.footer_link_groups ?? "", layout.footer_links ?? "[]");
  const updateFooterGroups = (groups: FooterLinkGroup[]) => {
    setLayout(current => ({ ...current, footer_link_groups: JSON.stringify(groups) }));
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <h1 className="text-xl font-bold text-gray-900">Settings</h1>
          <p className="text-gray-500 text-sm mt-0.5">Manage SEO, layout, theme, and users</p>
        </div>

        <AdminNav />

        <div className="flex gap-4 flex-col lg:flex-row">
          {/* Left sidebar tabs */}
          <aside className="lg:w-48 flex-shrink-0">
            <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
              {TABS.map(({ id, label, icon: Icon }) => (
                <button key={id} onClick={() => setTab(id)}
                  className={`w-full flex items-center gap-2.5 px-4 py-3 text-sm font-medium text-left transition-colors border-b border-gray-100 last:border-0 ${
                    tab === id
                      ? "bg-rose-50 text-rose-700 font-semibold"
                      : "text-gray-600 hover:bg-gray-50"
                  }`}>
                  <Icon size={15} />
                  {label}
                </button>
              ))}
            </div>
          </aside>

          {/* Right panel */}
          <div className="flex-1 bg-white border border-gray-200 rounded-2xl p-6">

            {/* ── PROFILE TAB ── */}
            {tab === "profile" && (
              <div className="space-y-5">
                <h2 className="font-bold text-gray-900 text-base">My Profile</h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  <Field label="Display Name">
                    <Input value={adminName} onChange={setAdminName} placeholder="Admin Name" />
                  </Field>
                  <Field label="Email Address">
                    <Input value={adminEmail} onChange={setAdminEmail} placeholder="admin@example.com" type="email" />
                  </Field>
                </div>
                <hr className="border-gray-100" />
                <h3 className="font-semibold text-gray-800 text-sm">Change Password</h3>
                <div className="grid sm:grid-cols-3 gap-4">
                  <Field label="Current Password">
                    <div className="relative">
                      <input type={showPw ? "text" : "password"} value={currentPw} onChange={e => setCurrentPw(e.target.value)}
                        placeholder="Current password"
                        className="w-full border border-gray-200 rounded-lg px-3 py-2 pr-9 text-sm focus:outline-none focus:ring-2 focus:ring-rose-300" />
                      <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-2.5 top-2.5 text-gray-400">
                        {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </Field>
                  <Field label="New Password">
                    <Input type="password" value={newPw} onChange={setNewPw} placeholder="New password" />
                  </Field>
                  <Field label="Confirm Password">
                    <Input type="password" value={confirmPw} onChange={setConfirmPw} placeholder="Confirm new password" />
                  </Field>
                </div>
                <div className="flex justify-end">
                  <SaveBtn loading={saving} onClick={saveProfile} />
                </div>
              </div>
            )}

            {/* ── SEO TAB ── */}
            {tab === "seo" && (
              <div className="space-y-5">
                <h2 className="font-bold text-gray-900 text-base">SEO / URL Master</h2>
                <p className="text-sm text-gray-500">Set custom meta titles and descriptions for each page. Profile pages use auto-generated SEO from the user's profile data.</p>

                <div className="space-y-3">
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Canonical Base URL</p>
                  <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 space-y-3">
                    <Field label="Site URL" note="Your production domain (e.g. https://hiferelax.pages.dev). Used as the base for all canonical URLs. Leave blank to use the current browser origin.">
                      <Input
                        value={seoData["site_url"] ?? ""}
                        onChange={(v: string) => onSeoChange("site_url", v)}
                        placeholder="https://yourdomain.com"
                      />
                    </Field>
                    {seoData["site_url"] && (
                      <p className="text-xs text-blue-600">
                        Example canonical: <code className="bg-white px-1 rounded">{seoData["site_url"].replace(/\/$/, "")}/escorts/chennai</code>
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-3">
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Main Pages</p>
                  <SeoRow label="Home Page"      keyPrefix="home"    data={seoData} onChange={onSeoChange} siteUrl={seoData["site_url"]} />
                  <SeoRow label="All Escorts"    keyPrefix="escorts" data={seoData} onChange={onSeoChange} siteUrl={seoData["site_url"]} />
                </div>

                {states.length > 0 && (
                  <div className="space-y-3">
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">States</p>
                    {states.map((s: any) => (
                      <SeoRow key={s.slug} label={`${s.label} (/${s.slug})`} keyPrefix={`state_${s.slug}`} data={seoData} onChange={onSeoChange} siteUrl={seoData["site_url"]} />
                    ))}
                  </div>
                )}

                {cities.length > 0 && (
                  <div className="space-y-3">
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Cities</p>
                    {cities.map((c: any) => (
                      <SeoRow key={c.slug} label={`${c.label} (/escorts/${c.slug})`} keyPrefix={`city_${c.slug}`} data={seoData} onChange={onSeoChange} siteUrl={seoData["site_url"]} />
                    ))}
                  </div>
                )}

                {areas.length > 0 && (
                  <div className="space-y-3">
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Areas</p>
                    {areas.map((a: any) => (
                      <SeoRow key={a.slug} label={`${a.label} (/escorts/${a.slug})`} keyPrefix={`area_${a.slug}`} data={seoData} onChange={onSeoChange} siteUrl={seoData["site_url"]} />
                    ))}
                  </div>
                )}

                <div className="flex justify-end pt-2">
                  <SaveBtn loading={saving} onClick={saveSEO} />
                </div>
              </div>
            )}

            {/* ── SEO FILES TAB ── */}
            {tab === "seofiles" && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-bold text-gray-900 text-base">SEO Files</h2>
                  <p className="text-sm text-gray-500 mt-1">
                    Paste your file contents below. Files are saved to your server and served at the root URL (e.g. <code className="text-xs bg-gray-100 px-1 rounded">/sitemap.xml</code>).
                  </p>
                </div>

                {/* Generate sitemap CTA */}
                <div className="bg-gradient-to-r from-rose-50 to-pink-50 border border-rose-200 rounded-xl p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-gray-900">Auto-generate from live data</p>
                      <p className="text-xs text-gray-500 mt-0.5">Builds both XML and HTML sitemaps from all your active locations and approved profile listings.</p>
                    </div>
                    <button
                      onClick={generateSitemap}
                      disabled={generating}
                      className="flex items-center gap-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors shrink-0"
                    >
                      {generating
                        ? <><Loader2 size={14} className="animate-spin" /> Generating…</>
                        : <><Globe size={14} /> Generate Sitemap</>}
                    </button>
                  </div>
                  {sitemapStats && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {[
                        { label: "States",   count: sitemapStats.states },
                        { label: "Cities",   count: sitemapStats.cities },
                        { label: "Areas",    count: sitemapStats.areas },
                        { label: "Profiles", count: sitemapStats.profiles },
                        { label: "Pages",    count: sitemapStats.customPages },
                        { label: "Blog",     count: sitemapStats.blogPosts },
                        { label: "Total URLs", count: sitemapStats.total, highlight: true },
                      ].map(({ label, count, highlight }) => (
                        <span key={label} className={`text-xs font-medium px-2.5 py-1 rounded-full border ${highlight ? "bg-rose-100 text-rose-700 border-rose-200" : "bg-white text-gray-600 border-gray-200"}`}>
                          {count} {label}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Robots.txt</p>
                  <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label htmlFor="robots-content" className="text-sm font-medium text-gray-700">robots.txt content</label>
                      <a href="/robots.txt" target="_blank" rel="noopener noreferrer" className="text-xs text-rose-600 hover:underline">View /robots.txt</a>
                    </div>
                    <p className="text-xs text-gray-500">Upload robots.txt or paste its contents below, then click Save SEO Files to publish.</p>
                    <label className="block text-sm text-gray-700">Upload robots.txt
                      <input type="file" accept=".txt,text/plain" disabled={saving} className="mt-2 block w-full text-sm" onChange={async event => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (!file) return;
                        if (file.name.toLowerCase() !== "robots.txt" || file.size > 500000) {
                          toast.error("Choose a robots.txt file up to 500 KB"); return;
                        }
                        try {
                          const content = (await file.text()).replace(/^\uFEFF/, "");
                          if (content.includes("\0")) throw new Error("Choose a plain-text robots.txt file");
                          setSeoFiles(value => ({ ...value, robots_txt: content }));
                          setRobotsChanged(true);
                          toast.success("robots.txt loaded. Save SEO Files to publish.");
                        } catch (error) { toast.error(error instanceof Error ? error.message : "Unable to read file"); }
                      }} />
                    </label>
                    <textarea id="robots-content" rows={8} value={seoFiles.robots_txt ?? ""}
                      onChange={event => { setRobotsChanged(true); setSeoFiles(value => ({ ...value, robots_txt: event.target.value })); }}
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-rose-300 bg-white" />
                  </div>
                </div>

                {/* sitemap.xml */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Sitemap XML</p>
                  <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-medium text-gray-700">sitemap.xml content</label>
                      <span className="text-xs text-gray-400 bg-white border border-gray-200 rounded px-2 py-0.5 font-mono">served at /sitemap.xml</span>
                    </div>
                    <p className="text-xs text-gray-400">Auto-generated above and refreshed from current site data, or paste your own. Saved and served at <code>/sitemap.xml</code> on your domain.</p>
                    <textarea
                      rows={8}
                      value={seoFiles.sitemap_xml}
                      onChange={e => setSeoFiles(f => ({ ...f, sitemap_xml: e.target.value, sitemap_mode: "manual" }))}
                      placeholder={`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>https://yourdomain.com/</loc>\n    <priority>1.0</priority>\n  </url>\n</urlset>`}
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-rose-300 bg-white resize-none"
                    />
                  </div>
                </div>

                {/* sitemap.html */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Sitemap HTML</p>
                  <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-medium text-gray-700">sitemap.html content</label>
                      <span className="text-xs text-gray-400 bg-white border border-gray-200 rounded px-2 py-0.5 font-mono">served at /sitemap.html</span>
                    </div>
                    <p className="text-xs text-gray-400">Auto-generated above, or paste your own. Human-readable version of your sitemap.</p>
                    <textarea
                      rows={6}
                      value={seoFiles.sitemap_html}
                      onChange={e => setSeoFiles(f => ({ ...f, sitemap_html: e.target.value, sitemap_mode: "manual" }))}
                      placeholder={`<!DOCTYPE html>\n<html>\n<body>\n  <h1>Sitemap</h1>\n  <ul>\n    <li><a href="/">Home</a></li>\n  </ul>\n</body>\n</html>`}
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-rose-300 bg-white resize-none"
                    />
                  </div>
                </div>

                {/* Google Search Console */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Google Search Console (GSC) Verification</p>
                  <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-4">

                    {/* Method 1: HTML meta tag (recommended) */}
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-gray-600">Method 1 — HTML tag <span className="text-rose-500 ml-1">(Recommended)</span></p>
                      <p className="text-xs text-gray-400">
                        In Google Search Console, choose <strong>HTML tag</strong> verification. Copy the full <code>&lt;meta&gt;</code> tag Google gives you and paste it below.
                      </p>
                      <textarea
                        rows={2}
                        value={seoFiles.gsc_meta}
                        onChange={e => setSeoFiles(f => ({ ...f, gsc_meta: e.target.value }))}
                        placeholder='<meta name="google-site-verification" content="PASTE_YOUR_TOKEN_HERE" />'
                        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-rose-300 bg-white resize-none"
                      />
                      {seoFiles.gsc_meta?.trim() && (
                        <p className="text-xs text-green-600">✓ Meta tag will be injected into every page &lt;head&gt; automatically.</p>
                      )}
                    </div>

                    <hr className="border-gray-200" />

                    {/* Method 2: HTML file upload (legacy) */}
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-gray-600">Method 2 — HTML file upload</p>
                      <p className="text-xs text-gray-400">
                        In Google Search Console, choose <strong>HTML file</strong> verification. Download the file Google provides, then upload it below.
                      </p>
                      <label
                        htmlFor="gsc-file-upload"
                        onDragOver={e => e.preventDefault()}
                        onDrop={e => {
                          e.preventDefault();
                          const file = e.dataTransfer.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = ev => setSeoFiles(f => ({ ...f, gsc_filename: file.name, gsc_content: ev.target?.result as string ?? "" }));
                          reader.readAsText(file);
                        }}
                        className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-rose-200 rounded-xl p-6 cursor-pointer bg-white hover:bg-rose-50 transition-colors"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-rose-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                        </svg>
                        <span className="text-sm font-medium text-gray-600">
                          {seoFiles.gsc_filename ? (
                            <span className="text-rose-600 font-mono">{seoFiles.gsc_filename}</span>
                          ) : (
                            <>Click to upload or drag &amp; drop the HTML file</>
                          )}
                        </span>
                        <span className="text-xs text-gray-400">.html files only</span>
                        <input
                          id="gsc-file-upload"
                          type="file"
                          accept=".html,text/html"
                          className="hidden"
                          onChange={e => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            const reader = new FileReader();
                            reader.onload = ev => setSeoFiles(f => ({ ...f, gsc_filename: file.name, gsc_content: ev.target?.result as string ?? "" }));
                            reader.readAsText(file);
                          }}
                        />
                      </label>
                      {seoFiles.gsc_filename && (
                        <div className="space-y-3">
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-gray-500">Will be served at:</span>
                            <span className="font-mono text-xs text-rose-600 bg-rose-50 border border-rose-100 rounded px-2 py-0.5">/{seoFiles.gsc_filename}</span>
                            <button
                              type="button"
                              onClick={() => setSeoFiles(f => ({ ...f, gsc_filename: "", gsc_content: "" }))}
                              className="ml-auto text-xs text-gray-400 hover:text-red-500 transition-colors"
                            >
                              Remove
                            </button>
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-gray-500 mb-1">File content (auto-filled — edit if needed)</label>
                            <textarea
                              rows={3}
                              value={seoFiles.gsc_content}
                              onChange={e => setSeoFiles(f => ({ ...f, gsc_content: e.target.value }))}
                              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-rose-300 bg-white resize-none"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <SaveBtn loading={saving} onClick={saveSeoFiles} />
                </div>
              </div>
            )}

            {/* ── LAYOUT TAB ── */}
            {tab === "layout" && (
              <div className="space-y-5">
                <h2 className="font-bold text-gray-900 text-base">Header & Footer</h2>

                <div className="space-y-4">
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Site Identity</p>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <Field label="Site Name">
                      <Input value={layout.site_name ?? ""} onChange={(v:string) => setLayout(l => ({...l, site_name: v}))} placeholder="EliteEscorts" />
                    </Field>
                    <Field label="Logo Text (Header)">
                      <Input value={layout.header_logo_text ?? ""} onChange={(v:string) => setLayout(l => ({...l, header_logo_text: v}))} placeholder="EliteEscorts" />
                    </Field>
                  </div>
                  <Field label="Site Tagline" note="Shown on the homepage hero section">
                    <Input value={layout.site_tagline ?? ""} onChange={(v:string) => setLayout(l => ({...l, site_tagline: v}))} placeholder="Find Premium Escort Profiles" />
                  </Field>
                  <Field label="Header Phone Number" note="Shown in the header bar">
                    <Input value={layout.header_phone ?? ""} onChange={(v:string) => setLayout(l => ({...l, header_phone: v}))} placeholder="+91 98765 43210" />
                  </Field>
                  <Field label="Announcement Bar" note="Optional top banner message (leave blank to hide)">
                    <Input value={layout.header_announcement ?? ""} onChange={(v:string) => setLayout(l => ({...l, header_announcement: v}))} placeholder="🔥 New listings added daily — Browse now!" />
                  </Field>
                  <Field label="Default OG / Social Share Image URL">
                    <Input value={layout.og_image_url ?? ""} onChange={(v:string) => setLayout(l => ({...l, og_image_url: v}))} placeholder="https://example.com/og-image.jpg" />
                  </Field>
                  <Field label="Footer Brand Logo URL" note="Paste the full URL or site path for the logo displayed in the footer. Leave blank to use the default footer logo.">
                    <Input value={layout.footer_logo_url ?? ""} onChange={(v:string) => setLayout(l => ({...l, footer_logo_url: v}))} placeholder="/logo-footer.svg or https://example.com/logo.png" />
                  </Field>
                  <Field label="Footer Background Color">
                    <Input type="color" value={layout.footer_bg_color ?? "#80165d"} onChange={(v:string) => setLayout(l => ({...l, footer_bg_color: v}))} />
                  </Field>
                </div>

                <hr className="border-gray-100" />

                <div className="space-y-4">
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Image Uploads</p>
                  <Field label="Watermark Text" note="This text is stamped on all photos uploaded by advertisers. Set to your site name or domain (e.g. EliteEscorts.in). Leave blank to disable watermarks.">
                    <Input value={layout.watermark_text ?? ""} onChange={(v:string) => setLayout(l => ({...l, watermark_text: v}))} placeholder="EliteEscorts.in" />
                  </Field>
                </div>

                <hr className="border-gray-100" />

                <div className="space-y-4">
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Footer</p>
                  <Field label="Footer notice"><Textarea value={layout.footer_notice ?? ""} onChange={(v: string) => setLayout(l => ({ ...l, footer_notice: v }))} rows={3} /></Field>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {["Facebook", "Instagram", "X", "YouTube", "Pinterest"].map(network => {
                      const key = `footer_social_${network.toLowerCase()}`;
                      return <Field key={key} label={`${network} profile URL`}><Input value={layout[key] ?? ""} onChange={(v: string) => setLayout(l => ({ ...l, [key]: v }))} placeholder="https://?" /></Field>;
                    })}
                  </div>
                  <Field label="About Text">
                    <Textarea value={layout.footer_about ?? ""} onChange={(v:string) => setLayout(l => ({...l, footer_about: v}))} placeholder="Brief description of your site" rows={3} />
                  </Field>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <Field label="Contact Email">
                      <Input value={layout.footer_contact_email ?? ""} onChange={(v:string) => setLayout(l => ({...l, footer_contact_email: v}))} placeholder="support@example.com" />
                    </Field>
                    <Field label="Copyright Text">
                      <Input value={layout.footer_copyright ?? ""} onChange={(v:string) => setLayout(l => ({...l, footer_copyright: v}))} placeholder="© 2025 EliteEscorts" />
                    </Field>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <Field label="Footer Badge Image URL" note="Optional small logo/badge shown below the last link group.">
                      <Input value={layout.footer_badge_image_url ?? ""} onChange={(v:string) => setLayout(l => ({...l, footer_badge_image_url: v}))} placeholder="/rta-badge.png or https://example.com/badge.png" />
                    </Field>
                    <Field label="Footer Badge Link URL">
                      <Input value={layout.footer_badge_link_url ?? ""} onChange={(v:string) => setLayout(l => ({...l, footer_badge_link_url: v}))} placeholder="https://example.com/" />
                    </Field>
                    <Field label="Footer Badge Alt Text">
                      <Input value={layout.footer_badge_alt ?? ""} onChange={(v:string) => setLayout(l => ({...l, footer_badge_alt: v}))} placeholder="Restricted to Adults" />
                    </Field>
                  </div>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-gray-700">Footer Link Groups</p>
                        <p className="text-xs text-gray-400">Manage column headings and links. Create pages in Page SEO Content, then add them to a group here.</p>
                      </div>
                      <button type="button" className="text-sm font-semibold text-rose-700" onClick={() => updateFooterGroups([...footerGroups.filter(group => group.links.length), ...starterFooterGroups.filter(starter => !footerGroups.some(group => group.links.length && group.heading === starter.heading))])}>Add starter columns</button>
                      <button type="button" onClick={() => updateFooterGroups([...footerGroups, { heading: "NEW LINKS", links: [] }])}
                        className="shrink-0 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50">
                        Add Group
                      </button>
                    </div>
                    {footerGroups.map((group, groupIndex) => (
                      <div key={groupIndex} className="space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-4">
                        <div className="flex items-center gap-2">
                          <Input value={group.heading} onChange={(heading: string) => updateFooterGroups(footerGroups.map((item, index) => index === groupIndex ? { ...item, heading } : item))} placeholder="Column heading" />
                          <button type="button" aria-label={`Remove ${group.heading} footer group`} onClick={() => updateFooterGroups(footerGroups.filter((_, index) => index !== groupIndex))}
                            className="rounded-lg p-2 text-gray-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={16} /></button>
                        </div>
                        {group.links.map((link, linkIndex) => (
                          <div key={linkIndex} className="grid grid-cols-[1fr_1fr_auto] gap-2">
                            <Input value={link.label} onChange={(label: string) => updateFooterGroups(footerGroups.map((item, index) => index === groupIndex ? { ...item, links: item.links.map((entry, i) => i === linkIndex ? { ...entry, label } : entry) } : item))} placeholder="Link label" />
                            <Input value={link.href} onChange={(href: string) => updateFooterGroups(footerGroups.map((item, index) => index === groupIndex ? { ...item, links: item.links.map((entry, i) => i === linkIndex ? { ...entry, href } : entry) } : item))} placeholder="/page-url or https://…" />
                            <button type="button" aria-label={`Remove ${link.label} footer link`} onClick={() => updateFooterGroups(footerGroups.map((item, index) => index === groupIndex ? { ...item, links: item.links.filter((_, i) => i !== linkIndex) } : item))}
                              className="rounded-lg p-2 text-gray-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={16} /></button>
                          </div>
                        ))}
                        <div className="flex flex-wrap gap-2">
                          <button type="button" onClick={() => updateFooterGroups(footerGroups.map((item, index) => index === groupIndex ? { ...item, links: [...item.links, { label: "", href: "" }] } : item))}
                            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-600 hover:border-rose-300">
                            Add Link
                          </button>
                          {customPages.length > 0 && (
                            <select defaultValue="" aria-label={`Add a created page to ${group.heading}`} onChange={event => {
                              const page = customPages.find(item => item.slug_ref === event.target.value);
                              if (!page) return;
                              updateFooterGroups(footerGroups.map((item, index) => index === groupIndex ? {
                                ...item,
                                links: [...item.links, { label: page.page_name, href: `/pages/${page.slug_ref}` }],
                              } : item));
                              event.target.value = "";
                            }} className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-600">
                              <option value="">Add created page…</option>
                              {customPages.map(page => <option key={page.slug_ref} value={page.slug_ref}>{page.page_name}</option>)}
                            </select>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <SaveBtn loading={saving} onClick={saveLayout} />
                </div>
              </div>
            )}

            {/* ── THEME TAB ── */}
            {tab === "theme" && (
              <div className="space-y-5">
                <h2 className="font-bold text-gray-900 text-base">Theme Color</h2>
                <p className="text-sm text-gray-500">Choose the primary color for buttons, links, and accents across the site.</p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {Object.entries(THEME_COLORS).map(([name, hex]) => (
                    <button key={name} onClick={() => setThemeColor(name)}
                      className={`flex items-center gap-3 p-3 rounded-xl border-2 transition-all ${
                        themeColor === name ? "border-gray-900 shadow-md" : "border-gray-200 hover:border-gray-300"
                      }`}>
                      <div className="w-8 h-8 rounded-full flex-shrink-0 shadow-sm" style={{ backgroundColor: hex }} />
                      <div className="text-left">
                        <div className="text-sm font-semibold text-gray-900 capitalize">{name}</div>
                        <div className="text-xs text-gray-400">{hex}</div>
                      </div>
                    </button>
                  ))}
                </div>

                <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
                  <p className="text-sm font-medium text-gray-700 mb-3">Preview</p>
                  <div className="flex flex-wrap gap-3 items-center">
                    <button className="px-4 py-2 rounded-lg text-white text-sm font-bold shadow"
                      style={{ backgroundColor: THEME_COLORS[themeColor] }}>
                      Primary Button
                    </button>
                    <span className="text-sm font-medium" style={{ color: THEME_COLORS[themeColor] }}>
                      Link Color
                    </span>
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center"
                      style={{ backgroundColor: THEME_COLORS[themeColor] + "20" }}>
                      <div className="w-4 h-4 rounded" style={{ backgroundColor: THEME_COLORS[themeColor] }} />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <SaveBtn loading={saving} onClick={saveTheme} />
                </div>
              </div>
            )}

            {/* ── USERS TAB ── */}
            {tab === "users" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-gray-900 text-base">Registered Users</h2>
                  <span className="text-xs bg-gray-100 text-gray-600 px-2.5 py-1 rounded-full font-medium">{users.length} total</span>
                </div>

                {usersLoading ? (
                  <div className="flex items-center justify-center py-16">
                    <Loader2 size={24} className="animate-spin text-rose-400" />
                  </div>
                ) : users.length === 0 ? (
                  <p className="text-sm text-gray-400 text-center py-10">No users registered yet</p>
                ) : (
                  <div className="space-y-2">
                    {users.map((u: any) => (
                      <div key={u.id}
                        className={`flex items-center gap-3 p-3 border rounded-xl transition-all ${
                          u.status === "paused" ? "bg-gray-50 border-gray-200 opacity-70" : "bg-white border-gray-200"
                        }`}>
                        <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 font-bold text-white text-sm"
                          style={{ backgroundColor: u.role === "admin" ? "#e11d48" : "#6b7280" }}>
                          {u.name?.[0]?.toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold text-gray-900">{u.name}</span>
                            {u.role === "admin" && <span className="text-[10px] bg-rose-100 text-rose-700 px-1.5 py-0.5 rounded font-bold">ADMIN</span>}
                            <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${u.status === "paused" ? "bg-yellow-100 text-yellow-700" : "bg-green-100 text-green-700"}`}>
                              {u.status === "paused" ? "PAUSED" : "ACTIVE"}
                            </span>
                          </div>
                          <div className="text-xs text-gray-500 mt-0.5">{u.email} · {u.profile_count} listing{u.profile_count !== 1 ? "s" : ""}</div>
                        </div>
                        <div className="text-xs text-gray-400 hidden sm:block flex-shrink-0">
                          {new Date(u.created_at).toLocaleDateString()}
                        </div>
                        {u.role !== "admin" && (
                          <div className="flex items-center gap-1 flex-shrink-0">
                            <button onClick={() => toggleUserStatus(u)} title={u.status === "paused" ? "Reactivate" : "Pause"}
                              className={`p-1.5 rounded-lg transition-colors ${u.status === "paused" ? "text-green-600 hover:bg-green-50" : "text-yellow-600 hover:bg-yellow-50"}`}>
                              {u.status === "paused" ? <PlayCircle size={16} /> : <PauseCircle size={16} />}
                            </button>
                            <button onClick={() => deleteUser(u)} title="Delete user"
                              className="p-1.5 rounded-lg text-red-400 hover:text-red-600 hover:bg-red-50 transition-colors">
                              <Trash2 size={15} />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
