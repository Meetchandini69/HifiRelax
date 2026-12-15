import { useEffect, useState } from "react";
import { Link } from "wouter";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import {
  FileText, Plus, Trash2, Save, ChevronDown, ChevronUp,
  Globe, MapPin, Building2, LayoutGrid, Search, CheckCircle, Circle,
  X, Edit3, HelpCircle
} from "lucide-react";
import RichTextEditor from "@/components/RichTextEditor";
import { sanitizeBlogHtml } from "@/lib/blogHtml";

interface Page {
  page_key: string;
  page_type: string;
  page_name: string;
  slug_ref: string;
  has_content: boolean;
  content_heading: string | null;
  faq_count: number;
}

interface FAQ { q: string; a: string; }
export interface ContentSection {
  id: string;
  heading: string;
  heading_level: "h3" | "h4" | "h5";
  placement: "top" | "sidebar" | "bottom";
  content_html: string;
}

function newContentSection(): ContentSection {
  return { id: crypto.randomUUID(), heading: "", heading_level: "h3", placement: "bottom", content_html: "" };
}

interface EditState {
  page_key: string;
  page_type: string;
  page_name: string;
  slug_ref: string;
  content_heading: string;
  content_html: string;
  content_sections: ContentSection[];
  meta_title: string;
  meta_description: string;
  faq_json: FAQ[];
  featured_profile_ids: number[];
  featured_profile_count: number;
  id?: number;
}

const TYPE_ICONS: Record<string, any> = {
  listings: LayoutGrid,
  state: Globe,
  city: Building2,
  area: MapPin,
  custom: FileText,
};

const TYPE_LABELS: Record<string, string> = {
  listings: "Country directory",
  state: "State",
  city: "District / city",
  area: "Local area",
  custom: "Custom Page",
};

const TYPE_COLORS: Record<string, string> = {
  listings: "bg-purple-100 text-purple-700",
  state: "bg-blue-100 text-blue-700",
  city: "bg-green-100 text-green-700",
  area: "bg-rose-100 text-rose-700",
};

