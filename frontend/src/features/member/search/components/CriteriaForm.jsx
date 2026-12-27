import { Filter, GraduationCap, MapPin, RotateCcw, Search, UserRound } from "lucide-react";
import {
  AGE_SEARCH_OPTIONS, HEIGHT_SEARCH_OPTIONS, BASIC_SELECTS,
  CAREER_SELECTS, STATE_OPTIONS, courseOptionsFor, districtOptionsFor,
} from "../searchOptions";
import { maxAgeChoices, maxHeightChoices } from "../searchUtils";
import { SearchGroup, SearchRange, SearchSelect, SearchText } from "./SearchFields";

export default function CriteriaForm({ criteria, onChange, onSearch, onReset, count, storageNotice }) {
  return (
    <form onSubmit={(event) => { event.preventDefault(); onSearch(); }} className="min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-light bg-cream/60 px-4 py-5 sm:px-6 lg:px-8">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-primary sm:text-xl"><Filter size={19} aria-hidden="true" /> Find a compatible profile</h2>
          <p className="mt-1 text-sm text-text-muted">Select the criteria that matter to you. Leave other fields as Any.</p>
        </div>
        <button type="button" onClick={onReset} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-2 text-sm font-semibold text-primary hover:bg-primary-light"><RotateCcw size={16} aria-hidden="true" /> Reset filters</button>
      </div>
      <div className="space-y-8 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <SearchGroup title="Basic & community details" Icon={UserRound}>
          <SearchRange label="Age" minName="ageMin" maxName="ageMax" criteria={criteria} minOptions={AGE_SEARCH_OPTIONS} maxOptions={maxAgeChoices(criteria.ageMin)} onChange={onChange} />
          <SearchRange label="Height" minName="heightMin" maxName="heightMax" criteria={criteria} minOptions={HEIGHT_SEARCH_OPTIONS} maxOptions={maxHeightChoices(criteria.heightMin)} onChange={onChange} />
          {BASIC_SELECTS.map((item) => <SearchSelect key={item.name} {...item} criteria={criteria} onChange={onChange} />)}
          <SearchText name="subCommunity" label="Sub-caste" value={criteria.subCommunity} onChange={onChange} placeholder="Enter sub-caste, if preferred" />
        </SearchGroup>

        <SearchGroup title="Education & career" Icon={GraduationCap}>
          <SearchSelect {...CAREER_SELECTS[0]} criteria={criteria} onChange={onChange} />
          <SearchSelect name="course" label="Course / Specialisation" options={courseOptionsFor(criteria.education)} criteria={criteria} onChange={onChange} disabled={!criteria.education} placeholder={criteria.education ? "Any" : "Select qualification first"} />
          {CAREER_SELECTS.slice(1).map((item) => <SearchSelect key={item.name} {...item} criteria={criteria} onChange={onChange} />)}
        </SearchGroup>

        <SearchGroup title="Location" Icon={MapPin}>
          <SearchSelect name="nativeState" label="Native state / UT" options={STATE_OPTIONS} criteria={criteria} onChange={onChange} />
          <SearchSelect name="nativeDistrict" label="Native district" options={districtOptionsFor(criteria.nativeState)} criteria={criteria} onChange={onChange} disabled={!criteria.nativeState} placeholder={criteria.nativeState ? "Any" : "Select state / UT first"} />
        </SearchGroup>
      </div>
      <div className="sticky bottom-0 z-10 rounded-b-2xl border-t border-border-light bg-white/95 px-4 py-3 shadow-[0_-5px_20px_rgba(96,28,54,0.05)] backdrop-blur sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p aria-live="polite" className="text-sm font-bold text-primary sm:text-base">{count} {count === 1 ? "profile matches" : "profiles match"} these criteria</p>
            <p className="mt-1 text-xs text-text-muted">{storageNotice || "Your last applied search is remembered on this browser."}</p>
          </div>
          <button type="submit" className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary px-7 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-accent sm:w-auto">
            <Search size={18} aria-hidden="true" /> Search
          </button>
        </div>
      </div>
    </form>
  );
}
