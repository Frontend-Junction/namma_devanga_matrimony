import { Eye, Heart, Send, UsersRound } from "lucide-react";
import { useAppDispatch, useAppSelector } from "../../../../hooks/useRedux";
import { getAge } from "../../../biodata/biodataValidation";
import { selectFavoriteIds, selectInterestIds, toggleFavorite, toggleInterest } from "../../memberSlice";
import { displayValue } from "../../memberUtils";
import { ProfileAvatar } from "../../components/ProfileGallery";
import { getMatrimonyId } from "../searchUtils";

export default function SearchResults({ profiles, onView, hasChanges, onReset, headingRef }) {
  const dispatch = useAppDispatch();
  const favorites = useAppSelector(selectFavoriteIds);
  const interests = useAppSelector(selectInterestIds);

  return (
    <section aria-labelledby="browse-results-heading" className="mt-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 ref={headingRef} tabIndex={-1} id="browse-results-heading" className="scroll-mt-24 text-xl font-extrabold text-primary outline-none sm:text-2xl">Search results</h2>
          <p className="mt-1 text-sm text-text-muted">{profiles.length} {profiles.length === 1 ? "profile" : "profiles"} found</p>
        </div>
        {hasChanges && <p className="text-sm text-text-muted">Filters changed. Select Search to update results.</p>}
      </div>
      {profiles.length === 0 ? (
        <div className="rounded-2xl border border-border-light bg-white p-8 text-center">
          <UsersRound size={38} className="mx-auto text-primary" aria-hidden="true" />
          <h3 className="mt-3 font-bold text-primary">No profiles match your search</h3>
          <p className="mt-2 text-sm text-text-muted">Try widening your age range or removing some criteria.</p>
          <button type="button" onClick={onReset} className="mt-4 rounded-full border border-primary px-5 py-2.5 text-sm font-semibold text-primary hover:bg-primary-light">Reset filters</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {profiles.map((profile) => {
            const v = profile.values;
            const age = getAge(v.dateOfBirth);
            const favorite = favorites.includes(profile.id);
            const interested = interests.includes(profile.id);
            return (
              <article key={profile.id} className="min-w-0 overflow-hidden rounded-2xl border border-border-light bg-white shadow-sm">
                <div className="h-1 bg-linear-to-r from-primary via-accent to-primary" aria-hidden="true" />
                <div className="p-4 sm:p-5">
                  <div className="flex items-start gap-3">
                    <ProfileAvatar profile={profile} className="size-16" />
                    <div className="min-w-0 flex-1">
                      <h3 className="break-words text-base font-bold text-primary">{v.fullName}</h3>
                      <p className="mt-1 text-xs font-semibold text-text-muted">{getMatrimonyId(profile)}</p>
                      <p className="mt-1 text-xs text-text-muted">{age == null ? "Age not provided" : `${age} years`} · {displayValue(v, "height")}</p>
                    </div>
                    <button type="button" onClick={() => dispatch(toggleFavorite(profile.id))} aria-pressed={favorite} aria-label={favorite ? "Remove favorite" : "Add favorite"} className={`shrink-0 rounded-full border p-2.5 transition-colors ${favorite ? "border-primary bg-primary-light text-primary" : "border-border-light text-text-muted hover:text-primary"}`}><Heart size={19} fill={favorite ? "currentColor" : "none"} /></button>
                  </div>
                  <dl className="mt-5 grid grid-cols-2 gap-2 text-sm">
                    {[["Caste", displayValue(v, "caste")], ["City", displayValue(v, "currentCity")], ["Qualification", displayValue(v, "education")], ["Occupation", displayValue(v, "occupation")]].map(([label, value]) => (
                      <div key={label} className="min-w-0 rounded-lg bg-cream px-3 py-2.5">
                        <dt className="text-xs text-text-muted">{label}</dt><dd className="mt-1 break-words text-xs font-semibold text-primary sm:text-sm">{value}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="mt-5 flex flex-wrap gap-2 border-t border-border-light pt-4">
                    <button type="button" onClick={() => onView(profile)} className="inline-flex min-w-[110px] flex-1 items-center justify-center gap-1.5 rounded-full border border-primary px-3 py-2.5 text-xs font-semibold text-primary hover:bg-primary-light"><Eye size={16} aria-hidden="true" /> View Profile</button>
                    <button type="button" onClick={() => dispatch(toggleInterest(profile.id))} aria-pressed={interested} className="inline-flex min-w-[110px] flex-1 items-center justify-center gap-1.5 rounded-full bg-primary px-3 py-2.5 text-xs font-semibold text-white hover:bg-primary-dark"><Send size={15} aria-hidden="true" /> {interested ? "Withdraw interest" : "Send interest"}</button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
