import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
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
import CareerPicker, { occupationChoice, uniqueOptions } from "./CareerPicker";
import { useAppDispatch, useAppSelector } from "../hooks/useRedux";
import { clearDraft, replaceDraft, selectDraftValues } from "../features/biodata/biodataDraftSlice";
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
  const label = spec.label || names[spec.key] || title(spec.key);
  return (
    <div className="ndm-field-wrap">
      <Field label={label} required={required}>
        <select
          aria-label={search ? label : undefined}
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
                  ? (spec.placeholder || "Any / not specified")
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

const groups = [
  [
    [
      "Basic information",
      "profileFor",
      "fullName",
      "dateOfBirth",
      "timeOfBirth",
      "placeOfBirth",
      "gender",
      "caste",
      "subCommunity",
      "maritalStatus",
      "height",
      "weight",
      "weightUnit",
      "physicalStatus",
      "motherTongue",
      "languages",
    ],
    [
      "Heritage & horoscope",
      "rashi",
      "nakshatra",
      "gotra",
      "kuladevaru",
      "kujaDosham",
    ],
    ["Lifestyle", "eatingHabits", "smokingHabits", "drinkingHabits"],
    [
      "Location & contact",
      "nativeState",
      "nativeDistrict",
      "currentCity",
      "mobile",
      "email",
      "alternateContactNumber",
      "aboutMe",
    ],
  ],
  [
    ["Education", "education", "course", "institution", "educationDetail"],
    [
      "Career",
      "employmentStatus",
      "employmentSector",
      "occupationId",
      "occupationDetail",
      "employer",
      "workLocation",
      "annualIncome",
      "citizenshipId",
    ],
  ],
  [
    [
      "Parents' Details",
      "fatherName",
      "fatherOccupation",
      "motherName",
      "motherOccupation",
      "fatherBedagu",
      "motherBedagu",
    ],
    ["Family Information", "familyType", "familyLocation"],
    [
      "Sibling Details",
      "brothersCount",
      "sistersCount",
      "marriedBrothersCount",
      "marriedSistersCount",
    ],
    ["About Family", "familyAbout"],
  ],
  [
    [
      "Basic preferences",
      "partnerMaritalStatus",
      "partnerAgeMin",
      "partnerAgeMax",
      "partnerHeightMin",
      "partnerHeightMax",
      "partnerMotherTongue",
      "partnerPhysicalStatus",
      "partnerCaste",
      "partnerSubCommunity",
    ],
    [
      "Lifestyle preferences",
      "partnerEatingHabits",
      "partnerDrinkingHabits",
      "partnerSmokingHabits",
    ],
    ["Horoscope preferences", "partnerRashi", "partnerNakshatra", "partnerKujaDosham"],
    [
      "Education & career preferences",
      "partnerQualifications",
      "partnerCourses",
      "partnerEducation",
      "partnerEmploymentStatus",
      "partnerEmploymentSector",
      "partnerOccupations",
      "partnerAnnualIncome",
    ],
    [
      "Location preferences",
      "partnerNativeState",
      "partnerNativeDistrict",
      "partnerLocation",
      "partnerCitizenship",
    ],
    ["Partner expectations", "partnerExpectations"],
  ],
];
Object.assign(names, {
  profileFor: "Profile created by",
  fullName: "Full name",
  dateOfBirth: "Date of birth",
  timeOfBirth: "Time of birth",
  placeOfBirth: "Place of birth",
  maritalStatus: "Marital status",
  physicalStatus: "Physical status",
  motherTongue: "Mother tongue",
  currentCity: "Current city",
  employmentStatus: "Employment status",
  subCommunity: "Sub-caste",
  gotra: "Gotra / Gothra",
  kuladevaru: "Kuladevaru / Family deity",
  nakshatra: "Star / Nakshatra",
  rashi: "Rashi / Raasi",
  weight: "Weight (optional)",
  weightUnit: "Unit",
  languages: "Languages known",
  mobile: "Mobile / WhatsApp (+91)",
  email: "Email address",
  alternateContactNumber: "Alternate contact number (optional)",
  institution: "College / Institution",
  educationDetail: "Education in Detail",
  occupationDetail: "Occupation in Detail",
  employmentSector: "Employment sector",
  annualIncome: "Annual income range",
  occupation: "Occupation / Designation",
  occupationId: "Occupation / Designation",
  partnerOccupations: "Occupation / Designation",
  employer: "Company / Business name",
  citizenshipId: "Citizenship",
  fatherName: "Father's name",
  fatherOccupation: "Father's occupation",
  motherName: "Mother's name",
  motherOccupation: "Mother's occupation",
  fatherBedagu: "Father's Bedagu",
  motherBedagu: "Mother's Bedagu",
  brothersCount: "No. of brothers",
  sistersCount: "No. of sisters",
  marriedBrothersCount: "No. of brothers married",
  marriedSistersCount: "No. of sisters married",
  partnerMaritalStatus: "Marital status",
  partnerAgeMin: "Minimum age (years)",
  partnerAgeMax: "Maximum age (years)",
  partnerMotherTongue: "Mother tongue",
  partnerPhysicalStatus: "Physical status",
  partnerCaste: "Caste",
  partnerSubCommunity: "Sub-caste",
  partnerEatingHabits: "Eating habits",
  partnerDrinkingHabits: "Drinking habits",
  partnerSmokingHabits: "Smoking habits",
  partnerRashi: "Raashi",
  partnerNakshatra: "Star / Nakshatra",
  partnerKujaDosham: "Kuja Dosham",
  partnerQualifications: "Preferred qualifications",
  partnerCourses: "Course / Specialisation",
  partnerEducation: "Additional education preference",
  partnerEmploymentStatus: "Employment status",
  partnerEmploymentSector: "Employed in",
  partnerOccupation: "Occupation / Designation",
  partnerAnnualIncome: "Annual income range",
  partnerLocation: "Preferred city / town",
  partnerCitizenship: "Citizenship",
  partnerExpectations: "Describe your expectations",
});
const specs = Object.fromEntries(sections.flat().map((s) => [s.key, s]));
specs.languages = {
  key: "languages",
  kind: "masterList",
  group: "languages",
  other: true,
};
const radioKeys = new Set([
  "gender",
  "physicalStatus",
  "kujaDosham",
  "eatingHabits",
  "smokingHabits",
  "drinkingHabits",
]);
const wideKeys = new Set([
  "physicalStatus",
  "kujaDosham",
  "eatingHabits",
  "smokingHabits",
  "drinkingHabits",
  "aboutMe",
  "familyAbout",
  "partnerMaritalStatus",
  "partnerQualifications",
  "partnerCourses",
  "partnerOccupations",
  "partnerEducation",
  "partnerExpectations",
]);
const textareas = new Set(["aboutMe", "familyAbout", "partnerExpectations"]);
const minKeys = {
  partnerAgeMax: "partnerAgeMin",
  partnerHeightMax: "partnerHeightMin",
};
const countKeys = {
  marriedBrothersCount: "brothersCount",
  marriedSistersCount: "sistersCount",
};
const label = (k) => names[k] || title(k);
const has = (v) => v !== undefined && v !== null && String(v).trim() !== "";
const find = (options, id) => options?.find((o) => String(o.id) === String(id));
const numberValue = (o) =>
  o?.numericValue == null ? null : Number(o.numericValue);
const contactValid = (channel, v) =>
  channel === "email"
    ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || "").trim()) &&
      String(v).length <= 254
    : /^[6-9]\d{9}$/.test(
        String(v || "")
          .replace(/^\+91\s*/, "")
          .replace(/\s/g, ""),
      );
