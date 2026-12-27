import { useEffect, useRef, useState } from "react";
import { X, Eye, UserRound } from "lucide-react";
import { getAge } from "../../biodata/biodataValidation.js";
import { displayValue, getPrimaryPhoto } from "../memberUtils";
import { ProfileThumbnails } from "./ProfileGallery";

export function DetailGrid({ items }) {
  return (
    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0 rounded-xl border border-border-light bg-cream/70 px-4 py-3">
          <dt className="text-xs font-medium text-text-muted">{label}</dt>
          <dd className="mt-1 break-words text-sm font-semibold text-primary">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Details({ title, items }) {
  return (
    <section className="mt-6">
      <h3 className="mb-3 border-b border-border-light pb-2 text-base font-bold text-primary">{title}</h3>
      <DetailGrid items={items} />
    </section>
  );
}

function About({ title, text }) {
  if (!text?.trim()) return null;
  return <section className="mt-6"><h3 className="mb-3 border-b border-border-light pb-2 text-base font-bold text-primary">{title}</h3><p className="whitespace-pre-wrap text-sm leading-7 text-text-main">{text}</p></section>;
}

export default function ProfileModal({ profile, onClose, isOwnProfile = false, initialPhotoId }) {
  const ref = useRef(null);
  const [selectedId, setSelectedId] = useState(initialPhotoId || getPrimaryPhoto(profile)?.id);
  const selected = profile.photos.find((photo) => photo.id === selectedId) ?? getPrimaryPhoto(profile);
  const v = profile.values;
  const get = (key) => displayValue(v, key);
  const age = getAge(v.dateOfBirth);

  useEffect(() => {
    const dialog = ref.current;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      if (dialog.open) dialog.close();
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  return (
    <dialog ref={ref} aria-labelledby="full-profile-title" onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      className="m-auto max-h-[90dvh] w-[calc(100%-1rem)] max-w-5xl overflow-hidden rounded-2xl border-0 bg-white p-0 text-text-main shadow-2xl backdrop:bg-black/55">
      <div className="flex max-h-[90dvh] flex-col">
        <header className="flex shrink-0 items-center justify-between gap-3 bg-primary px-5 py-4 text-white sm:px-7">
          <h2 id="full-profile-title" className="flex items-center gap-2 text-lg font-bold"><Eye size={20} className="text-accent" /> {isOwnProfile ? "My full profile" : "Full profile"}</h2>
          <button autoFocus type="button" onClick={onClose} className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-sm font-semibold hover:bg-white/20"><X size={18} /> Close</button>
        </header>
        <div className="min-h-0 overflow-y-auto">
          <div className="grid lg:grid-cols-[290px_minmax(0,1fr)]">
            <aside className="border-b border-border-light bg-cream p-5 lg:sticky lg:top-0 lg:self-start lg:border-b-0 lg:border-r">
              <div className="mx-auto mb-4 flex aspect-[4/5] max-h-[340px] max-w-[260px] items-center justify-center overflow-hidden rounded-xl border border-border-light bg-primary-light text-primary">
                {selected ? <img className="size-full object-cover" src={selected.url} alt="Selected profile photo" /> : <UserRound className="size-24 opacity-70" aria-hidden="true" />}
              </div>
              <ProfileThumbnails profile={profile} selectedId={selectedId} onSelect={setSelectedId} />
            </aside>
            <div className="min-w-0 p-5 sm:p-7">
              <h2 className="text-2xl font-extrabold tracking-tight text-primary">{get("fullName")}</h2>
              <p className="mt-2 text-sm font-semibold text-text-muted">{get("caste")} · {get("gender")}</p>
              <Details title="Personal information" items={[
                ["Age", age == null ? "Not provided" : `${age} years`], ["Height", get("height")],
                ["Marital status", get("maritalStatus")], ["Current city", get("currentCity")],
                ["Native state / UT", get("nativeState")], ["Native district", get("nativeDistrict")],
                ["Mother tongue", get("motherTongue")], ["Languages known", get("languages")],
                ["Sub-caste", get("subCommunity")],
              ]} />
              <Details title="Education & career" items={[
                ["Highest qualification", get("education")], ["Course / Specialisation", get("course")],
                ["College / University", get("institution")], ["Employment status", get("employmentStatus")],
                ["Occupation", get("occupation")], ["Company / Business", get("employer")],
                ["Work location", get("workLocation")], ["Annual income", get("annualIncome")],
              ]} />
              <Details title="Heritage & horoscope" items={[
                ...(isOwnProfile ? [["Date of birth", get("dateOfBirth")], ["Time of birth", get("timeOfBirth")], ["Place of birth", get("placeOfBirth")]] : []),
                ["Rashi", get("rashi")], ["Nakshatra", get("nakshatra")], ["Gotra", get("gotra")],
                ["Kuladevaru", get("kuladevaru")], ["Kuja Dosham", get("kujaDosham")],
              ]} />
              <Details title="Family background" items={[
                ["Father's name", get("fatherName")], ["Father's occupation", get("fatherOccupation")],
                ["Mother's name", get("motherName")], ["Mother's occupation", get("motherOccupation")],
                ["Father's Bedagu", get("fatherBedagu")], ["Mother's Bedagu", get("motherBedagu")],
                ["Family type", get("familyType")], ["Family location", get("familyLocation")],
                ["Brothers", get("brothersCount")], ["Sisters", get("sistersCount")],
                ["Married brothers", get("marriedBrothersCount")], ["Married sisters", get("marriedSistersCount")],
              ]} />
              <About title="About the family" text={v.familyAbout} />
              <Details title="Lifestyle" items={[
                ["Eating habits", get("eatingHabits")], ["Smoking habits", get("smokingHabits")],
                ["Drinking habits", get("drinkingHabits")],
              ]} />
              <About title="About me" text={v.aboutMe} />
              {isOwnProfile && <>
                <Details title="Partner preferences" items={[
                  ["Minimum age", get("partnerAgeMin")], ["Maximum age", get("partnerAgeMax")],
                  ["Minimum height", get("partnerHeightMin")], ["Maximum height", get("partnerHeightMax")],
                  ...Object.keys(v).filter((key) => key.startsWith("partner") && !key.endsWith("Other") && !["partnerAgeMin","partnerAgeMax","partnerHeightMin","partnerHeightMax","partnerExpectations"].includes(key) && displayValue(v, key, "") !== "").map((key) => [key.replace(/^partner/, "").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (char) => char.toUpperCase()), displayValue(v,key)]),
                ]} />
                <About title="Partner expectations" text={v.partnerExpectations} />
                <Details title="My contact details" items={[["Email address", get("email")], ["Mobile number", get("mobile")]]} />
              </>}
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
}
