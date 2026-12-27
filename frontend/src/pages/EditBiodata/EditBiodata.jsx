import { useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, GraduationCap, HeartHandshake, ImagePlus, Save, UserRound, UsersRound } from "lucide-react";
import { useAppDispatch, useAppSelector } from "../../hooks/useRedux";
import { ROUTES } from "../../constants/navigation";
import { INITIAL_VALUES } from "../../features/biodata/biodataOptions.js";
import { validateStep } from "../../features/biodata/biodataValidation.js";
import { BiodataFormContext } from "../../features/biodata/formContext.js";
import PersonalDetails from "../../features/biodata/components/PersonalDetails.jsx";
import EducationDetails from "../../features/biodata/components/EducationDetails.jsx";
import FamilyDetails from "../../features/biodata/components/FamilyDetails.jsx";
import PartnerPreferences from "../../features/biodata/components/PartnerPreferences.jsx";
import { selectMemberProfile, saveMemberProfile } from "../../features/member/memberSlice";
import EditProfilePhotos from "../../features/member/components/EditProfilePhotos";

const steps = [
  { title: "Personal", heading: "Personal details", Icon: UserRound },
  { title: "Education", heading: "Education & career", Icon: GraduationCap },
  { title: "Family", heading: "Family details", Icon: UsersRound },
  { title: "Partner", heading: "Partner preferences", Icon: HeartHandshake },
  { title: "Photo & save", heading: "Photos & confirmation", Icon: ImagePlus },
];

function copyValues(profile) {
  const merged = { ...INITIAL_VALUES, ...profile.values, consent: false };
  return Object.fromEntries(Object.entries(merged).map(([key, value]) => [key, Array.isArray(value) ? [...value] : value]));
}

function readPhoto(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.onabort = () => reject(new Error("Photo reading cancelled."));
    reader.readAsDataURL(file);
  });
}

