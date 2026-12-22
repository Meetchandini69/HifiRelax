import { useEffect, useState } from "react";
import { useSettings } from "@/contexts/SettingsContext";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import BlogCards from "@/components/BlogCards";
import { api } from "@/lib/api";
import type { BlogSummary } from "@/lib/blog";
import { Link } from "wouter";
import { blogDate } from "@/lib/blog";
import "./BlogPage.css";
import { useSEO } from "@/hooks/useSEO";

export default function BlogPage() {
  const { settings } = useSettings();
  const [posts, setPosts] = useState<BlogSummary[]>([]);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useSEO({ title: "Health, Lifestyle & Relationships Blog", description: "Articles about wellbeing, everyday lifestyle and building stronger relationships.", canonicalPath: "/blog", seoKey: "blog" });
  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    api.getBlogPosts(12, offset).then(data => {
      if (active) { setPosts(data.posts); setHasMore(data.hasMore); }
    }).catch(() => { if (active) setError("Unable to load articles. Please try again."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [offset, retry]);
  const [lead, ...remaining] = posts;
  return <div className="journal-page min-h-screen"><Navbar />
    <main className="journal-main">
      <header className="journal-heading">
        <h1>{settings.blog_heading}</h1>
        {settings.blog_intro && <p>{settings.blog_intro}</p>}
      </header>
      {loading ? <p role="status">Loading articles…</p> : error ? <div role="alert"><p>{error}</p><button onClick={() => setRetry(value => value + 1)} className="mt-3 text-rose-600">Try again</button></div> :
        lead ? <>
          <article className="journal-lead">
            <Link href={`/blog/${lead.slug}`} className="journal-story">
              {lead.cover_image_url && <div className="journal-cover"><img src={lead.cover_image_url} alt="" /></div>}
              <div className="journal-copy">
                <div className="journal-meta">
                  <span>{lead.category}</span>
                  {lead.published_at && <time dateTime={lead.published_at}>{blogDate(lead.published_at)}</time>}
                </div>
                <h2>{lead.title}</h2>
                {lead.excerpt && <p>{lead.excerpt}</p>}
                <span className="journal-read">Read article</span>
              </div>
            </Link>
          </article>
          {remaining.length > 0 && <div className="journal-more"><BlogCards posts={remaining} /></div>}
        </> : <p className="rounded-xl border bg-white p-8 text-gray-600">No articles published yet. Check back soon.</p>}
      <div className="mt-8 flex justify-between gap-4">
        {offset > 0 && <button disabled={loading} onClick={() => setOffset(value => Math.max(0, value - 12))} className="rounded-lg border bg-white px-4 py-2 disabled:opacity-50">Previous</button>}
        {!error && hasMore && <button disabled={loading} onClick={() => setOffset(value => value + 12)} className="ml-auto rounded-lg border bg-white px-4 py-2 disabled:opacity-50">Next</button>}
      </div>
    </main><Footer />
  </div>;
}
