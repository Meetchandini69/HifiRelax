import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, BookOpen, HelpCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface FAQ { q: string; a: string; }
interface ContentSection {
  id?: string;
  heading?: string | null;
  heading_level?: "h3" | "h4" | "h5";
  content_html?: string | null;
  placement?: "top" | "sidebar" | "bottom";
}

interface PageContentSectionProps {
  content_heading?: string | null;
  content_html?: string | null;
  content_sections?: ContentSection[] | null;
  faq_json?: FAQ[] | null;
  locationName?: string;
  headingInHeader?: boolean;
  showContent?: boolean;
  showFAQ?: boolean;
  contentPlacement?: "top" | "sidebar" | "bottom" | "all";
  className?: string;
}

function FAQItem({ q, a }: FAQ) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-gray-50 transition-colors gap-4"
      >
        <span className="font-semibold text-gray-900 text-sm pr-2">{q}</span>
        {open
          ? <ChevronUp size={16} className="text-rose-500 shrink-0" />
          : <ChevronDown size={16} className="text-gray-500 shrink-0" />}
      </button>
      {open && (
        <div className="px-5 pb-5 text-sm text-gray-600 leading-relaxed border-t border-gray-100 pt-3">
          {a}
        </div>
      )}
    </div>
  );
}

export default function PageContentSection({
  content_heading,
  content_html,
  content_sections,
  faq_json,
  locationName,
  headingInHeader = false,
  showContent = true,
  showFAQ = true,
  contentPlacement = "all",
  className,
}: PageContentSectionProps) {
  const hasFAQ = faq_json && faq_json.length > 0;
  const sectionsWithContent = (content_sections || [])
    .filter(section => section.content_html && section.content_html.trim().length > 0);
  const fallbackHtml = content_html && content_html.trim().length > 0
    ? [{ id: "content-html", heading: null, heading_level: "h3" as const, content_html }]
    : [];
  const displaySections = sectionsWithContent.length > 0
    ? sectionsWithContent.filter(section =>
        contentPlacement === "all" || (section.placement || "bottom") === contentPlacement
      )
    : (contentPlacement === "top" || contentPlacement === "sidebar")
      ? []
      : fallbackHtml;
  const pageHeading = content_heading || (locationName ? `About Escorts in ${locationName}` : "About This Page");
  const hasTopSections = sectionsWithContent.some(section => (section.placement || "bottom") === "top");
  const hasContent = displaySections.length > 0;
  const shouldShowContent = showContent && hasContent;
  const shouldShowFAQ = showFAQ && hasFAQ;
  const shouldShowPageHeading = !headingInHeader && !(contentPlacement === "bottom" && hasTopSections);

  const anchor = (index: number) => `guide-${contentPlacement}-${encodeURIComponent(displaySections[index].id || String(index + 1))}`;
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash.startsWith("guide-") && shouldShowContent) document.getElementById(hash)?.scrollIntoView();
  }, [content_sections, shouldShowContent]);
  if (!shouldShowContent && !shouldShowFAQ) return null;

  return (
    <div className={cn("max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16", className)}>
      <div className={cn("bg-white border border-gray-200 rounded-xl p-5", shouldShowContent && shouldShowFAQ && "space-y-10")}>
      {shouldShowContent && (
        <section>
          {shouldShowPageHeading && (
            <div className="flex items-center gap-3 mb-5">
              <div className="w-8 h-8 rounded-lg bg-rose-100 flex items-center justify-center shrink-0">
                <BookOpen size={16} className="text-rose-600" />
              </div>
              <h2 className="text-xl font-bold text-gray-900">
                {pageHeading}
              </h2>
            </div>
          )}
          {contentPlacement === "bottom" && displaySections.some(section => section.heading?.trim()) && (
            <nav aria-label="Quick navigation" className="mb-7 rounded-lg border border-rose-100 bg-rose-50/50 p-5">
              <h2 className="mb-3 text-xs font-bold uppercase tracking-wide text-rose-800">Quick navigation</h2>
              <ol className="grid list-decimal gap-x-10 gap-y-2 pl-5 text-sm text-rose-800 sm:grid-cols-2">
                {displaySections.map((section, index) => section.heading?.trim() && <li key={anchor(index)}>
                  <a href={`#${anchor(index)}`} className="hover:underline">{section.heading}</a></li>)}
              </ol>
            </nav>
          )}
          <div className="space-y-5">
            {displaySections.map((section, index) => {
              const Heading = section.heading_level || "h3";
              const isDuplicatePageHeading = !!section.heading && section.heading.trim() === pageHeading.trim();
              return (
                <div key={section.id || index} id={anchor(index)} className="scroll-mt-24">
                  {!isDuplicatePageHeading && section.heading && (
                    <Heading className="mb-3 mt-5 border-l-4 border-rose-700 pl-3 text-xl font-bold text-rose-800 first:mt-0">
                      {section.heading}
                    </Heading>
                  )}
                  <div
                    className="prose prose-sm prose-gray max-w-none text-gray-600 leading-relaxed
                      [&_p]:mb-3 [&_h3]:font-bold [&_h3]:text-gray-800 [&_h3]:mt-5 [&_h3]:mb-2
                      [&_h4]:font-bold [&_h4]:text-gray-800 [&_h4]:mt-4 [&_h4]:mb-2
                      [&_h5]:font-bold [&_h5]:text-gray-800 [&_h5]:mt-3 [&_h5]:mb-2
                      [&_ul]:list-disc [&_ul]:pl-5 [&_li]:mb-1 [&_strong]:text-gray-800
                      [&_a]:text-rose-600 [&_a]:underline [&_a]:hover:text-rose-800"
                    dangerouslySetInnerHTML={{ __html: section.content_html || "" }}
                  />
                </div>
              );
            })}
          </div>
        </section>
      )}

      {shouldShowFAQ && (
        <section>
          <div className="flex items-center gap-3 mb-5">
            <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center shrink-0">
              <HelpCircle size={16} className="text-amber-600" />
            </div>
            <h2 className="text-xl font-bold text-gray-900">
              Frequently Asked Questions
              {locationName ? ` — ${locationName}` : ""}
            </h2>
          </div>
          <div className="space-y-3">
            {faq_json!.map((item, i) => (
              <FAQItem key={i} q={item.q} a={item.a} />
            ))}
          </div>
        </section>
      )}
      </div>
    </div>
  );
}