export default function EditBiodata() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const profile = useAppSelector(selectMemberProfile);
  const [step, setStep] = useState(() => params.get("step") === "partner" ? 3 : 0);
  const [values, setValues] = useState(() => copyValues(profile));
  const [errors, setErrors] = useState({});
  const [photos, setPhotos] = useState(() => profile.photos.map((photo) => ({...photo})));
  const [primaryPhotoId, setPrimaryPhotoId] = useState(profile.primaryPhotoId);
  const [photoError, setPhotoError] = useState("");
  const [busy, setBusy] = useState(false);
  const headingRef = useRef(null);

  function onChange(name, value) {
    setValues((previous) => ({...previous, [name]: value}));
    setErrors((previous) => {
      if (!previous[name]) return previous;
      const next = {...previous};
      delete next[name];
      return next;
    });
  }

  function focusStep(field) {
    requestAnimationFrame(() => {
      const element = field ? document.getElementById(`biodata-${field}`) : headingRef.current;
      (element || headingRef.current)?.focus({preventScroll:true});
      (element || headingRef.current)?.scrollIntoView({block: "center", behavior: "instant"});
    });
  }

  function changeStep(target) {
    setStep(target);
    setErrors({});
    focusStep();
  }

  function showErrors(target, nextErrors) {
    setStep(target);
    setErrors(nextErrors);
    focusStep(Object.keys(nextErrors)[0]);
  }

  async function addPhoto(file) {
    if (busy || photos.length >= 3) return;
    setPhotoError("");
    if (!/\.(jpg|jpeg|png)$/i.test(file.name) || !["image/jpeg", "image/png"].includes(file.type)) {
      setPhotoError("Choose a JPG, JPEG or PNG image.");
      return;
    }
    if (file.size === 0 || file.size > 5 * 1024 * 1024) {
      setPhotoError("Photo must be non-empty and 5 MB or smaller.");
      return;
    }
    if (photos.some((photo) => photo.name === file.name && photo.size === file.size && photo.lastModified === file.lastModified)) {
      setPhotoError("This photo has already been added.");
      return;
    }
    setBusy(true);
    try {
      const url = await readPhoto(file);
      // Decode the image before accepting the preview.
      const image = new Image();
      image.src = url;
      await image.decode();
      const item = {id: crypto.randomUUID(), url, name: file.name, size: file.size, lastModified: file.lastModified};
      setPhotos((previous) => [...previous, item]);
      if (!primaryPhotoId) setPrimaryPhotoId(item.id);
    } catch {
      setPhotoError("Unable to read this image. Choose another photo.");
    } finally {
      setBusy(false);
    }
  }

  function removePhoto(id) {
    const next = photos.filter((photo) => photo.id !== id);
    setPhotos(next);
    if (primaryPhotoId === id) setPrimaryPhotoId(next[0]?.id ?? null);
    setPhotoError("");
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (busy) return;
    if (step < 4) {
      const nextErrors = validateStep(step, values);
      if (Object.keys(nextErrors).length) {
        showErrors(step, nextErrors);
      } else {
        changeStep(step + 1);
      }
      return;
    }
    for (let index = 0; index < 4; index++) {
      const nextErrors = validateStep(index, values);
      if (Object.keys(nextErrors).length) {
        showErrors(index, nextErrors);
        return;
      }
    }
    const finalErrors = {};
    if (photos.length < 1 || photos.length > 3 || !photos.some((photo) => photo.id === primaryPhotoId)) {
      finalErrors.photos = "Add at least one photo and select a primary photo (maximum three photos).";
      setPhotoError(finalErrors.photos);
    }
    if (!values.consent) finalErrors.consent = "Confirm that your updated information is accurate.";
    if (Object.keys(finalErrors).length) {
      showErrors(4, finalErrors);
      return;
    }

    // Demo-only save. Keep the original registration draft untouched.
    // The profile edit flow never collects or changes a member's password.
    dispatch(saveMemberProfile({
      values: {...values, consent: false},
      photos,
      primaryPhotoId,
    }));
    navigate(ROUTES.DASHBOARD, {replace:true, state:{profileSaved:true}});
  }

  function resetChanges() {
    if (!window.confirm("Discard unsaved changes and restore your current profile?")) return;
    setValues(copyValues(profile));
    setPhotos(profile.photos.map((photo) => ({...photo})));
    setPrimaryPhotoId(profile.primaryPhotoId);
    setPhotoError("");
    changeStep(0);
  }

  return (
    <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:py-12">
      <Link to={ROUTES.DASHBOARD} className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"><ArrowLeft size={17} /> Back to Dashboard</Link>
      <div className="my-6 text-center">
        <h1 className="text-3xl font-extrabold tracking-tight text-primary sm:text-4xl">Edit Your Biodata</h1>
        <div className="mx-auto mt-3 h-1 w-14 rounded-full bg-accent" aria-hidden="true" />
        <p className="mt-3 text-sm leading-6 text-text-muted">Update your profile details and partner preferences.</p>
      </div>
      <BiodataFormContext.Provider value={{values, errors, onChange}}>
        <div className="overflow-hidden rounded-2xl border border-border-light bg-white shadow-xl shadow-primary/5">
          <div className="h-1 bg-linear-to-r from-primary via-accent to-primary" />
          <div className="border-b border-border-light bg-cream p-4 sm:p-6">
            <div className="flex items-center justify-between gap-3 text-xs font-semibold text-primary"><span>Step {step + 1} of {steps.length}</span><button disabled={busy} type="button" onClick={resetChanges} className="underline underline-offset-2">Reset changes</button></div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-primary-light" role="progressbar" aria-label="Biodata step" aria-valuenow={step+1} aria-valuemin={0} aria-valuemax={5}><div style={{width:`${(step+1)*20}%`}} className="h-full rounded-full bg-linear-to-r from-primary to-accent" /></div>
            <div className="mt-5 grid grid-cols-5 gap-1 sm:gap-3">
              {steps.map(({title,Icon},index) => (
                <button key={title} type="button" disabled={busy} onClick={() => changeStep(index)} aria-current={step === index ? "step" : undefined} className={`flex min-w-0 flex-col items-center gap-2 rounded-xl px-1 py-2 text-center text-[10px] font-semibold sm:text-sm ${step===index ? "bg-primary-light text-primary ring-1 ring-accent/60" : "text-text-muted hover:bg-white hover:text-primary"}`}>
                  <span className={`flex size-9 items-center justify-center rounded-full sm:size-10 ${step===index ? "bg-primary text-white" : "border border-border-light bg-white text-primary"}`}><Icon size={18} /></span><span>{title}</span>
                </button>
              ))}
            </div>
          </div>
          <form noValidate onSubmit={handleSubmit}>
            <div className="p-4 sm:p-8">
              <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
                <h2 ref={headingRef} tabIndex={-1} className="text-xl font-extrabold text-primary outline-none">{steps[step].heading}</h2>
                <p className="text-xs text-text-muted">* Required fields</p>
              </div>
              {!!Object.keys(errors).length && <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">Please correct the highlighted fields before saving.</div>}
              {step === 0 && <PersonalDetails />}
              {step === 1 && <EducationDetails />}
              {step === 2 && <FamilyDetails />}
              {step === 3 && <PartnerPreferences />}
              {step === 4 && (
                <div className="space-y-6">
                  <EditProfilePhotos photos={photos} primaryPhotoId={primaryPhotoId} error={photoError} busy={busy} onAdd={addPhoto} onRemove={removePhoto} onPrimary={setPrimaryPhotoId} />
                  <div className="rounded-xl border border-border-light bg-cream p-4">
                    <label className="flex cursor-pointer items-start gap-3 text-sm font-medium text-primary">
                      <input id="biodata-consent" type="checkbox" checked={Boolean(values.consent)} onChange={(event)=>onChange("consent",event.target.checked)} required aria-invalid={Boolean(errors.consent)} className="mt-0.5 size-4 shrink-0 accent-primary" />
                      I confirm that the updated information is accurate and I agree to the Terms of Service and Privacy Policy. *
                    </label>
                    {errors.consent && <p className="mt-2 text-xs font-medium text-red-700">{errors.consent}</p>}
                  </div>
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-light bg-cream p-4 sm:px-8">
              <button type="button" disabled={step===0 || busy} onClick={()=>changeStep(step-1)} className="inline-flex items-center gap-2 rounded-full border border-primary px-5 py-3 text-sm font-semibold text-primary disabled:opacity-40"><ArrowLeft size={17} /> Back</button>
              <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-50">{step===4 ? <><Save size={18} /> Save Changes</> : <>Next <ArrowRight size={18} /></>}</button>
            </div>
          </form>
        </div>
      </BiodataFormContext.Provider>
    </section>
  );
}