function ageOnDate(value, today = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return null;
  const birth = new Date(value + "T00:00:00Z");
  if (!Number.isFinite(+birth) || birth.toISOString().slice(0, 10) !== value)
    return null;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(today);
  const n = (type) => Number(parts.find((p) => p.type === type).value);
  return (
    n("year") -
    birth.getUTCFullYear() -
    Number(
      n("month") < birth.getUTCMonth() + 1 ||
        (n("month") === birth.getUTCMonth() + 1 &&
          n("day") < birth.getUTCDate()),
    )
  );
}
function ageLimit(age) {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const n = (t) => Number(p.find((x) => x.type === t).value);
  const year = n("year") - age,
    month = n("month"),
    day = Math.min(n("day"), new Date(Date.UTC(year, month, 0)).getUTCDate());
  return [
    year,
    String(month).padStart(2, "0"),
    String(day).padStart(2, "0"),
  ].join("-");
}
const emptyOtp = () => ({
  sent: false,
  until: 0,
  expires: 0,
  verified: false,
  locked: false,
  lockedUntil: 0,
  message: "",
  error: "",
  code: "",
});
function Verification({
  channel,
  value,
  update,
  state,
  setState,
  getToken,
  resetSession,
  disabled,
}) {
  const [busy, setBusy] = useState(false),
    [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const patch = (x) => setState((s) => ({ ...s, ...x }));
  const wait = Math.max(0, Math.ceil((state.until - now) / 1000));
  const expires = Math.max(0, Math.ceil((state.expires - now) / 1000));
  const verified = state.verified && state.value === value;
  const locked =
    state.locked && state.value === value && state.lockedUntil > now;
  async function send() {
    if (!contactValid(channel, value)) {
      patch({ error: "Enter a valid " + label(channel).toLowerCase() + "." });
      return;
    }
    setBusy(true);
    patch({ error: "", message: "" });
    try {
      const r = await api("/otp/send", {
        method: "POST",
        token: await getToken(),
        body: { channel, destination: value },
      });
      if (r.alreadyVerified)
        patch({ value, verified: true, mode: r.verificationMode, error: "" });
      else
        patch({
          value,
          sent: true,
          code: "",
          until: Date.now() + Number(r.resendAfterSeconds || 60) * 1000,
          expires: new Date(r.expiresAt).getTime() || Date.now() + 300000,
          message: r.simulated
            ? "Development OTP sent. Check the backend terminal."
            : "Verification code sent.",
        });
    } catch (e) {
      if (e.code === "INVALID_REGISTRATION_SESSION") resetSession();
      else
        patch({
          value,
          error: e.message,
          locked: e.code === "OTP_LOCKED",
          lockedUntil: e.code === "OTP_LOCKED" ? Date.now() + 3600000 : 0,
          ...(e.code === "OTP_COOLDOWN" ? { until: Date.now() + 60000 } : {}),
        });
    } finally {
      setBusy(false);
    }
  }
  async function verify() {
    if (!/^\d{6}$/.test(state.code)) return;
    setBusy(true);
    patch({ error: "", message: "" });
    try {
      const r = await api("/otp/verify", {
        method: "POST",
        token: await getToken(),
        body: { channel, otp: state.code },
      });
      patch({
        value,
        verified: r.verified,
        mode: r.verificationMode,
        code: "",
        message: r.realContactVerified
          ? "Contact verified."
          : "Development verification completed.",
      });
    } catch (e) {
      if (e.code === "INVALID_REGISTRATION_SESSION") resetSession();
      else
        patch({
          value,
          error: e.message,
          locked: e.code === "OTP_LOCKED",
          lockedUntil: e.code === "OTP_LOCKED" ? Date.now() + 3600000 : 0,
          code: "",
          ...(e.code === "OTP_EXPIRED" ? { expires: 0 } : {}),
        });
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="bio-contact">
      <div className="ndm-between">
        <label htmlFor={"bio-" + channel}>{label(channel)} *</label>
        <span className={"bio-status " + (verified ? "verified" : "")}>
          {verified
            ? state.mode === "DEV"
              ? "Verified (development)"
              : "Verified"
            : "Not verified"}
        </span>
      </div>
      <div className="bio-contact-row">
        <input
          id={"bio-" + channel}
          type={channel === "email" ? "email" : "tel"}
          value={value || ""}
          disabled={disabled || busy}
          autoComplete={channel === "email" ? "email" : "tel-national"}
          placeholder={
            channel === "email"
              ? "Enter email address"
              : "10-digit mobile number"
          }
          onChange={(e) => {
            update(channel, e.target.value);
            setState(emptyOtp());
          }}
        />
        {!verified && (
          <button
            type="button"
            className="ndm-btn"
            disabled={
              disabled ||
              busy ||
              locked ||
              wait > 0 ||
              !contactValid(channel, value)
            }
            onClick={send}
          >
            {wait > 0
              ? "Resend in " + wait + "s"
              : state.sent
                ? "Resend OTP"
                : "Send OTP"}
          </button>
        )}
      </div>
      {!verified && !locked && state.sent && expires > 0 && (
        <div className="bio-contact-row">
          <input
            aria-label={channel + " OTP"}
            inputMode="numeric"
            autoComplete="one-time-code"
            value={state.code}
            disabled={busy || disabled}
            placeholder="Enter 6-digit OTP"
            maxLength={6}
            onChange={(e) => patch({ code: e.target.value.replace(/\D/g, "") })}
          />
          <button
            type="button"
            className="ndm-btn outline"
            disabled={busy || disabled || state.code.length !== 6}
            onClick={verify}
          >
            Verify OTP
          </button>
        </div>
      )}
      {!verified && state.sent && !locked && (
        <small>
          {expires
            ? "Code expires in " +
              Math.floor(expires / 60) +
              ":" +
              String(expires % 60).padStart(2, "0")
            : "OTP expired. Request a new code."}{" "}
          · Maximum 3 incorrect attempts.
        </small>
      )}
      {state.message && <small>{state.message}</small>}
      {state.error && (
        <p className="bio-error" role="alert">
          {state.error}
        </p>
      )}
    </div>
  );
}
function PreviewFile({ file }) {
  const ref = useRef(null);
  useEffect(() => {
    const u = URL.createObjectURL(file);
    if (ref.current) ref.current.src = u;
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return (
    <img ref={ref} className="ndm-upload-image" alt="Selected profile photo" />
  );
}
function defaults(masters, initial) {
  const v = { ...(initial?.values || {}) };
  // Restore an old accidental minimum as a genuinely blank optional weight.
  if (Number(v.weight) === 0.01) {
    v.weight = "";
    v.weightUnit = "";
    v.weightUnitOther = "";
  }
  if (!v.weightUnit)
    v.weightUnit = masters.weightUnits?.find((o) => o.code === "KG")?.id ?? "";
  for (const k of [
    "brothersCount",
    "sistersCount",
    "marriedBrothersCount",
    "marriedSistersCount",
  ]) {
    if (v[k] == null)
      v[k] =
        masters[specs[k].group]?.find((o) => Number(o.numericValue) === 0)
          ?.id ?? "";
  }
  if (!v.partnerQualifications?.length && v.partnerQualification) {
    v.partnerQualifications = [v.partnerQualification];
    v.partnerQualificationsOther = v.partnerQualificationOther;
  }
  // Existing free-text profiles and saved drafts are restored without loss.
  if (!v.occupationId && v.occupation) {
    if (!v.occupationDetail) v.occupationDetail=v.occupation;
    const job = occupationChoice(masters.occupations || [],v.occupation);
    if(job){v.occupationId=job.id;if(job.requiresOther)v.occupationIdOther=v.occupation;}
  }
  if (!v.partnerOccupations?.length && v.partnerOccupation) {
    const job=occupationChoice(masters.occupations || [],v.partnerOccupation);
    if(job){v.partnerOccupations=[job.id];if(job.requiresOther)v.partnerOccupationsOther=v.partnerOccupation;}
  }
  return v;
}
function Wizard({ masters, edit, initial }) {
  const navigate = useNavigate(),
    formRef = useRef(null),
    tokenRef = useRef(null),
    promiseRef = useRef(null);
  const dispatch = useAppDispatch();
  const draftValues = useAppSelector(selectDraftValues);
  const [editedValues, setEditedValues] = useState(() => defaults(masters, initial));
  // The public registration uses Redux for ordinary fields. Passwords never enter it.
  const [passwords, setPasswords] = useState({ password: "", confirmPassword: "" });
  const baseValues = edit ? editedValues : defaults(masters, { values: draftValues });
  const values = { ...baseValues, ...passwords };
  const [restored, setRestored] = useState(() => !edit && Object.keys(draftValues).length > 0);
  // Start on Personal because registration proof is not persisted. All later
  // step field values remain in the draft and will be there after re-verification.
  const [step, setStep] = useState(0),
    [photos, setPhotos] = useState(initial?.photos || []),
    [primary, setPrimary] = useState(
      Math.max(
        0,
        (initial?.photos || []).findIndex((p) => p.isPrimary),
      ),
    ),
    [consent, setConsent] = useState(false);
  // Contact disclosure requires a separate, explicit opt-in. Do not restore
  // this decision from the draft or change an existing member's choice on edit.
  const [contactSharingConsent, setContactSharingConsent] = useState(false);
  const [mobileOtp, setMobileOtp] = useState(emptyOtp),
    [emailOtp, setEmailOtp] = useState(emptyOtp),
    [busy, setBusy] = useState(false),
    [complete, setComplete] = useState(null),
    [errors, setErrors] = useState({}),
    [serverError, setServerError] = useState(""),
    [children, setChildren] = useState({}),
    [childRetry, setChildRetry] = useState(0);
  const generation = useRef(0);
  async function getToken() {
    if (tokenRef.current) return tokenRef.current;
    const current = generation.current;
    if (!promiseRef.current)
      promiseRef.current = api("/otp/session", { method: "POST", public: true })
        .then((r) => {
          if (current !== generation.current)
            throw new Error("Verification session changed.");
          return (tokenRef.current = r.registrationToken);
        })
        .finally(() => {
          if (current === generation.current) promiseRef.current = null;
        });
    return promiseRef.current;
  }
  function resetSession() {
    generation.current++;
    tokenRef.current = null;
    promiseRef.current = null;
    setMobileOtp(emptyOtp());
    setEmailOtp(emptyOtp());
    setServerError(
      "Verification session expired. Please request new OTPs for mobile and email.",
    );
  }
  const childPaths = JSON.stringify([
    ...["nativeState", "partnerNativeState"]
      .filter((k) => has(values[k]))
      .map((k) => "/masters/states/" + values[k] + "/districts"),
    ...new Set(
      [values.education, ...(values.partnerQualifications || [])]
        .filter(has)
        .map((id) => "/masters/qualifications/" + id + "/courses"),
    ),
  ]);
  useEffect(() => {
    const controller = new AbortController();
    const paths = JSON.parse(childPaths);
    Promise.all(
      paths.map(async (path) => {
        try {
          const r = await api(path, {
            public: true,
            signal: controller.signal,
          });
          return [path, { options: r.options || [] }];
        } catch (e) {
          return [path, { error: e.message }];
        }
      }),
    ).then((entries) => {
      if (!controller.signal.aborted) setChildren(Object.fromEntries(entries));
    });
    return () => controller.abort();
  }, [childPaths, childRetry]);
  function pathsFor(key) {
    if (key === "nativeDistrict" || key === "partnerNativeDistrict")
      return has(values[specs[key].parent])
        ? ["/masters/states/" + values[specs[key].parent] + "/districts"]
        : [];
    if (key === "course")
      return has(values.education)
        ? ["/masters/qualifications/" + values.education + "/courses"]
        : [];
    if (key === "partnerCourses")
      return (values.partnerQualifications || []).map(
        (id) => "/masters/qualifications/" + id + "/courses",
      );
    return [];
  }
  function optionsFor(key) {
    const s = specs[key];
    if (!s) return [];
    const paths = pathsFor(key);
    let options =
      s.parent || key === "partnerCourses"
        ? paths.flatMap((path) => (children[path]?.options || []).map(o=>key==="partnerCourses" ? {
            ...o,category:find(masters.qualifications,path.split("/")[3])?.label
          } : o))
        : masters[s.group] || [];
    if (minKeys[key]) {
      const n = numberValue(find(masters[s.group], values[minKeys[key]]));
      if (n != null)
        options = options.filter(
          (o) => numberValue(o) != null && numberValue(o) >= n,
        );
    }
    if (countKeys[key]) {
      const total = find(masters.siblingCounts, values[countKeys[key]]);
      const n = total?.requiresOther
        ? Number(values[countKeys[key] + "Other"])
        : numberValue(total);
      options = options.filter(
        (o) => numberValue(o) != null && numberValue(o) <= (n ?? 0),
      );
    }
    return uniqueOptions(options);
  }
  function isRequired(key) {
    return Boolean(
      specs[key]?.required ||
      (key === "weightUnit" && has(values.weight)) ||
      (key === "occupationId" &&
        ["EMPLOYED", "SELF_EMPLOYED_BUSINESS"].includes(
          find(masters.employmentStatuses, values.employmentStatus)?.code,
        )) ||
      ["mobile", "email"].includes(key),
    );
  }
  function update(key, value) {
    setErrors((e) => {
      const next = { ...e };
      delete next[key];
      delete next[key + "Other"];
      return next;
    });
    if (key === "password" || key === "confirmPassword") {
      setPasswords((prev) => ({ ...prev, [key]: value }));
      return;
    }
    const applyUpdate = (prev) => {
      const next = { ...prev, [key]: value };
      if (!key.endsWith("Other") && !Array.isArray(value))
        next[key + "Other"] = "";
      for (const spec of Object.values(specs))
        if (spec.parent === key) {
          next[spec.key] = "";
          next[spec.key + "Other"] = "";
        }
      if (key === "occupationId") delete next.occupation;
      if (key === "partnerOccupations") delete next.partnerOccupation;
      if (Array.isArray(value) && !value.some(id=>find(optionsFor(key),id)?.requiresOther)) delete next[key+"Other"];
      if (key === "partnerQualifications") {
        delete next.partnerQualification;
        delete next.partnerQualificationOther;
        const validCourses = new Set(
          value
            .flatMap(
              (id) =>
                children["/masters/qualifications/" + id + "/courses"]
                  ?.options || [],
            )
            .map((o) => String(o.id)),
        );
        next.partnerCourses = (prev.partnerCourses || []).filter((id) =>
          validCourses.has(String(id)),
        );
        if (!next.partnerCourses.length) next.partnerCoursesOther = "";
      }
      for (const [max, min] of Object.entries(minKeys))
        if (key === min) next[max] = "";
      for (const [married, total] of Object.entries(countKeys))
        if (key === total || key === total + "Other")
          next[married] =
            masters.marriedSiblingCounts?.find(
              (o) => Number(o.numericValue) === 0,
            )?.id || "";
      return next;
    };
    if (edit) setEditedValues(applyUpdate);
    else dispatch(replaceDraft(applyUpdate(baseValues)));
  }
  function clear() {
    if (!confirm("Clear all entries in this form?")) return;
    resetForm();
    setComplete(null);
  }
  function resetForm() {
    if (edit) setEditedValues(defaults(masters, initial));
    else dispatch(clearDraft());
    setPasswords({ password: "", confirmPassword: "" });
    setRestored(false);
    setPhotos(initial?.photos || []);
    setPrimary(
      Math.max(
        0,
        (initial?.photos || []).findIndex((p) => p.isPrimary),
      ),
    );
    setConsent(false);
    setContactSharingConsent(false);
    generation.current++;
    tokenRef.current = null;
    promiseRef.current = null;
    setEmailOtp(emptyOtp());
    setMobileOtp(emptyOtp());
    setErrors({});
    setServerError("");
    setStep(0);
  }
  function validateStep(index) {
    const e = {};
    const error = (k, msg) => {
      e[k] = msg;
    };
    if (index < 4) {
      for (const k of groups[index].flatMap((g) => g.slice(1))) {
        const v = values[k],
          s = specs[k],
          req = isRequired(k);
        if (k === "mobile" || k === "email") {
          if (!edit) {
            const otp = k === "mobile" ? mobileOtp : emailOtp;
            if (!contactValid(k, v))
              error(k, "Enter a valid " + label(k).toLowerCase() + ".");
            else if (!otp.verified || otp.value !== v)
              error(k, "Verify this contact before continuing.");
          }
          continue;
        }
        if (req && !has(v)) {
          error(k, "This field is required.");
          continue;
        }
        if (!s || !has(v)) continue;
        if (s.kind === "master" || s.kind === "masterList") {
          const ids = Array.isArray(v) ? v : [v];
          const opts = optionsFor(k);
          if (k === "weightUnit" && !has(values.weight)) continue;
          if (ids.some((id) => !find(opts, id))) {
            error(k, "Select a valid database option.");
            continue;
          }
          if (ids.length > 30) error(k, "Select up to 30 options.");
          if (
            ids.some((id) => find(opts, id)?.requiresOther) &&
            ((k !== "partnerQualifications" && !has(values[k + "Other"])) ||
              String(values[k + "Other"] || "").trim().length > 150)
          )
            error(k, "Please specify the Other option.");
          if (
            ["brothersCount", "sistersCount"].includes(k) &&
            find(opts, v)?.requiresOther &&
            (!/^\d{1,2}$/.test(values[k + "Other"] || "") ||
              Number(values[k + "Other"]) < 11)
          )
            error(k, "Enter a count from 11 to 99.");
        } else if (s.kind === "date") {
          const age = ageOnDate(v);
          const min =
            find(masters.genders, values.gender)?.code === "MALE_GROOM"
              ? 21
              : 18;
          if (age == null || age < min || age > 120)
            error(
              k,
              "Enter a valid date of birth. Minimum age: " + min + " years.",
            );
        } else if (
          s.kind === "time" &&
          v !== "unknown" &&
          !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)
        )
          error(
            k,
            "Enter your time of birth or select Time of birth not known.",
          );
        else if (
          s.kind === "weight" &&
          (!/^\d{1,4}(\.\d{1,2})?$/.test(String(v)) ||
            Number(v) <= 0 ||
            Number(v) > 9999)
        )
          error(k, "Enter a positive weight with up to two decimal places.");
        else if (
          s.kind === "text" &&
          k !== "alternateContactNumber" &&
          (String(v).trim().length < (s.min || 1) ||
            String(v).trim().length > s.max)
        )
          error(k, "Enter " + (s.min || 1) + "–" + s.max + " characters.");
      }
    } else {
      if (
        photos.length < 1 ||
        photos.length > 3 ||
        primary < 0 ||
        primary >= photos.length
      )
        error(
          "photos",
          "Upload one to three photos and select a primary photo.",
        );
      if (!edit) {
        if (
          !values.password ||
          values.password.length < 8 ||
          new TextEncoder().encode(values.password).length > 128 ||
          !values.password.trim()
        )
          error(
            "password",
            "Use at least 8 characters and at most 128 UTF-8 bytes.",
          );
        if (
          !values.confirmPassword ||
          values.confirmPassword !== values.password
        )
          error("confirmPassword", "Passwords must match.");
      }
      if (!consent)
        error("consent", "Accept the declaration before submitting.");
    }
    return e;
  }
  function jump(index) {
    setStep(index);
    requestAnimationFrame(() =>
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  }
  function showErrors(index, e) {
    setErrors(e);
    jump(index);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const first = Object.keys(e)[0];
        const el = document.getElementById("bio-" + first);
        el?.scrollIntoView({ behavior: "instant", block: "center" });
        el?.focus({ preventScroll: true });
      }),
    );
  }
  function go(index) {
    if (busy) return;
    setServerError("");
    if (index > step) {
      for (let i = 0; i < index; i++) {
        const e = validateStep(i);
        if (Object.keys(e).length) {
          showErrors(i, e);
          return;
        }
      }
    }
    setErrors({});
    jump(index);
  }
  function addFiles(e) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (
      photos.length + files.length > 3 ||
      files.some(
        (f) =>
          !["image/jpeg", "image/png"].includes(f.type) ||
          !f.size ||
          f.size > 5 * 1024 * 1024,
      )
    ) {
      setErrors((x) => ({
        ...x,
        photos:
          "Choose one to three JPG, JPEG or PNG photos, maximum 5 MB each.",
      }));
      return;
    }
    setPhotos((p) => [...p, ...files.map((file) => ({ file }))]);
    setErrors((x) => ({ ...x, photos: "" }));
  }
  function removePhoto(i) {
    setPhotos((p) => p.filter((_, j) => i !== j));
    setPrimary((p) => (p === i ? 0 : p > i ? p - 1 : p));
  }
  function formValues() {
    const data = {};
    for (const s of Object.values(specs)) {
      const v = values[s.key];
      if (has(v)) data[s.key] = v;
      if (s.other && has(values[s.key + "Other"]))
        data[s.key + "Other"] = values[s.key + "Other"];
    }
    // Keep legacy data on editing even when a field is not rendered.
    if (values.partnerQualifications?.length) {
      delete data.partnerQualification;
      delete data.partnerQualificationOther;
    }
    if (values.occupationId) delete data.occupation;
    if (values.partnerOccupations?.length) delete data.partnerOccupation;
    if (!has(values.weight) || Number(values.weight) === 0.01) {
      delete data.weight;
      delete data.weightUnit;
      delete data.weightUnitOther;
    }
    return data;
  }
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    if (step < 4) {
      go(step + 1);
      return;
    }
    for (let i = 0; i < 5; i++) {
      const validation = validateStep(i);
      if (Object.keys(validation).length) {
        showErrors(i, validation);
        return;
      }
    }
    setErrors({});
    setServerError("");
    setBusy(true);
    try {
      const body = new FormData(),
        data = formValues();
      if (edit) {
        if (
          !confirm(
            "Submit the updated biodata for administrator review? You will be signed out until approved.",
          )
        )
          return;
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
      } else
        body.append(
          "biodata",
          JSON.stringify({
            ...data,
            email: values.email,
            mobile: values.mobile,
            password: values.password,
            confirmPassword: values.confirmPassword,
            consent: true,
            contactSharingConsent,
            primaryPhotoIndex: primary,
          }),
        );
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
      if (edit) {
        clearSession();
        navigate("/login?review=submitted", { replace: true });
        return;
      }
      resetForm();
      setComplete(result);
      requestAnimationFrame(() =>
        formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      );
    } catch (err) {
      if (
        [
          "INVALID_REGISTRATION_SESSION",
          "CONTACT_VERIFICATION_REQUIRED",
          "REGISTRATION_PROOF_UNAVAILABLE",
          "REAL_VERIFICATION_REQUIRED",
        ].includes(err.code)
      ) {
        resetSession();
        jump(0);
      } else {
        setServerError(err.message);
        const key = err.message?.split(":")[0];
        const idx = groups.findIndex((g) =>
          g.some((row) => row.slice(1).includes(key)),
        );
        if (idx >= 0) {
          setErrors({ [key]: err.message });
          jump(idx);
        }
      }
    } finally {
      setBusy(false);
    }
  }
  function field(key) {
    const s = specs[key],
      v = values[key] ?? "",
      required = isRequired(key),
      error = errors[key];
    const attrs = {
      id: "bio-" + key,
      name: key,
      "aria-invalid": !!error,
      "aria-describedby": error ? "bio-error-" + key : undefined,
    };
    if (["email", "mobile"].includes(key) && !edit)
      return (
        <div key={key}>
          <Verification
            channel={key}
            value={v}
            update={update}
            state={key === "email" ? emailOtp : mobileOtp}
            setState={key === "email" ? setEmailOtp : setMobileOtp}
            getToken={getToken}
            resetSession={resetSession}
            disabled={busy}
          />
          {error && (
            <p className="bio-error" id={"bio-error-" + key}>
              {error}
            </p>
          )}
        </div>
      );
    const options = optionsFor(key),
      paths = pathsFor(key),
      optionError = paths.find((path) => children[path]?.error);
    const pending = paths.some((path) => !children[path]);
    const disabled =
      busy ||
      ((s?.parent || key === "partnerCourses") &&
        (!paths.length || pending || !!optionError)) ||
      (key === "partnerHeightMax" && !has(values.partnerHeightMin)) ||
      (countKeys[key] && (!has(values[countKeys[key]]) || options.length <= 1));
    const picked = Array.isArray(v) ? v : has(v) ? [v] : [];
    const other =
      !!s?.other && picked.some((id) => find(options, id)?.requiresOther);
    const labelContent = (
      <>
        {label(key)}
        {required && " *"}
      </>
    );
    let control;
    if (radioKeys.has(key))
      control = (
        <fieldset
          className="bio-radio-row"
          aria-label={label(key)}
          aria-required={required || undefined}
          aria-invalid={!!error}
          aria-describedby={error ? "bio-error-" + key : undefined}
          id={attrs.id}
          tabIndex={-1}
        >
          {options.map((o) => (
            <label
              key={o.id}
              className={
                "bio-radio " + (String(v) === String(o.id) ? "selected" : "")
              }
            >
              <input
                type="radio"
                name={key}
                required={required}
                value={o.id}
                checked={String(v) === String(o.id)}
                disabled={disabled}
                onChange={() => update(key, o.id)}
              />
              {o.label}
            </label>
          ))}
        </fieldset>
      );
    else if (["education","course","employmentSector","occupationId","partnerQualifications","partnerCourses","partnerEmploymentSector","partnerOccupations"].includes(key))
      control = <CareerPicker label={label(key)} options={options} value={v} attrs={attrs} disabled={disabled}
        multiple={s.kind==="masterList"} optional={!required}
        placeholder={pending?"Loading options…":key==="partnerCourses"&&!paths.length?"Select qualifications first":key==="course"&&!paths.length?"Select highest qualification first":undefined}
        onChange={next=>update(key,next)}/>;
    else if (s?.kind === "masterList")
      control = (
        <>
          <select
            {...attrs}
            value=""
            disabled={disabled}
            onChange={(e) => {
              if (e.target.value)
                update(key, [...picked, Number(e.target.value)]);
            }}
          >
            <option value="">
              {pending
                ? "Loading options…"
                : key === "languages"
                  ? "Select a language to add"
                  : key === "partnerCourses" && !paths.length
                    ? "Select qualifications first"
                    : "Select " + label(key).toLowerCase() + " to add"}
            </option>
            {options
              .filter((o) => !picked.some((id) => String(id) === String(o.id)))
              .map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
          </select>
          <div className="bio-chips">
            {picked.map((id) => (
              <button
                type="button"
                key={id}
                disabled={busy}
                onClick={() =>
                  update(
                    key,
                    picked.filter((x) => x !== id),
                  )
                }
              >
                {find(options, id)?.label || "Selected option"}{" "}
                <span aria-hidden="true">×</span>
              </button>
            ))}
          </div>
          <small>
            {key === "languages"
              ? "Choose as many languages as you speak."
              : "Any — no preference selected."}
          </small>
        </>
      );
    else if (s?.kind === "master")
      control = (
        <select
          {...attrs}
          value={v}
          disabled={disabled}
          onChange={(e) =>
            update(key, e.target.value ? Number(e.target.value) : "")
          }
        >
          <option value="">
            {pending
              ? "Loading options…"
              : s.parent && !paths.length
                ? "Select " + label(s.parent).toLowerCase() + " first"
                : key.startsWith("partner")
                  ? "Any"
                  : "Select " + label(key).toLowerCase()}
          </option>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      );
    else if (key === "timeOfBirth")
      control = (
        <>
          <input
            {...attrs}
            type="time"
            value={v === "unknown" ? "" : v}
            disabled={busy || v === "unknown"}
            onChange={(e) => update(key, e.target.value)}
          />
          <label className="bio-check">
            <input
              type="checkbox"
              checked={v === "unknown"}
              disabled={busy}
              onChange={(e) => update(key, e.target.checked ? "unknown" : "")}
            />
            Time of birth not known
          </label>
        </>
      );
    else if (textareas.has(key))
      control = (
        <>
          <textarea
            {...attrs}
            rows={4}
            maxLength={s.max}
            value={v}
            disabled={busy}
            placeholder={
              key === "familyAbout"
                ? "e.g. We belong to a close-knit Devanga/Nekara family with traditional values and a modern outlook."
                : key === "partnerExpectations"
                  ? "e.g. Looking for an understanding, family-oriented partner who respects our traditions."
                  : "Tell us about yourself"
            }
            onChange={(e) => update(key, e.target.value)}
          />
          <div className="ndm-between bio-counter">
            <small>{key === "aboutMe" ? "Minimum 50 characters." : ""}</small>
            <small>
              {String(v).length} / {s.max}
            </small>
          </div>
        </>
      );
    else
      control = (
        <input
          {...attrs}
          type={
            key === "dateOfBirth"
              ? "date"
              : "text"
          }
          inputMode={key === "weight" ? "decimal" : undefined}
          max={
            key === "dateOfBirth"
              ? ageLimit(
                  find(masters.genders, values.gender)?.code === "MALE_GROOM"
                    ? 21
                    : 18,
                )
              : undefined
          }
          maxLength={s?.max}
          value={v}
          disabled={busy}
          readOnly={edit && ["email", "mobile"].includes(key)}
          placeholder={
            key === "subCommunity"
              ? "Enter your sub-caste"
              : key === "kuladevaru"
                ? "Enter family deity"
                : key === "occupationDetail"
                  ? "e.g. Senior Software Developer"
                  : key === "educationDetail"
                  ? "e.g. B.E. in Computer Science, VTU"
                  : key === "occupation"
                  ? "e.g. Software Engineer, Doctor, Teacher"
                  : "Enter " +
                    label(key).toLowerCase().replace(" (optional)", "")
          }
          onChange={(e) => update(key, e.target.value)}
        />
      );
    return (
      <div
        key={key}
        className={"bio-field " + (wideKeys.has(key) ? "ndm-wide" : "")}
      >
        <label htmlFor={radioKeys.has(key) ? undefined : "bio-" + key}>
          {labelContent}
        </label>
        {control}
        {key === "subCommunity" && (
          <small>Use the name of your sub-caste.</small>
        )}
        {other && (
          <>
            <label htmlFor={"bio-" + key + "Other"}>
              Specify {label(key).toLowerCase()}{key === "partnerQualifications" ? " (optional)" : " *"}
            </label>
            <input
              id={"bio-" + key + "Other"}
              value={values[key + "Other"] || ""}
              disabled={busy}
              maxLength={150}
              onChange={(e) => update(key + "Other", e.target.value)}
            />
          </>
        )}
        {optionError && (
          <p className="bio-error">
            {children[optionError].error}{" "}
            <button
              type="button"
              className="ndm-link"
              onClick={() => setChildRetry((x) => x + 1)}
            >
              Retry
            </button>
          </p>
        )}
        {error && (
          <p className="bio-error" id={"bio-error-" + key} role="alert">
            {error}
          </p>
        )}
      </div>
    );
  }
  function display(key) {
    const v = values[key],
      s = specs[key];
    if (!has(v)) return "—";
    if (s?.kind === "master" || s?.kind === "masterList")
      return (Array.isArray(v) ? v : [v])
        .map((id) => {
          const o = find(optionsFor(key), id);
          return o?.requiresOther
            ? values[key + "Other"] || o.label
            : o?.label || initial?.labels?.[key] || "Selected";
        })
        .join(", ");
    return String(v);
  }
  return (
    <div ref={formRef} className="bio-shell">
      {complete && (
        <div className="ndm-panel ndm-success bio-success" role="status">
          <CheckCircle2 size={42} />
          <h2>Biodata submitted successfully</h2>
          <p>
            Your biodata has been submitted for administrator review. You will
            receive an email once your profile is approved.
          </p>
          {complete.matrimonyId && (
            <strong>Matrimony ID: {complete.matrimonyId}</strong>
          )}
          <button
            type="button"
            className="ndm-link"
            onClick={() => setComplete(null)}
          >
            Dismiss
          </button>
        </div>
      )}
      <div className="ndm-wizard bio-wizard">
        <div className="ndm-wizard-head">
          <div className="ndm-between">
            <small>Step {step + 1} of 5</small>
            <button
              type="button"
              className="ndm-link"
              disabled={busy}
              onClick={clear}
            >
              Clear form
            </button>
          </div>
          <div className="ndm-progress">
            <span style={{ width: (step + 1) * 20 + "%" }} />
          </div>
          <div className="ndm-steps">
            {steps.map((name, i) => {
              const Icon = i < step ? CheckCircle2 : icons[i];
              return (
                <button
                  key={name}
                  type="button"
                  className={step === i ? "active" : i < step ? "done" : ""}
                  disabled={busy}
                  onClick={() => go(i)}
                  aria-current={i === step ? "step" : undefined}
                >
                  <Icon size={17} />
                  <span>{name}</span>
                </button>
              );
            })}
          </div>
        </div>
        <form noValidate onSubmit={submit}>
          <div className="ndm-wizard-body">
            <div className="ndm-between bio-heading">
              <h2>
                {step === 4 ? "Photo, password & submit" : headings[step]}
              </h2>
              <small>* Required fields</small>
            </div>
            {!edit && restored && (
              <div className="bio-note" role="status">
                Please verify your mobile and email again. Re-select photos and re-enter
                your password before submitting.
              </div>
            )}
            <ErrorNotice error={serverError} />
            {Object.values(errors).some(Boolean) && (
              <p className="bio-error" role="alert">
                Please correct the highlighted fields before continuing.
              </p>
            )}
            {step === 2 && (
              <p className="ndm-muted">
                Share your family background, heritage, cultural traditions and
                family values. All family details are optional.
              </p>
            )}
            {step === 3 && (
              <div className="bio-note">
                All partner preferences are optional. Select Any if you are open
                to different matches.
              </div>
            )}
            {step < 4 ? (
              groups[step].map(([heading, ...keys]) => (
                <section className="bio-group" key={heading}>
                  <h3>{heading}</h3>
                  <div className="ndm-field-grid">{keys.map(field)}</div>
                </section>
              ))
            ) : (
              <>
                <section className="bio-group">
                  <h3>Profile photos *</h3>
                  <small className="ndm-muted">
                    Minimum 1 photo, maximum 3 photos.
                  </small>
                  <p className="bio-photo-count">
                    <strong>{photos.length} / 3 photos selected</strong>{" "}
                    <small>★ Select a star to make primary</small>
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
                            aria-label={"Make photo " + (i + 1) + " primary"}
                          >
                            <Star
                              size={16}
                              fill={primary === i ? "currentColor" : "none"}
                            />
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
                        <ImagePlus size={30} />
                        <span>Add photo {photos.length + 1}</span>
                        <small>{photos.length ? "Optional" : "Required"}</small>
                        <input
                          aria-label={"Add photo " + (photos.length + 1)}
                          type="file"
                          accept="image/jpeg,image/png"
                          onChange={addFiles}
                          disabled={busy}
                        />
                      </label>
                    )}
                  </div>
                  <small className="ndm-muted">
                    JPG, JPEG or PNG only. Maximum 5 MB per photo.
                  </small>
                  {errors.photos && (
                    <p className="bio-error">{errors.photos}</p>
                  )}
                </section>
                {!edit && (
                  <section className="bio-group">
                    <h3>Account details</h3>
                    <div className="ndm-field-grid">
                      {["password", "confirmPassword"].map((key) => (
                        <div className="bio-field" key={key}>
                          <Field
                            label={
                              key === "password"
                                ? "Create password"
                                : "Confirm password"
                            }
                            required
                          >
                            <Password
                              id={"bio-" + key}
                              value={values[key] || ""}
                              onChange={(v) => update(key, v)}
                              autoComplete="new-password"
                              disabled={busy}
                              maxLength={128}
                              placeholder={
                                key === "password"
                                  ? "Minimum 8 characters"
                                  : "Re-enter your password"
                              }
                            />
                          </Field>
                          {errors[key] && (
                            <p className="bio-error">{errors[key]}</p>
                          )}
                        </div>
                      ))}
                    </div>
                    <small className="ndm-muted">
                      Use a strong, unique password.
                    </small>
                  </section>
                )}
                <section className="bio-group">
                  <h3>Review your biodata</h3>
                  <div className="bio-review-name">
                    <strong>{values.fullName}</strong>
                    <small>
                      {ageOnDate(values.dateOfBirth)} years ·{" "}
                      {display("height")} · {values.currentCity}
                    </small>
                  </div>
                  {groups.map((group, i) => (
                    <details key={i} className="bio-review">
                      <summary>
                        {
                          [
                            "Personal & contact",
                            "Education & career",
                            "Family",
                            "Partner preferences",
                          ][i]
                        }
                      </summary>
                      <dl>
                        {group
                          .flatMap((g) => g.slice(1))
                          .filter((k) => has(values[k]))
                          .map((k) => (
                            <div key={k}>
                              <dt>{label(k)}</dt>
                              <dd>{display(k)}</dd>
                            </div>
                          ))}
                      </dl>
                    </details>
                  ))}
                </section>
                <div className="bio-note bio-declaration">
                  <strong>Declaration & consent</strong>
                  <p>
                    I confirm that the information provided is accurate and that
                    I have permission to create this biodata. I understand that
                    my profile requires administrator review before it is made
                    visible.
                  </p>
                  <label className="bio-check">
                    <input
                      id="bio-consent"
                      type="checkbox"
                      checked={consent}
                      disabled={busy}
                      onChange={(e) => setConsent(e.target.checked)}
                    />
                    I agree to the Terms of Service and Privacy Policy and
                    confirm the above declaration. *
                  </label>
                  {!edit && (
                    <label className="bio-check">
                      <input
                        id="bio-contact-sharing-consent"
                        type="checkbox"
                        checked={contactSharingConsent}
                        disabled={busy}
                        onChange={(e) => setContactSharingConsent(e.target.checked)}
                      />
                      I allow eligible paid members to view my verified mobile number
                      and email address using their contact credits after my profile
                      is approved. (Optional)
                    </label>
                  )}
                  {errors.consent && (
                    <p className="bio-error">{errors.consent}</p>
                  )}
                </div>
              </>
            )}
          </div>
          <div className="ndm-between bio-footer">
            <button
              type="button"
              className="ndm-btn outline"
              disabled={step === 0 || busy}
              onClick={() => go(step - 1)}
            >
              ← Back
            </button>
            <button className="ndm-btn" disabled={busy}>
              {busy
                ? "Submitting…"
                : step === 4
                  ? "Finish biodata →"
                  : "Next →"}
            </button>
          </div>
        </form>
      </div>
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
