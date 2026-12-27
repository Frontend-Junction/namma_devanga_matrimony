import { useEffect, useMemo, useRef, useState } from "react";
import { Hash, Search, SlidersHorizontal } from "lucide-react";
import { useAppDispatch, useAppSelector } from "../../hooks/useRedux";
import { selectCurrentMember } from "../../features/auth/authSlice";
import { DEMO_CANDIDATES } from "../../features/member/memberData";
import ProfileModal from "../../features/member/components/ProfileModal";
import {
  restoreSearch,
  updateSearchField,
  applySearch,
  resetSearch,
  selectBrowseSearch,
} from "../../features/member/search/browseSearchSlice";
import {
  filterProfiles,
  findProfileById,
} from "../../features/member/search/searchUtils";
import {
  loadSavedCriteria,
  saveCriteria,
  clearSavedCriteria,
} from "../../services/browseSearchService";
import CriteriaForm from "../../features/member/search/components/CriteriaForm";
import ProfileIdSearch from "../../features/member/search/components/ProfileIdSearch";
import SearchResults from "../../features/member/search/components/SearchResults";

export default function BrowseProfiles() {
  const dispatch = useAppDispatch();
  const member = useAppSelector(selectCurrentMember);
  const memberId = member?.id;
  const search = useAppSelector(selectBrowseSearch);
  const [mode, setMode] = useState("criteria");
  const [selected, setSelected] = useState(null);
  const [storageNotice, setStorageNotice] = useState("");
  const resultsHeading = useRef(null);
  const isReady = Boolean(memberId && search.memberId === memberId);

  useEffect(() => {
    if (memberId && search.memberId !== memberId)
      dispatch(
        restoreSearch({
          memberId,
          criteria: loadSavedCriteria(memberId),
        }),
      );
  }, [dispatch, memberId, search.memberId]);

  const liveCount = useMemo(
    () =>
      isReady
        ? filterProfiles(DEMO_CANDIDATES, search.criteria, memberId).length
        : 0,
    [isReady, search.criteria, memberId],
  );
  const results = useMemo(
    () =>
      isReady && search.appliedCriteria
        ? filterProfiles(DEMO_CANDIDATES, search.appliedCriteria, memberId)
        : [],
    [isReady, search.appliedCriteria, memberId],
  );

  const hasChanges =
    search.appliedCriteria &&
    JSON.stringify(search.criteria) !== JSON.stringify(search.appliedCriteria);

  function handleChange(name, value) {
    dispatch(updateSearchField({ name, value }));
    setStorageNotice("");
  }

  function handleSearch() {
    if (!isReady) return;
    const saved = saveCriteria(memberId, search.criteria);
    dispatch(applySearch());
    setStorageNotice(
      saved
        ? "Search preferences saved on this browser."
        : "Search applied for this session.",
    );
    requestAnimationFrame(() => {
      const el = resultsHeading.current;
      if (el) {
        el.focus({ preventScroll: true });
        el.scrollIntoView({ block: "start", behavior: "instant" });
      }
    });
  }

  function handleReset() {
    if (!isReady) return;
    const cleared = clearSavedCriteria(memberId);
    dispatch(resetSearch());
    setStorageNotice(
      cleared ? "Search preferences reset." : "Filters reset for this session.",
    );
  }

  function handleFindById(id) {
    if (!isReady) return false;
    const profile = findProfileById(DEMO_CANDIDATES, id, memberId);
    setSelected(profile);
    return Boolean(profile);
  }

  return (
    <>
      <section className="bg-linear-to-r from-primary-dark via-primary to-primary-dark text-white">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-5 lg:px-10">
          <h1 className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight sm:text-2xl lg:text-3xl">
            <Search
              size={24}
              className="shrink-0 text-accent"
              aria-hidden="true"
            />{" "}
            Browse Profiles
          </h1>
          <div
            className="mt-2 h-0.5 w-12 rounded-full bg-accent"
            aria-hidden="true"
          />
          <p className="mt-2 max-w-2xl text-sm leading-5 text-white/80">
            Explore member profiles using your preferred criteria or Matrimony
            ID.
          </p>
        </div>
      </section>
      <div className="mx-auto max-w-7xl px-3 py-6 sm:px-6 lg:px-10 lg:py-8">
        <section
          aria-label="Profile search"
          className="min-w-0 rounded-2xl border border-border-light bg-white shadow-lg shadow-primary/5"
        >
          <div
            role="group"
            aria-label="Search mode"
            className="grid grid-cols-2 gap-2 rounded-t-2xl border-b border-border-light bg-cream/70 p-2 sm:flex sm:p-3"
          >
            {[
              ["criteria", SlidersHorizontal, "By Criteria"],
              ["id", Hash, "By Profile ID"],
            ].map(([value, Icon, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={mode === value}
                onClick={() => setMode(value)}
                className={`flex min-w-0 items-center justify-center gap-1.5 rounded-xl px-2 py-3 text-xs font-semibold transition-colors sm:gap-2 sm:px-6 sm:text-sm ${mode === value ? "bg-primary text-white shadow-sm" : "text-primary hover:bg-primary-light"}`}
              >
                <Icon size={17} className="shrink-0" aria-hidden="true" />{" "}
                {label}
              </button>
            ))}
          </div>
          {!isReady ? (
            <div className="p-8 text-sm text-text-muted" role="status">
              Loading your search preferences…
            </div>
          ) : mode === "criteria" ? (
            <CriteriaForm
              criteria={search.criteria}
              onChange={handleChange}
              onSearch={handleSearch}
              onReset={handleReset}
              count={liveCount}
              storageNotice={storageNotice}
            />
          ) : (
            <ProfileIdSearch onFind={handleFindById} />
          )}
        </section>
        {isReady && mode === "criteria" && search.appliedCriteria && (
          <SearchResults
            profiles={results}
            onView={setSelected}
            onReset={handleReset}
            hasChanges={hasChanges}
            headingRef={resultsHeading}
          />
        )}
      </div>
      {selected && (
        <ProfileModal profile={selected} onClose={() => setSelected(null)} />
      )}
    </>
  );
}
