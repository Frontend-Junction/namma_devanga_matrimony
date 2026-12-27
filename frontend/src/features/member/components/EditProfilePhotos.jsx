import { useId, useRef } from "react";
import { ImagePlus, Star, Trash2 } from "lucide-react";

export default function EditProfilePhotos({ photos, primaryPhotoId, error, busy, onAdd, onRemove, onPrimary }) {
  const input = useRef(null);
  const inputId = useId();
  return (
    <section className="space-y-4">
      <div>
        <h3 className="text-sm font-bold text-primary">Profile photos <span aria-hidden="true">*</span></h3>
        <p className="mt-1 text-xs text-text-muted">{photos.length} / 3 photos · Minimum 1 · JPG, JPEG or PNG, up to 5 MB each.</p>
      </div>
      <div className="flex flex-wrap gap-3">
        {photos.map((photo, index) => (
          <div className={`relative size-28 overflow-hidden rounded-xl border-2 sm:size-32 ${primaryPhotoId === photo.id ? "border-accent" : "border-border-light"}`} key={photo.id}>
            <img src={photo.url} className="size-full object-cover" alt={`Profile photo ${index + 1}`} />
            {primaryPhotoId === photo.id && <span className="absolute left-1 top-1 flex items-center gap-1 rounded-full bg-accent px-2 py-1 text-[10px] font-bold text-primary-dark"><Star size={11} fill="currentColor" /> Primary</span>}
            <div className="absolute inset-x-0 bottom-0 flex justify-center gap-2 bg-black/50 p-2">
              {primaryPhotoId !== photo.id && <button type="button" disabled={busy} title="Make primary" aria-label={`Make photo ${index + 1} primary`} onClick={() => onPrimary(photo.id)} className="rounded-full bg-accent p-2 text-primary-dark"><Star size={16} /></button>}
              <button type="button" disabled={busy} title="Delete photo" aria-label={`Delete photo ${index + 1}`} onClick={() => onRemove(photo.id)} className="rounded-full bg-red-700 p-2 text-white"><Trash2 size={16} /></button>
            </div>
          </div>
        ))}
        {photos.length < 3 && (
          <>
            <input ref={input} id={inputId} type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" className="sr-only" tabIndex={-1} disabled={busy} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) onAdd(file); }} />
            <button id="biodata-photos" type="button" disabled={busy} onClick={() => input.current?.click()} className="flex size-28 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-accent/70 bg-cream text-primary hover:bg-primary-light disabled:opacity-60 sm:size-32">
              <ImagePlus size={26} aria-hidden="true" /><span className="text-xs font-semibold">{busy ? "Reading photo…" : `Add photo ${photos.length + 1}`}</span>
            </button>
          </>
        )}
      </div>
      {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
    </section>
  );
}
