import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { api } from "@/lib/api";
import { statePath } from "@/lib/statePath";

interface Place {
  area: string; area_slug: string; city: string; city_slug: string; state: string; state_slug: string;
}
export default function DirectorySidebar({ place, current }: { place?: Partial<Place>; current?: string }) {
  const { data: locations = [] } = useQuery<Place[]>({ queryKey: ["directory-locations"], queryFn: api.getLocations, staleTime: 300000 });
  const levels = place?.city ? ["area", "city"] as const : place?.state ? ["city"] as const : ["state"] as const;
  return <div className="space-y-4">
    {levels.map(level => {
      const rows = locations.filter(row => level === "area" ? row.city_slug === place?.city_slug && row.state_slug === place?.state_slug :
        level === "city" ? row.state_slug === place?.state_slug : true);
      const links = new Map(rows.map(row => [row[`${level}_slug`], row[level]]));
      if (!links.size) return null;
      const heading = level === "area" ? `Local areas in ${place?.city}` : level === "city" ? `Cities in ${place?.state}` : "Browse by state";
      return <nav aria-label={heading} key={level} className="rounded-xl border border-rose-100 bg-white p-4">
        <h2 className="border-b border-rose-100 pb-3 font-semibold text-rose-800">{heading}</h2>
        {[...links].map(([slug, name]) => <Link key={slug} href={level === "state" ? statePath(slug) : `/escorts/${slug}`}
          aria-current={slug === current ? "page" : undefined}
          className="flex items-center justify-between py-2 text-sm hover:text-rose-700 aria-[current=page]:font-bold">{name}<span aria-hidden="true">›</span></Link>)}
      </nav>;
    })}
  </div>;
}