function TypeBadge({ type }: { type: string }) {
  const Icon = TYPE_ICONS[type] || MapPin;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${TYPE_COLORS[type] || "bg-gray-100 text-gray-600"}`}>
      <Icon size={10} /> {TYPE_LABELS[type] || type}
    </span>
  );
}

function FAQEditor({ faq, onChange }: { faq: FAQ[]; onChange: (f: FAQ[]) => void }) {
  const add = () => onChange([...faq, { q: "", a: "" }]);
  const remove = (i: number) => onChange(faq.filter((_, j) => j !== i));
  const update = (i: number, field: "q" | "a", val: string) =>
    onChange(faq.map((item, j) => j === i ? { ...item, [field]: val } : item));

  return (
    <div className="space-y-3">
      {faq.map((item, i) => (
        <div key={i} className="border border-gray-200 rounded-xl p-4 space-y-2 bg-gray-50">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">FAQ #{i + 1}</span>
            <button onClick={() => remove(i)} className="text-gray-400 hover:text-red-500 transition-colors">
              <Trash2 size={14} />
            </button>
          </div>
          <input
            value={item.q}
            onChange={e => update(i, "q", e.target.value)}
            placeholder="Question…"
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500 bg-white"
          />
          <textarea
            value={item.a}
            onChange={e => update(i, "a", e.target.value)}
            placeholder="Answer…"
            rows={3}
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500 bg-white resize-none"
          />
        </div>
      ))}
      <button
        onClick={add}
        className="flex items-center gap-2 text-sm text-rose-600 hover:text-rose-700 font-semibold border-2 border-dashed border-rose-200 hover:border-rose-400 rounded-xl px-4 py-2.5 w-full justify-center transition-colors"
      >
        <Plus size={14} /> Add FAQ Item
      </button>
    </div>
  );
}

function ContentSectionsEditor({
  allowSidebar,
  sections,
  onChange,
}: {
  allowSidebar: boolean;
  sections: ContentSection[];
  onChange: (sections: ContentSection[]) => void;
}) {
  const [htmlMode, setHtmlMode] = useState<Record<string, boolean>>({});
  const add = () => onChange([
    ...sections,
    newContentSection(),
  ]);
  const remove = (index: number) => onChange(sections.filter((_, i) => i !== index));
  const update = (index: number, patch: Partial<ContentSection>) =>
    onChange(sections.map((section, i) => i === index ? { ...section, ...patch } : section));

  return (
    <div className="space-y-4">
      {sections.map((section, index) => (
        <div key={section.id} className="rounded-xl border border-gray-200 bg-gray-50 p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
              Section {index + 1} {section.heading && `/ ${section.heading}`}
            </span>
            <div className="ml-auto flex gap-2">
              {[-1, 1].map(offset => <button type="button" key={offset} disabled={!sections[index + offset]}
                aria-label={`Move section ${index + 1} ${offset < 0 ? "up" : "down"}`}
                className="px-2 text-sm disabled:opacity-30" onClick={() => {
                  const next = [...sections];
                  [next[index], next[index + offset]] = [next[index + offset], next[index]];
                  onChange(next);
                }}>{offset < 0 ? "Up" : "Down"}</button>)}
            </div>
            <button
              type="button"
              onClick={() => remove(index)}
              className="text-gray-400 transition-colors hover:text-red-500"
              aria-label={`Remove content section ${index + 1}`}
            >
              <Trash2 size={14} />
            </button>
          </div>
          <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_120px_120px]">
            <input
              value={section.heading}
              onChange={event => update(index, { heading: event.target.value })}
              aria-label={`Section ${index + 1} heading`} placeholder="Heading shown in quick navigation"
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
            <select
              value={section.heading_level}
              onChange={event => update(index, { heading_level: event.target.value as ContentSection["heading_level"] })}
              className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
              aria-label={`Heading level for section ${index + 1}`}
            >
              <option value="h3">H3 heading</option>
              <option value="h4">H4 heading</option>
              <option value="h5">H5 heading</option>
            </select>
            <select
              value={section.placement || "bottom"}
              onChange={event => update(index, { placement: event.target.value as ContentSection["placement"] })}
              className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
              aria-label={`Display position for section ${index + 1}`}
            >
              <option value="bottom">Bottom</option>
              <option value="top">Top</option>
              {allowSidebar && <option value="sidebar">Right sidebar</option>}
            </select>
          </div>
          <div className="mb-2 flex gap-2" role="group" aria-label={`Editor mode for content section ${index + 1}`}>
            <button type="button" aria-pressed={!htmlMode[section.id]} onClick={() => {
              if (htmlMode[section.id]) update(index, { content_html: sanitizeBlogHtml(section.content_html) });
              setHtmlMode(current => ({ ...current, [section.id]: false }));
            }}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${!htmlMode[section.id] ? "border-rose-500 bg-rose-50 text-rose-700" : "border-gray-200 text-gray-600"}`}>
              Visual editor
            </button>
            <button type="button" aria-pressed={!!htmlMode[section.id]} onClick={() => setHtmlMode(current => ({ ...current, [section.id]: true }))}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${htmlMode[section.id] ? "border-rose-500 bg-rose-50 text-rose-700" : "border-gray-200 text-gray-600"}`}>
              HTML source
            </button>
          </div>
          {htmlMode[section.id] ? (
            <textarea aria-label={`HTML source for content section ${index + 1}`} rows={10} value={section.content_html}
              onChange={event => update(index, { content_html: event.target.value })}
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-rose-500" />
          ) : (
            <RichTextEditor
              value={section.content_html}
              onChange={content_html => update(index, { content_html })}
              placeholder="Write this section’s content…"
              minHeight="150px"
            />
          )}
        </div>
      ))}
      <button
        type="button"
        onClick={add}
        className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-600 transition-colors hover:border-rose-400 hover:text-rose-700"
      >
        <Plus size={14} /> Add Section
      </button>
    </div>
  );
}

function PageEditor({
  initial,
  onSave,
  onClose,
}: {
  initial: EditState;
  onSave: () => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState<EditState>({ ...initial });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [stateProfiles, setStateProfiles] = useState<any[]>([]);

  useEffect(() => {
    if (form.page_type !== "state" || !form.slug_ref) return;
    api.adminGetProfiles({ status: "approved", state_slug: form.slug_ref, limit: "1000" })
      .then(data => setStateProfiles(data.profiles || []))
      .catch(() => setStateProfiles([]));
  }, [form.page_type, form.slug_ref]);

  const set = (k: keyof EditState, v: any) => setForm(f => ({ ...f, [k]: v }));

  const save = async () => {
    setSaving(true);
    try {
      await api.adminUpsertPageContent({
        page_key: form.page_key,
        page_type: form.page_type,
        page_name: form.page_name,
        slug_ref: form.slug_ref,
        content_heading: form.content_heading,
        content_html: form.content_sections.map(section => section.content_html).join(""),
        content_sections: form.content_sections,
        meta_title: form.meta_title,
        meta_description: form.meta_description,
        faq_json: form.faq_json,
        featured_profile_ids: form.featured_profile_ids,
        featured_profile_count: form.featured_profile_count,
      });
      setSaved(true);
      setTimeout(() => { setSaved(false); onSave(); }, 800);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center overflow-y-auto py-8 px-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <TypeBadge type={form.page_type} />
              <span className="text-xs text-gray-400 font-mono">{form.page_key}</span>
            </div>
            <h2 className="text-base font-bold text-gray-900">{form.page_name}</h2>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center">
            <X size={16} className="text-gray-600" />
          </button>
        </div>

        <div className="px-6 py-6 space-y-6">
          {form.page_type === "state" && (
            <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-4">
              <div className="flex items-start justify-between gap-4 mb-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600">
                    Featured Profiles on State Page
                  </label>
                  <p className="mt-1 text-xs text-gray-500">Choose approved profiles and change the display count whenever needed.</p>
                </div>
                <input
                  type="number"
                  min="0"
                  max={form.featured_profile_ids.length}
                  value={form.featured_profile_count}
                  onChange={event => set("featured_profile_count", Math.max(0, Number(event.target.value) || 0))}
                  className="w-20 rounded-lg border border-gray-200 bg-white px-2 py-2 text-sm text-center focus:outline-none focus:ring-2 focus:ring-blue-500"
                  aria-label="Number of featured profiles"
                />
              </div>
              {stateProfiles.length === 0 ? (
                <p className="rounded-lg bg-white px-3 py-3 text-xs text-gray-500">No approved profiles are available for this state.</p>
              ) : (
                <div className="max-h-64 space-y-2 overflow-y-auto">
                  {stateProfiles.map(profile => {
                    const checked = form.featured_profile_ids.includes(profile.id);
                    return (
                      <label key={profile.id} className="flex cursor-pointer items-center gap-3 rounded-lg bg-white px-3 py-2 text-sm hover:bg-blue-50">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => set("featured_profile_ids", checked
                            ? form.featured_profile_ids.filter(id => id !== profile.id)
                            : [...form.featured_profile_ids, profile.id])}
                          className="h-4 w-4 accent-blue-600"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium text-gray-800">{profile.title || profile.name}</span>
                          <span className="block text-xs text-gray-500">{profile.area}, {profile.city}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Content heading */}
          {form.page_type === "custom" && (
            <section className="space-y-4 rounded-xl border border-blue-100 bg-blue-50/50 p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-600">Search metadata</h3>
              <label className="block text-sm font-medium text-gray-700">Meta title
                <input maxLength={300} value={form.meta_title} onChange={event => set("meta_title", event.target.value)}
                  placeholder={form.page_name} className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm" />
                <span className="text-xs font-normal text-gray-500">Leave blank to use the page title.</span>
              </label>
              <label className="block text-sm font-medium text-gray-700">Meta description
                <textarea maxLength={500} rows={3} value={form.meta_description} onChange={event => set("meta_description", event.target.value)}
                  placeholder="A short summary for search results" className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm" />
              </label>
            </section>
          )}

          {/* Content heading */}
          <div>
            <label htmlFor="directory-page-heading" className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
              Page heading (H1, optional)
            </label>
            <input
              id="directory-page-heading"
              value={form.content_heading}
              onChange={e => set("content_heading", e.target.value)}
              placeholder="e.g. Escorts in Coimbatore — Premium Verified Profiles"
              className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          {/* Content sections */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-500">
              Guide sections and quick navigation ({form.content_sections.length})
            </label>
            {form.page_type !== "custom" && <p className="mb-3 text-sm text-gray-600">Choose Top to display rich text below the page heading and above the listings. Leave the section heading blank for a paragraph-only introduction.</p>}
            {["area", "city", "state"].includes(form.page_type) && <p className="mb-3 text-sm text-gray-600">
              Without a Top section, the page uses its automatic location introduction. In a Top section, use <code>{"{{state}}, {{profileCount}}"}</code>
              {form.page_type !== "state" && <code>{", {{city}}"}</code>}
              {form.page_type === "area" && <code>{", {{area}}, {{verifiedCount}}, {{services}}, {{minPrice}}, {{maxPrice}}"}</code>}.
            </p>}
            {form.page_key === "area_gandhipuram" && <p className="mb-3 text-sm text-gray-600">Bottom sections here also supply the guide for other Coimbatore areas without their own Bottom content. Gandhipuram in the text and links to its area page adapt to each locality. Use shared descriptions that apply across Coimbatore.</p>}
            <ContentSectionsEditor
              allowSidebar={form.page_type !== "custom"}
              sections={form.content_sections}
              onChange={content_sections => set("content_sections", content_sections)}
            />
            <p className="mt-1 text-xs text-gray-400">For directory pages, choose Bottom and enter a heading and body for each quick navigation point. Points appear in section order. Choose Right sidebar for a separate sidebar block.</p>
          </div>

          {/* FAQs */}
          <div>
            <label className="flex items-center gap-2 text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
              <HelpCircle size={14} className="text-amber-500" />
              FAQ Items ({form.faq_json.length})
            </label>
            <FAQEditor faq={form.faq_json} onChange={f => set("faq_json", f)} />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-5 border-t border-gray-100 bg-gray-50 rounded-b-2xl">
          <button onClick={onClose} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900 transition-colors">
            Cancel
          </button>
          <button
            onClick={save}
            disabled={saving}
            className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold text-white transition-colors ${saved ? "bg-green-600" : "bg-rose-600 hover:bg-rose-700"}`}
          >
            {saved ? <><CheckCircle size={15} /> Saved!</> : saving ? "Saving…" : <><Save size={15} /> Save Content</>}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminPageContentPage() {
  const { user } = useAuth();
  const [pages, setPages] = useState<Page[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [editing, setEditing] = useState<EditState | null>(null);
  const [showCreatePage, setShowCreatePage] = useState(false);
  const [newPageName, setNewPageName] = useState("");
  const [newPageSlug, setNewPageSlug] = useState("");
  const [creatingPage, setCreatingPage] = useState(false);

  const load = async () => {
    setLoading(true);
    const data = await api.adminGetAllPages().catch(() => []);
    setPages(data);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  if (!user || user.role !== "admin") {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-gray-500">Access denied.</p>
      </div>
    );
  }

  const openEditor = async (p: Page) => {
    // load existing content if any
    const existing = await api.getPageContent(p.page_key).catch(() => null);
    setEditing({
      page_key: p.page_key,
      page_type: p.page_type,
      page_name: p.page_name,
      slug_ref: p.slug_ref,
      content_heading: existing?.content_heading || "",
      meta_title: existing?.meta_title || "",
      meta_description: existing?.meta_description || "",
      content_html: existing?.content_html || "",
      content_sections: existing?.content_sections?.length
        ? existing.content_sections.map((section: ContentSection) => ({ ...section, placement: section.placement || "bottom" }))
        : existing?.content_html
          ? [{ id: crypto.randomUUID(), heading: "", heading_level: "h3", placement: "bottom", content_html: existing.content_html }]
          : [newContentSection()],
      faq_json: existing?.faq_json || [],
      featured_profile_ids: (existing?.featured_profile_ids || []).map(Number).filter(Boolean),
      featured_profile_count: Number(existing?.featured_profile_count) || 0,
      id: existing?.id,
    });
  };

  const createCustomPage = async () => {
    const title = newPageName.trim();
    const slug = newPageSlug.trim().toLowerCase();
    if (!title || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return;
    const pageKey = `custom_${slug}`;
    if (pages.some(page => page.page_key === pageKey)) {
      window.alert("A page with this URL already exists.");
      return;
    }

    setCreatingPage(true);
    try {
      await api.adminUpsertPageContent({
        page_key: pageKey,
        page_type: "custom",
        page_name: title,
        slug_ref: slug,
        content_heading: title,
        content_html: "",
        content_sections: [],
        faq_json: [],
      });
      setShowCreatePage(false);
      setNewPageName("");
      setNewPageSlug("");
      await load();
      await openEditor({
        page_key: pageKey,
        page_type: "custom",
        page_name: title,
        slug_ref: slug,
        has_content: true,
        content_heading: title,
        faq_count: 0,
      });
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Unable to create page.");
    } finally {
      setCreatingPage(false);
    }
  };

  const filtered = pages.filter(p => {
    const matchType = typeFilter === "all" || p.page_type === typeFilter;
    const matchSearch = !search || p.page_name.toLowerCase().includes(search.toLowerCase()) || p.page_key.toLowerCase().includes(search.toLowerCase());
    return matchType && matchSearch;
  });

  const stats = {
    total: pages.length,
    withContent: pages.filter(p => p.has_content).length,
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {editing && (
        <PageEditor
          initial={editing}
          onSave={() => { load(); setEditing(null); }}
          onClose={() => setEditing(null)}
        />
      )}

      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-5">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/admin" className="text-gray-400 hover:text-gray-600 text-sm">← Admin</Link>
            <div>
              <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                <FileText size={20} className="text-rose-600" /> Page SEO Content
              </h1>
              <p className="text-xs text-gray-500 mt-0.5">Add content & FAQs to every page for better Google rankings</p>
            </div>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span className="text-gray-500"><strong className="text-gray-900">{stats.withContent}</strong> / {stats.total} pages with content</span>
            <button onClick={() => setShowCreatePage(value => !value)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700">
              <Plus size={14} /> Create Page
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-6 space-y-4">
        {showCreatePage && (
          <div className="rounded-xl border border-rose-200 bg-white p-5">
            <h2 className="text-sm font-bold text-gray-900">Create a custom page</h2>
            <p className="mt-1 text-xs text-gray-500">For example, create a privacy policy at <code>/pages/privacy-policy</code>, then add it to a footer group in Settings.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              <label className="text-xs font-medium text-gray-600">
                Page title
                <input value={newPageName} onChange={event => {
                  const title = event.target.value;
                  setNewPageName(title);
                  setNewPageSlug(current => current || title.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
                }} placeholder="Privacy Policy" className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm" />
              </label>
              <label className="text-xs font-medium text-gray-600">
                URL slug
                <input value={newPageSlug} onChange={event => setNewPageSlug(event.target.value.toLowerCase())} placeholder="privacy-policy" className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm" />
              </label>
              <button disabled={creatingPage || !newPageName.trim() || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(newPageSlug)}
                onClick={createCustomPage} className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                {creatingPage ? "Creating…" : "Create and Edit"}
              </button>
            </div>
            <p className="mt-2 text-xs text-gray-400">Use lowercase letters, numbers, and hyphens in the URL slug.</p>
          </div>
        )}
        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-2.5 text-gray-400" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search pages…"
              className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-rose-500 bg-white"
            />
          </div>
          <div className="flex gap-2 flex-wrap">
            {["all", "listings", "state", "city", "area", "custom"].map(t => (
              <button
                key={t}
                onClick={() => setTypeFilter(t)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors capitalize ${
                  typeFilter === t
                    ? "bg-rose-600 text-white border-rose-600"
                    : "bg-white text-gray-600 border-gray-200 hover:border-rose-300"
                }`}
              >
                {t === "all" ? "All Types" : TYPE_LABELS[t]}
              </button>
            ))}
          </div>
        </div>

        {/* Progress bar */}
        <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-gray-600">Content Coverage</span>
            <span className="text-xs text-gray-500">{Math.round((stats.withContent / stats.total) * 100) || 0}%</span>
          </div>
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-rose-500 rounded-full transition-all"
              style={{ width: `${(stats.withContent / stats.total) * 100 || 0}%` }}
            />
          </div>
          <p className="text-xs text-gray-400 mt-2">Add content + FAQs to all pages to maximize SEO coverage</p>
        </div>

        {/* Page list */}
        {loading ? (
          <div className="text-center py-16 text-gray-400">Loading pages…</div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Page</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider hidden sm:table-cell">Type</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider hidden md:table-cell">FAQs</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map(p => (
                  <tr key={p.page_key} className="hover:bg-gray-50 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-gray-900 text-sm">{p.page_name}</div>
                      <div className="text-xs text-gray-400 font-mono mt-0.5">{p.page_key}</div>
                      {p.content_heading && (
                        <div className="text-xs text-gray-500 mt-0.5 truncate max-w-xs">{p.content_heading}</div>
                      )}
                    </td>
                    <td className="px-5 py-3.5 hidden sm:table-cell">
                      <TypeBadge type={p.page_type} />
                    </td>
                    <td className="px-5 py-3.5 hidden md:table-cell">
                      <span className={`text-xs font-semibold ${p.faq_count > 0 ? "text-green-600" : "text-gray-400"}`}>
                        {p.faq_count > 0 ? `${p.faq_count} FAQs` : "—"}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      {p.has_content ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-700 bg-green-50 px-2 py-0.5 rounded-full">
                          <CheckCircle size={11} /> Has Content
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                          <Circle size={11} /> Empty
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        onClick={() => openEditor(p)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 rounded-lg transition-colors"
                      >
                        <Edit3 size={12} /> {p.has_content ? "Edit" : "Add Content"}
                      </button>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-center py-12 text-gray-400 text-sm">
                      No pages match your filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
