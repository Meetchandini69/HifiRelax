import { Link } from "wouter";
import { Mail } from "lucide-react";
import { useSettings } from "@/contexts/SettingsContext";
import { footerGroups, footerNotice } from "../../../../lib/footerContent";

interface FooterLink {
  label: string;
  href: string;
}

interface FooterLinkGroup {
  heading: string;
  links: FooterLink[];
}

function isSafeHref(href: string) {
  return href.startsWith("/") && !href.startsWith("//") ||
    /^(https?:|mailto:|tel:)/i.test(href);
}

export default function Footer() {
  const { settings } = useSettings();
  const logoText   = settings.header_logo_text || settings.site_name || "EliteEscorts";
  const about      = settings.footer_about || "";
  const copyright  = settings.footer_copyright || `© ${new Date().getFullYear()} ${logoText}`;
  const email      = settings.footer_contact_email || "";
  const logoUrl    = settings.footer_logo_url || "/logo-footer.svg";
  const badgeUrl   = settings.footer_badge_image_url || "";
  const badgeAlt   = settings.footer_badge_alt || "Footer badge";
  const footerColor = /^#[0-9a-f]{6}$/i.test(settings.footer_bg_color || "") ? settings.footer_bg_color : "#80165d";

  let linkGroups: FooterLinkGroup[] = footerGroups;
  let hasConfiguredGroups = false;
  try {
    const configured = JSON.parse(settings.footer_link_groups || "null");
    if (Array.isArray(configured)) {
      linkGroups = configured
        .filter(group => group && typeof group.heading === "string" && Array.isArray(group.links))
        .map(group => ({
          heading: group.heading,
          links: group.links.filter((link: FooterLink) =>
            link && typeof link.label === "string" && typeof link.href === "string" && isSafeHref(link.href)
          ),
        }));
      hasConfiguredGroups = true;
    }
  } catch {}
  if (!hasConfiguredGroups) {
    try {
      const legacyLinks = JSON.parse(settings.footer_links || "[]");
      if (Array.isArray(legacyLinks) && legacyLinks.length) {
        linkGroups = [{
          heading: "Quick Links",
          links: legacyLinks.filter((link: FooterLink) =>
            link && typeof link.label === "string" && typeof link.href === "string" && isSafeHref(link.href)
          ),
        }];
      }
    } catch {}
  }

  return (
    <footer className="text-gray-100 mt-16" style={{ backgroundColor: footerColor }}>
      <div className="border-t-4 border-black/10 bg-gradient-to-br from-transparent to-black/35">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4">
            <Link href="/" aria-label={logoText}><img src={logoUrl} alt={logoText} width={160} height={48} loading="lazy" className="h-12 w-auto max-w-44 object-contain object-left" /></Link>
            {about && <p className="max-w-xs text-sm leading-relaxed text-white/90">{about}</p>}
            {email && <a className="inline-flex items-center gap-2 break-all text-sm hover:underline" href={`mailto:${email}`}><Mail size={15} />{email}</a>}
            <div className="flex flex-wrap gap-2">
              {["Facebook", "Instagram", "X", "YouTube", "Pinterest"].map(network => {
                const url = settings[`footer_social_${network.toLowerCase()}`];
                return /^https?:\/\//i.test(url || "") && <a key={network} href={url} className="rounded-full border border-white/40 px-3 py-1 text-xs hover:bg-white/10">{network}</a>;
              })}
            </div>
          </div>
          {linkGroups.map((group, groupIndex) => (
            <div key={`${group.heading}-${groupIndex}`}>
              <h2 className="text-white text-sm font-bold mb-3">{group.heading}</h2>
              <ul className="space-y-2">
                {group.links.map((link, linkIndex) => (
                  <li key={`${link.href}-${linkIndex}`}>
                    {link.href.startsWith("/") ? (
                      <Link href={link.href} className="text-sm text-white/90 hover:text-white transition-colors">{link.label}</Link>
                    ) : (
                      <a href={link.href} className="text-sm text-white/90 hover:text-white transition-colors">{link.label}</a>
                    )}
                  </li>
                ))}
              </ul>
              {groupIndex === linkGroups.length - 1 && badgeUrl && (
                settings.footer_badge_link_url && isSafeHref(settings.footer_badge_link_url) ? (
                  <a href={isSafeHref(settings.footer_badge_link_url) ? settings.footer_badge_link_url : undefined} className="mt-4 inline-block" aria-label={badgeAlt}>
                    <img src={badgeUrl} alt={badgeAlt} className="max-h-14 max-w-36 object-contain" />
                  </a>
                ) : (
                  <span className="mt-4 inline-block">
                    <img src={badgeUrl} alt={badgeAlt} className="max-h-14 max-w-36 object-contain" />
                  </span>
                )
              )}
            </div>
          ))}
        </div>

        {(settings.footer_notice ?? footerNotice) && <p className="mt-8 border-t border-white/20 pt-5 text-sm leading-relaxed text-white/85">{settings.footer_notice ?? footerNotice}</p>}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-white/20 pt-5">
          <p className="text-xs text-white/85">{copyright}</p>
        {/* Compliance badges: adult-content label and copyright/takedown policy */}
        <div className="flex items-center gap-3">
          <a href="https://www.rtalabel.org/?content=parents" target="_blank" rel="noopener noreferrer" aria-label="RTA - Restricted To Adults">
            <img src="/rta-badge.svg" alt="RTA - Restricted To Adults" width={88} height={31} loading="lazy" />
          </a>
          <Link href="/pages/dmca-policy" aria-label="DMCA Policy">
            <img src="/dmca-badge.svg" alt="DMCA Policy" width={88} height={31} loading="lazy" />
          </Link>
        </div>
      </div>
      </div>
      </div>
    </footer>
  );
}
