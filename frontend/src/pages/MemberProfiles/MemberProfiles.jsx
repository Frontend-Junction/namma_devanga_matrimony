import { useState } from "react";
import { Link } from "react-router-dom";
import { Eye, Heart, Search, Send, UsersRound } from "lucide-react";
import { useAppSelector, useAppDispatch } from "../../hooks/useRedux";
import { getAge } from "../../features/biodata/biodataValidation";
import { DEMO_CANDIDATES } from "../../features/member/memberData";
import { selectMemberProfile, selectFavoriteIds, selectInterestIds, toggleFavorite, toggleInterest } from "../../features/member/memberSlice";
import { displayValue, matchesPreferences } from "../../features/member/memberUtils";
import { ProfileAvatar } from "../../features/member/components/ProfileGallery";
import ProfileModal from "../../features/member/components/ProfileModal";
import { ROUTES } from "../../constants/navigation";

const titles = {
  browse: ["Browse Profiles", "Explore available demo profiles."],
  matches: ["Matches", "Profiles matching your saved partner preferences."],
  favorites: ["Favorites", "Profiles you have saved for later."],
  interests: ["Interests", "Demo interests you have marked as sent."],
};

export default function MemberProfiles({ mode }) {
  const dispatch = useAppDispatch();
  const own = useAppSelector(selectMemberProfile);
  const favorites = useAppSelector(selectFavoriteIds);
  const interests = useAppSelector(selectInterestIds);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const needle = query.trim().toLowerCase();

  const profiles = DEMO_CANDIDATES.filter((profile) => {
    if (mode === "matches" && !matchesPreferences(own.values, profile)) return false;
    if (mode === "favorites" && !favorites.includes(profile.id)) return false;
    if (mode === "interests" && !interests.includes(profile.id)) return false;
    const v = profile.values;
    return !needle || [v.fullName, v.currentCity, v.caste, v.education, v.occupation].some((text) => String(text || "").toLowerCase().includes(needle));
  });

  return (
    <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-10">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-3xl font-extrabold tracking-tight text-primary">{titles[mode][0]}</h1><p className="mt-2 text-sm text-text-muted">{titles[mode][1]}</p></div>
        {mode === "matches" && <Link to={{pathname: ROUTES.EDIT_BIODATA, search: "?step=partner"}} className="rounded-full border border-primary px-4 py-2 text-sm font-semibold text-primary hover:bg-primary-light">Edit partner preferences</Link>}
        <label className="relative w-full max-w-xs">
          <span className="sr-only">Search profiles</span>
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, city or occupation" className="w-full rounded-xl border border-border-light bg-white py-3 pl-10 pr-3 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-primary/20" />
        </label>
      </div>
      <p className="mb-4 text-sm font-medium text-text-muted">{profiles.length} {profiles.length === 1 ? "profile" : "profiles"}</p>
      {profiles.length === 0 ? (
        <div className="rounded-2xl border border-border-light bg-white p-10 text-center">
          <UsersRound className="mx-auto mb-3 text-primary" size={36} />
          <h2 className="font-bold text-primary">No profiles found</h2>
          <p className="mt-2 text-sm text-text-muted">{mode === "matches" ? "Try adjusting your partner preferences." : mode === "favorites" ? "Save a profile from Browse Profiles to see it here." : mode === "interests" ? "Mark a demo profile as interested to see it here." : "Try a different search."}</p>
          <Link to={ROUTES.BROWSE_PROFILES} className="mt-4 inline-flex rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white">Browse Profiles</Link>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {profiles.map((profile) => {
            const v = profile.values;
            const favorite = favorites.includes(profile.id);
            const interested = interests.includes(profile.id);
            const age = getAge(v.dateOfBirth);
            return (
              <article key={profile.id} className="rounded-2xl border border-border-light bg-white p-5 shadow-sm">
                <div className="flex items-center gap-3">
                  <ProfileAvatar profile={profile} className="size-16" />
                  <div className="min-w-0 flex-1"><h2 className="break-words font-bold text-primary">{v.fullName}</h2><p className="mt-1 text-xs text-text-muted">{age ?? "—"} years · {displayValue(v, "height")}</p></div>
                  <button type="button" aria-pressed={favorite} aria-label={favorite ? "Remove favorite" : "Add favorite"} onClick={() => dispatch(toggleFavorite(profile.id))} className={`rounded-full border p-2.5 ${favorite ? "border-primary bg-primary-light text-primary" : "border-border-light text-text-muted hover:text-primary"}`}><Heart size={20} fill={favorite ? "currentColor" : "none"} /></button>
                </div>
                <dl className="mt-5 space-y-2.5 text-sm">
                  {[["Caste", displayValue(v, "caste")], ["City", displayValue(v, "currentCity")], ["Qualification", displayValue(v, "education")], ["Occupation", displayValue(v, "occupation")]].map(([label, value]) => <div className="flex justify-between gap-3" key={label}><dt className="text-text-muted">{label}</dt><dd className="text-right font-medium text-primary">{value}</dd></div>)}
                </dl>
                <div className="mt-5 flex flex-wrap gap-2 border-t border-border-light pt-4">
                  <button type="button" onClick={() => setSelected(profile)} className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-primary px-3 py-2.5 text-xs font-semibold text-primary hover:bg-primary-light"><Eye size={16} /> View Profile</button>
                  <button type="button" aria-pressed={interested} onClick={() => dispatch(toggleInterest(profile.id))} className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-primary px-3 py-2.5 text-xs font-semibold text-white hover:bg-primary-dark"><Send size={15} /> {interested ? "Withdraw interest" : "Send interest"}</button>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {selected && <ProfileModal profile={selected} onClose={() => setSelected(null)} />}
    </section>
  );
}
