import { useState, type ComponentProps } from "react";
import ProfileCard from "./ProfileCard";

export default function ProfileResults({ profiles }: { profiles: ComponentProps<typeof ProfileCard>["p"][] }) {
  const [view, setView] = useState(() => {
    try { return localStorage.getItem("directory-view") === "grid" ? "grid" : "list"; }
    catch { return "list"; }
  });
  return <div>
    <div role="group" aria-label="Listing view" className="mb-4 flex justify-end gap-1">
      {["list", "grid"].map(mode => <button key={mode} type="button" aria-pressed={view === mode}
        className="rounded-lg border px-4 py-2 text-sm capitalize aria-pressed:border-rose-700 aria-pressed:bg-rose-50 aria-pressed:text-rose-800"
        onClick={() => { setView(mode); try { localStorage.setItem("directory-view", mode); } catch {} }}>{mode} view</button>)}
    </div>
    <div className={view === "grid" ? "grid grid-cols-2 gap-4 sm:grid-cols-3" : "grid gap-3"}>
      {profiles.map(p => <ProfileCard key={p.id} p={p} list={view === "list"} />)}
    </div>
  </div>;
}
