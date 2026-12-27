import { Image, UserRound, Star } from "lucide-react";
import { getPrimaryPhoto } from "../memberUtils";

export function ProfileAvatar({ profile, className = "size-20" }) {
  const photo = getPrimaryPhoto(profile);
  return (
    <div className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-accent/80 bg-primary-light text-primary ${className}`}>
      {photo
        ? <img src={photo.url} alt="Primary profile photo" className="size-full object-cover" />
        : <UserRound className="size-1/2" aria-hidden="true" />}
    </div>
  );
}

export function ProfileThumbnails({ profile, selectedId, onSelect }) {
  if (!profile.photos.length) {
    return <div className="flex items-center gap-2 rounded-xl border border-dashed border-border-light bg-cream p-4 text-sm text-text-muted"><Image size={19} aria-hidden="true" /> No profile photos added.</div>;
  }
  return (
    <div className="flex flex-wrap gap-3">
      {profile.photos.map((photo, index) => (
        <button key={photo.id} type="button" onClick={() => onSelect(photo.id)} aria-label={`View photo ${index + 1}`} aria-pressed={selectedId === photo.id} className={`relative size-20 overflow-hidden rounded-xl border-2 ${selectedId === photo.id ? "border-accent ring-2 ring-primary/20" : "border-border-light hover:border-accent"}`}>
          <img src={photo.url} alt={`Profile photo ${index + 1}`} className="size-full object-cover" />
          {profile.primaryPhotoId === photo.id && <span className="absolute left-1 top-1 rounded-full bg-accent p-1 text-primary-dark"><Star size={11} fill="currentColor" aria-hidden="true" /></span>}
        </button>
      ))}
    </div>
  );
}
