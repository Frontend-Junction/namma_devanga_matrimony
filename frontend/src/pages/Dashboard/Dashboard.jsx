import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowRight, BadgeCheck, Eye, Heart, HeartHandshake, PencilLine, Search, Send } from "lucide-react";
import { useAppSelector } from "../../hooks/useRedux";
import { ROUTES } from "../../constants/navigation";
import { selectMemberProfile, selectFavoriteIds, selectInterestIds } from "../../features/member/memberSlice";
import { DEMO_CANDIDATES } from "../../features/member/memberData";
import { displayValue, getPrimaryPhoto, getProfileCompletion, matchesPreferences } from "../../features/member/memberUtils";
import { ProfileAvatar, ProfileThumbnails } from "../../features/member/components/ProfileGallery";
import ProfileModal, { DetailGrid } from "../../features/member/components/ProfileModal";

const primaryButton = "inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-dark";
const outlineButton = "inline-flex items-center justify-center gap-2 rounded-full border border-primary px-5 py-3 text-sm font-semibold text-primary transition-colors hover:bg-primary-light";

export default function Dashboard() {
  const profile = useAppSelector(selectMemberProfile);
  const favorites = useAppSelector(selectFavoriteIds);
  const interests = useAppSelector(selectInterestIds);
  const location = useLocation();
  const [modal, setModal] = useState(null);
  const v = profile.values;
  const completion = getProfileCompletion(profile);
  const matchCount = DEMO_CANDIDATES.filter((candidate) => matchesPreferences(v, candidate)).length;
  const openProfile = (photoId) => setModal({ photoId });

  return (
    <>
      <section className="bg-linear-to-r from-primary-dark via-primary to-primary-dark text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-5 px-4 py-10 sm:px-6 lg:px-10">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-4xl">Welcome back, {v.fullName}!</h1>
            <div className="mt-3 h-1 w-14 rounded-full bg-accent" aria-hidden="true" />
            <p className="mt-3 max-w-xl text-sm leading-6 text-white/80 sm:text-base">Manage your biodata and discover profiles based on your partner preferences.</p>
          </div>
          <Link to={ROUTES.MATCHES} className="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-3 text-sm font-bold text-primary-dark hover:bg-white"><Search size={18} /> Browse Matches <ArrowRight size={17} /></Link>
        </div>
      </section>
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-10">
        {location.state?.profileSaved && <p role="status" className="rounded-xl border border-accent bg-primary-light p-4 text-sm font-semibold text-primary">Your demo profile has been updated for this session.</p>}
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            [ROUTES.MATCHES, HeartHandshake, "Matching profiles", matchCount],
            [ROUTES.FAVORITES, Heart, "Favorites", favorites.length],
            [ROUTES.INTERESTS, Send, "Interests sent", interests.length],
          ].map(([to, Icon, label, count]) => (
            <Link key={to} to={to} className="flex items-center gap-4 rounded-2xl border border-border-light bg-white p-4 shadow-sm transition-colors hover:border-accent">
              <span className="flex size-12 items-center justify-center rounded-xl bg-primary-light text-primary"><Icon size={22} /></span>
              <span className="flex-1"><span className="block text-xs font-medium text-text-muted">{label}</span><span className="block text-2xl font-bold text-primary">{count}</span></span>
              <ArrowRight size={17} className="text-primary" />
            </Link>
          ))}
        </div>
        <section className="overflow-hidden rounded-2xl border border-border-light bg-white shadow-lg shadow-primary/5">
          <div className="h-1 bg-linear-to-r from-primary via-accent to-primary" aria-hidden="true" />
          <div className="space-y-6 p-5 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-4">
                <ProfileAvatar profile={profile} />
                <div className="min-w-0">
                  <h2 className="break-words text-xl font-bold text-primary sm:text-2xl">{v.fullName}</h2>
                  <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800"><BadgeCheck size={16} /> {profile.approvalStatus}</span>
                </div>
              </div>
              <button type="button" onClick={() => openProfile()} className={outlineButton}><Eye size={18} /> View My Profile</button>
            </div>
            <div className="rounded-xl border border-border-light bg-cream/80 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-bold text-primary">Profile completion</h3><span className="font-bold text-primary">{completion}%</span></div>
              <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-primary-light" role="progressbar" aria-label="Profile completion" aria-valuenow={completion} aria-valuemin={0} aria-valuemax={100}><div style={{width: `${completion}%`}} className="h-full rounded-full bg-linear-to-r from-primary to-accent" /></div>
              <p className="mt-2.5 text-xs text-text-muted">{completion === 100 ? "Your core profile details are complete." : "Add missing details and a profile photo to complete your biodata."}</p>
            </div>
            <DetailGrid items={[
              ["Caste", displayValue(v, "caste")], ["Gender", displayValue(v, "gender")],
              ["Current city", displayValue(v, "currentCity")], ["Occupation", displayValue(v, "occupation")],
              ["Rashi", displayValue(v, "rashi")], ["Nakshatra", displayValue(v, "nakshatra")],
              ["Highest qualification", displayValue(v, "education")], ["Native district", displayValue(v, "nativeDistrict")],
            ]} />
            <div>
              <h3 className="mb-3 text-sm font-bold text-primary">My photos</h3>
              <ProfileThumbnails profile={profile} selectedId={getPrimaryPhoto(profile)?.id} onSelect={openProfile} />
            </div>
            <div className="flex flex-wrap gap-3 border-t border-border-light pt-5">
              <Link to={ROUTES.EDIT_BIODATA} className={primaryButton}><PencilLine size={18} /> Edit My Profile</Link>
              <button type="button" onClick={() => openProfile()} className={outlineButton}><Eye size={18} /> View Full Profile</button>
            </div>
          </div>
        </section>
      </div>
      {modal && <ProfileModal profile={profile} isOwnProfile initialPhotoId={modal.photoId} onClose={() => setModal(null)} />}
    </>
  );
}
