import { useEffect, useState, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  UserRound,
  GraduationCap,
  UsersRound,
  HeartHandshake,
  ImagePlus,
  CheckCircle2,
  Trash2,
  Star,
} from "lucide-react";
import { api, clearSession } from "../services/api";
import { sections } from "./profileSchema";
import {
  Field,
  Password,
  Photo,
  ErrorNotice,
  Resource,
  useResource,
  title,
} from "./shared";
const steps = ["Personal", "Education", "Family", "Partner", "Photo & submit"];
const icons = [UserRound, GraduationCap, UsersRound, HeartHandshake, ImagePlus];
const headings = [
  "Personal details",
  "Education & career",
  "Family details",
  "Partner preferences",
  "Photo & review",
];
const names = {
  profileFor: "Profile created for",
  subCommunity: "Sub-caste / sub-community",
  education: "Highest qualification",
  course: "Course / specialization",
  nativeState: "Native state / union territory",
  nativeDistrict: "Native district",
  partnerQualification: "Preferred qualification",
  partnerEducation: "Preferred education details",
  partnerNativeState: "Preferred state / union territory",
  partnerNativeDistrict: "Preferred district",
  partnerAgeMin: "Minimum age",
  partnerAgeMax: "Maximum age",
  partnerHeightMin: "Minimum height",
  partnerHeightMax: "Maximum height",
  brothersCount: "Number of brothers",
  sistersCount: "Number of sisters",
  marriedBrothersCount: "Married brothers",
  marriedSistersCount: "Married sisters",
  familyAbout: "About your family",
  aboutMe: "About me",
};
export function MasterField({
  spec,
  values,
  update,
  masters,
  optional = false,
  search = false,
}) {
  const parent = spec.parent ? values[spec.parent] : null;
  const endpoint = parent
    ? spec.group === "districts"
      ? "/masters/states/" + parent + "/districts"
      : "/masters/qualifications/" + parent + "/courses"
    : null;
  const child = useResource(spec.parent ? endpoint : null, { public: true });
  let options = spec.parent
    ? child.data?.options || []
    : masters[spec.group] || [];
  if (spec.rangeMin) {
    const min = options.find(
      (o) =>
        String(spec.valueMode === "numeric" ? o.numericValue : o.id) ===
        String(values[spec.rangeMin]),
    );
    if (min)
      options = options.filter(
        (o) => Number(o.numericValue) >= Number(min.numericValue),
      );
  }
  if (spec.numericOnly)
    options = options.filter((o) => !o.requiresOther && o.numericValue != null);
  const current = options.find(
    (o) =>
      String(spec.valueMode === "numeric" ? o.numericValue : o.id) ===
      String(values[spec.key]),
  );
  const required =
    (spec.required || (spec.key === "weightUnit" && !!values.weight)) &&
    !optional;
  const label = names[spec.key] || title(spec.key);
  return (
    <div className="ndm-field-wrap">
      <Field label={label} required={required}>
        <select
          value={values[spec.key] ?? ""}
          disabled={!!spec.parent && (!parent || child.loading)}
          required={required}
          onChange={(e) =>
            update(spec.key, e.target.value ? Number(e.target.value) : "")
          }
        >
          <option value="">
            {spec.parent && !parent
              ? "Select parent first"
              : child.loading && spec.parent
                ? "Loading options…"
                : optional
                  ? "Any / not specified"
                  : "Select " + label.toLowerCase()}
          </option>
          {options.map((o) => (
            <option
              key={o.id}
              value={spec.valueMode === "numeric" ? o.numericValue : o.id}
            >
              {o.label}
            </option>
          ))}
        </select>
      </Field>
      {spec.parent && child.error && (
        <div className="text-xs text-red-700">
          {child.error}{" "}
          <button type="button" className="ndm-link" onClick={child.reload}>
            Retry
          </button>
        </div>
      )}
      {current?.requiresOther && spec.other && (
        <Field label={"Specify " + label.toLowerCase()} required={!search}>
          <input
            value={values[spec.key + "Other"] ?? ""}
            required={!search}
            maxLength={150}
            onChange={(e) => update(spec.key + "Other", e.target.value)}
            placeholder="Enter details"
          />
        </Field>
      )}
    </div>
  );
}
function FormField({ spec, values, update, masters }) {
  if (spec.kind === "master")
    return (
      <MasterField
        spec={{
          ...spec,
          rangeMin:
            spec.key === "partnerAgeMax"
              ? "partnerAgeMin"
              : spec.key === "partnerHeightMax"
                ? "partnerHeightMin"
                : undefined,
        }}
        values={values}
        update={update}
        masters={masters}
      />
    );
  const value = values[spec.key] ?? "",
    label = names[spec.key] || title(spec.key);
  if (spec.kind === "time")
    return (
      <div>
        <Field label={label} required>
          <input
            type="time"
            required={value !== "unknown"}
            disabled={value === "unknown"}
            value={value === "unknown" ? "" : value}
            onChange={(e) => update(spec.key, e.target.value)}
          />
        </Field>
        <label className="ndm-check">
          <input
            type="checkbox"
            checked={value === "unknown"}
            onChange={(e) =>
              update(spec.key, e.target.checked ? "unknown" : "")
            }
          />{" "}
          Not known
        </label>
      </div>
    );
  return (
    <div
      className={
        ["aboutMe", "familyAbout", "partnerExpectations"].includes(spec.key)
          ? "ndm-wide"
          : ""
      }
    >
      <Field
        label={label}
        required={spec.required}
        hint={spec.key === "aboutMe" ? "At least 50 characters." : undefined}
      >
        {["aboutMe", "familyAbout", "partnerExpectations"].includes(
          spec.key,
        ) ? (
          <textarea
            rows={4}
            required={spec.required}
            minLength={spec.min}
            maxLength={spec.max}
            value={value}
            onChange={(e) => update(spec.key, e.target.value)}
            placeholder={"Tell us " + label.toLowerCase()}
          />
        ) : (
          <input
            type={
              spec.kind === "date"
                ? "date"
                : spec.kind === "weight"
                  ? "number"
                  : "text"
            }
            min={spec.kind === "weight" ? "0.01" : undefined}
            step={spec.kind === "weight" ? "0.01" : undefined}
            max={spec.kind === "weight" ? "9999" : undefined}
            required={spec.required}
            minLength={spec.min}
            maxLength={spec.max}
            value={value}
            onChange={(e) => update(spec.key, e.target.value)}
            placeholder={"Enter " + label.toLowerCase()}
          />
        )}
      </Field>
    </div>
  );
}
function Verification({ channel, value, update, proof, setProof, getToken }) {
  const [otp, setOtp] = useState(""),
    [sent, setSent] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [until, setUntil] = useState(0),
    [now, setNow] = useState(0);
  const verified = proof?.value === value && proof?.verified;
  useEffect(() => {
    if (!until) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [until]);
  const wait = Math.max(0, Math.ceil((until - now) / 1000));
  async function send() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const token = await getToken();
      const r = await api("/otp/send", {
        method: "POST",
        token,
        body: { channel, destination: value },
      });
      if (r.alreadyVerified) {
        setProof({ value, verified: true, mode: r.verificationMode });
      } else {
        setSent(true);
        setOtp("");
        setUntil(Date.now() + Number(r.resendAfterSeconds || 60) * 1000);
        setNow(Date.now());
        setMessage(
          r.simulated
            ? "Development OTP generated. Check the backend terminal."
            : "Verification code sent.",
        );
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function verify() {
    setBusy(true);
    setError("");
    try {
      const token = await getToken();
      const r = await api("/otp/verify", {
        method: "POST",
        token,
        body: { channel, otp },
      });
      setProof({ value, verified: r.verified, mode: r.verificationMode });
      setMessage(
        r.realContactVerified
          ? "Contact verified."
          : "Development verification completed.",
      );
      setOtp("");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="ndm-verify">
      <Field
        label={
          channel === "email" ? "Email address" : "Mobile / WhatsApp (+91)"
        }
        required
      >
        <input
          type={channel === "email" ? "email" : "tel"}
          required
          value={value}
          disabled={busy}
          autoComplete={channel === "email" ? "email" : "tel-national"}
          placeholder={
            channel === "email" ? "name@example.com" : "10-digit mobile number"
          }
          onChange={(e) => {
            update(channel, e.target.value);
            setProof(null);
            setSent(false);
            setOtp("");
            setMessage("");
            setUntil(0);
          }}
        />
      </Field>
      {verified ? (
        <span className="ndm-verified">
          <CheckCircle2 size={17} />{" "}
          {proof.mode === "DEV" ? "Verified (development)" : "Verified"}
        </span>
      ) : (
        <button
          type="button"
          className="ndm-btn outline"
          disabled={busy || !value || wait > 0}
          onClick={send}
        >
          {wait ? "Resend in " + wait + "s" : sent ? "Resend OTP" : "Send OTP"}
        </button>
      )}
      {sent && !verified && (
        <div className="ndm-inline">
          <input
            aria-label={channel + " OTP"}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={otp}
            placeholder="6-digit OTP"
            onChange={(e) =>
              setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
            }
          />
          <button
            type="button"
            className="ndm-btn"
            disabled={busy || otp.length !== 6}
            onClick={verify}
          >
            Verify
          </button>
        </div>
      )}
      {message && <small className="ndm-muted">{message}</small>}
      <ErrorNotice error={error} />
    </div>
  );
}
function PreviewFile({ file }) {
  const ref = useRef(null);
  useEffect(() => {
    const u = URL.createObjectURL(file);
    const img = ref.current;
    if (img) img.src = u;
    return () => {
      URL.revokeObjectURL(u);
    };
  }, [file]);
  return (
    <img ref={ref} className="ndm-upload-image" alt="Selected profile photo" />
  );
}
function Wizard({ masters, edit, initial }) {
  const navigate = useNavigate();
  const [verificationVersion, setVerificationVersion] = useState(0);
  const [step, setStep] = useState(0),
    [values, setValues] = useState(() =>
      initial?.values ? { ...initial.values } : {},
    ),
    [photos, setPhotos] = useState(() => initial?.photos || []),
    [primary, setPrimary] = useState(() =>
      Math.max(
        0,
        (initial?.photos || []).findIndex((p) => p.isPrimary),
      ),
    ),
    [consent, setConsent] = useState(false);
  const [emailProof, setEmailProof] = useState(null),
    [mobileProof, setMobileProof] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [complete, setComplete] = useState(null);
  const tokenRef = useRef(null),
    promiseRef = useRef(null),
    formRef = useRef(null);
  async function getToken() {
    if (tokenRef.current) return tokenRef.current;
    if (!promiseRef.current)
      promiseRef.current = api("/otp/session", { method: "POST", public: true })
        .then((r) => (tokenRef.current = r.registrationToken))
        .finally(() => {
          promiseRef.current = null;
        });
    return promiseRef.current;
  }
  function update(key, value) {
    setValues((prev) => {
      const next = { ...prev, [key]: value };
      if (!key.endsWith("Other")) next[key + "Other"] = "";
      for (const f of sections.flat())
        if (f.parent === key) {
          delete next[f.key];
          delete next[f.key + "Other"];
        }
      if (key === "partnerAgeMin") delete next.partnerAgeMax;
      if (key === "partnerHeightMin") delete next.partnerHeightMax;
      return next;
    });
  }
  function clear() {
    if (!confirm("Clear all entries in this form?")) return;
    setValues(initial?.values ? { ...initial.values } : {});
    setPhotos(initial?.photos || []);
    setPrimary(
      Math.max(
        0,
        (initial?.photos || []).findIndex((p) => p.isPrimary),
      ),
    );
    setConsent(false);
    setEmailProof(null);
    setMobileProof(null);
    tokenRef.current = null;
    setVerificationVersion((v) => v + 1);
    setStep(0);
    setError("");
  }
  function addFiles(e) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    setError("");
    if (photos.length + files.length > 3) {
      setError("You can upload a maximum of three photos.");
      return;
    }
    if (
      files.some(
        (f) =>
          !["image/jpeg", "image/png"].includes(f.type) ||
          f.size > 5 * 1024 * 1024 ||
          f.size === 0,
      )
    ) {
      setError("Choose JPG, JPEG or PNG photos up to 5 MB each.");
      return;
    }
    setPhotos((p) => [...p, ...files.map((file) => ({ file }))]);
  }
  function removePhoto(i) {
    setPhotos((p) => p.filter((_, j) => i !== j));
    setPrimary((p) => (p === i ? 0 : p > i ? p - 1 : p));
  }
  function formValues() {
    const data = {};
    for (const f of sections.flat()) {
      const v = values[f.key];
      if (v !== undefined && v !== null && v !== "") data[f.key] = v;
      if (f.other && values[f.key + "Other"])
        data[f.key + "Other"] = values[f.key + "Other"];
    }
    data.languages = values.languages || [];
    if (values.languagesOther) data.languagesOther = values.languagesOther;
    return data;
  }
  async function submit(e) {
    e.preventDefault();
    setError("");
    if (
      step === 0 &&
      !edit &&
      (!emailProof?.verified ||
        !mobileProof?.verified ||
        emailProof.value !== values.email ||
        mobileProof.value !== values.mobile)
    ) {
      setError(
        "Verify both the email address and mobile number before continuing.",
      );
      return;
    }
    if (step < 4) {
      setStep((s) => s + 1);
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (photos.length < 1 || !consent) {
      setError("Add at least one photo and accept the declaration.");
      return;
    }
    if (
      !edit &&
      (!values.password || values.password !== values.confirmPassword)
    ) {
      setError("Passwords must match.");
      return;
    }
    setBusy(true);
    try {
      const body = new FormData(),
        data = formValues();
      if (edit) {
        if (
          !confirm(
            "Submit the updated biodata for admin review? You will be signed out until approved.",
          )
        ) {
          setBusy(false);
          return;
        }
        let uploadIndex = 0;
        const photoOrder = photos.map((p) =>
          p.file
            ? { uploadIndex: uploadIndex++ }
            : { photoId: String(p.photoId) },
        );
        body.append(
          "edit",
          JSON.stringify({
            revision: String(initial.revision),
            biodata: data,
            photoOrder,
            primaryPhotoIndex: primary,
            consent: true,
          }),
        );
      } else {
        body.append(
          "biodata",
          JSON.stringify({
            ...data,
            email: values.email,
            mobile: values.mobile,
            password: values.password,
            confirmPassword: values.confirmPassword,
            consent: true,
            primaryPhotoIndex: primary,
          }),
        );
      }
      photos
        .filter((p) => p.file)
        .forEach((p) => body.append("photos", p.file));
      const result = await api(
        edit ? "/members/me/profile" : "/biodata/register",
        {
          method: edit ? "PUT" : "POST",
          body,
          ...(!edit ? { token: await getToken() } : {}),
        },
      );
      setValues({});
      setPhotos([]);
      setComplete(result);
      tokenRef.current = null;
      if (edit) {
        navigate("/login?review=submitted", { replace: true });
        clearSession();
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (complete)
    return (
      <div className="ndm-panel ndm-success">
        <CheckCircle2 size={54} />
        <h2>Biodata submitted successfully</h2>
        <p>
          Your profile is pending administrator review. You will be notified
          when an administrator approves your profile.
        </p>
        {complete.matrimonyId && (
          <strong>Matrimony ID: {complete.matrimonyId}</strong>
        )}
        <Link to="/" className="ndm-btn">
          Back to Home
        </Link>
      </div>
    );
  return (
    <div className="ndm-wizard" ref={formRef}>
      <div className="ndm-wizard-head">
        <div className="ndm-between">
          <strong>Step {step + 1} of 5</strong>
          <button type="button" className="ndm-link" onClick={clear}>
            Clear form
          </button>
        </div>
        <div className="ndm-progress">
          <span style={{ width: (step + 1) * 20 + "%" }} />
        </div>
        <div className="ndm-steps">
          {steps.map((name, i) => {
            const Icon = icons[i];
            return (
              <button
                key={name}
                className={step === i ? "active" : ""}
                disabled={i > step || busy}
                onClick={() => {
                  setStep(i);
                  setError("");
                }}
                aria-current={i === step ? "step" : undefined}
              >
                <Icon size={23} />
                <span>{name}</span>
              </button>
            );
          })}
        </div>
      </div>
      <form className="ndm-wizard-body" onSubmit={submit}>
        <h2>{headings[step]}</h2>
        <ErrorNotice error={error} />
        {step < 4 ? (
          <>
            <div className="ndm-field-grid">
              {sections[step].map((spec) => (
                <FormField
                  key={spec.key}
                  spec={spec}
                  values={values}
                  update={update}
                  masters={masters}
                />
              ))}
            </div>
            {step === 0 && (
              <>
                <h3>Languages known</h3>
                <div className="ndm-language-list">
                  {masters.languages?.map((o) => (
                    <label className="ndm-check" key={o.id}>
                      <input
                        type="checkbox"
                        checked={(values.languages || [])
                          .map(String)
                          .includes(String(o.id))}
                        onChange={(e) => {
                          const current = (values.languages || []).map(Number);
                          setValues((v) => ({
                            ...v,
                            languages: e.target.checked
                              ? [...current, o.id]
                              : current.filter((id) => id !== o.id),
                            ...(o.requiresOther && !e.target.checked
                              ? { languagesOther: "" }
                              : {}),
                          }));
                        }}
                      />
                      {o.label}
                    </label>
                  ))}
                </div>
                {masters.languages?.some(
                  (o) =>
                    o.requiresOther &&
                    (values.languages || []).map(String).includes(String(o.id)),
                ) && (
                  <Field label="Other language(s)" required>
                    <input
                      required
                      maxLength={150}
                      value={values.languagesOther || ""}
                      onChange={(e) =>
                        setValues((v) => ({
                          ...v,
                          languagesOther: e.target.value,
                        }))
                      }
                    />
                  </Field>
                )}
                <h3>Location & contact verification</h3>
                <div className="ndm-field-grid">
                  {edit ? (
                    <>
                      <Field label="Email address">
                        <input readOnly value={values.email || ""} />
                      </Field>
                      <Field label="Mobile">
                        <input readOnly value={values.mobile || ""} />
                      </Field>
                      <p className="ndm-muted ndm-wide">
                        Contact changes require separate verification and are
                        not available in this edit form.
                      </p>
                    </>
                  ) : (
                    <>
                      <Verification
                        key={"mobile" + verificationVersion}
                        channel="mobile"
                        value={values.mobile || ""}
                        update={update}
                        proof={mobileProof}
                        setProof={setMobileProof}
                        getToken={getToken}
                      />
                      <Verification
                        key={"email" + verificationVersion}
                        channel="email"
                        value={values.email || ""}
                        update={update}
                        proof={emailProof}
                        setProof={setEmailProof}
                        getToken={getToken}
                      />
                      <button
                        type="button"
                        className="ndm-link ndm-wide"
                        onClick={() => {
                          tokenRef.current = null;
                          setVerificationVersion((v) => v + 1);
                          setEmailProof(null);
                          setMobileProof(null);
                          setError(
                            "Verification session reset. Request new codes for both contacts.",
                          );
                        }}
                      >
                        Restart contact verification
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </>
        ) : (
          <>
            <p className="ndm-muted">
              Upload 1–3 clear JPG, JPEG or PNG photos (up to 5 MB each). Select
              your primary photo.
            </p>
            <div className="ndm-photo-grid">
              {photos.map((p, i) => (
                <div
                  className="ndm-photo-upload"
                  key={p.photoId || p.file.name + i}
                >
                  {p.file ? (
                    <PreviewFile file={p.file} />
                  ) : (
                    <Photo url={p.url} alt={"Profile photo " + (i + 1)} />
                  )}
                  <div className="ndm-between">
                    <button
                      type="button"
                      className="ndm-link"
                      onClick={() => setPrimary(i)}
                    >
                      <Star size={16} />{" "}
                      {primary === i ? "Primary" : "Make primary"}
                    </button>
                    <button
                      type="button"
                      className="ndm-link"
                      aria-label={"Remove photo " + (i + 1)}
                      onClick={() => removePhoto(i)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
              {photos.length < 3 && (
                <label className="ndm-upload">
                  <ImagePlus size={32} /> Add photo
                  <input
                    type="file"
                    accept="image/jpeg,image/png"
                    onChange={addFiles}
                  />
                </label>
              )}
            </div>
            {!edit && (
              <div className="ndm-field-grid">
                <Field
                  label="Create password"
                  required
                  hint="Minimum 8 characters"
                >
                  <Password
                    required
                    minLength={8}
                    maxLength={128}
                    autoComplete="new-password"
                    value={values.password || ""}
                    onChange={(v) => update("password", v)}
                  />
                </Field>
                <Field label="Confirm password" required>
                  <Password
                    required
                    minLength={8}
                    maxLength={128}
                    autoComplete="new-password"
                    value={values.confirmPassword || ""}
                    onChange={(v) => update("confirmPassword", v)}
                  />
                </Field>
              </div>
            )}
            <div className="ndm-panel compact">
              <h3>Review your details</h3>
              <p>
                {values.fullName} · {values.currentCity} · {values.email}
              </p>
              <p className="ndm-muted">
                All submitted biodata and photos will be reviewed before member
                login is enabled.
              </p>
            </div>
            <label className="ndm-check">
              <input
                type="checkbox"
                required
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />{" "}
              I confirm my details are accurate, I am at least 18 years old, and
              I consent to using this biodata for matrimonial matching and
              administrator review.
            </label>
          </>
        )}
        <div className="ndm-between ndm-actions">
          <button
            type="button"
            className="ndm-btn outline"
            disabled={step === 0 || busy}
            onClick={() => {
              setError("");
              setStep((x) => x - 1);
            }}
          >
            Previous
          </button>
          <button className="ndm-btn" disabled={busy}>
            {busy
              ? "Submitting…"
              : step === 4
                ? "Submit for admin review"
                : "Next step"}
          </button>
        </div>
      </form>
    </div>
  );
}
export default function ProfileForm({ edit = false }) {
  const masters = useResource("/masters", { public: true }),
    own = useResource(edit ? "/members/me/profile" : null);
  return (
    <Resource resource={masters}>
      {(data) =>
        edit ? (
          <Resource resource={own}>
            {(profile) => <Wizard masters={data} edit initial={profile} />}
          </Resource>
        ) : (
          <Wizard masters={data} />
        )
      }
    </Resource>
  );
}
