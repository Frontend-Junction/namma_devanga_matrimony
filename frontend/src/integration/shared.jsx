import { useState, useEffect, useRef, useId, useCallback } from "react";
import { X, UserRound, Eye, EyeOff } from "lucide-react";
import { api } from "../services/api";
// Shared display helpers and hook are kept together with these components.
/* eslint-disable react-refresh/only-export-components */
export const money = (n) =>
  n == null
    ? "—"
    : new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }).format(Number(n) / 100);
export const date = (v) =>
  v
    ? new Date(v).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      })
    : "—";
export const title = (s) =>
  String(s || "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replaceAll("_", " ")
    .replace(/^./, (x) => x.toUpperCase());
export function ErrorNotice({ error }) {
  return error ? (
    <div role="alert" className="ndm-alert">
      {typeof error === "string" ? error : error.message}
    </div>
  ) : null;
}
export function Loading({ small = false }) {
  return (
    <div className={small ? "ndm-loading small" : "ndm-loading"} role="status">
      <span className="ndm-spinner" /> Loading…
    </div>
  );
}
export function Empty({ children = "No records found." }) {
  return (
    <div className="ndm-empty">
      <UserRound size={28} />
      <p>{children}</p>
    </div>
  );
}
export function Field({ label, required, children, hint }) {
  return (
    <label className="ndm-field">
      <span>
        {label}
        {required && <span className="ndm-required"> *</span>}
      </span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}
export function Password({ value, onChange, ...props }) {
  const [show, setShow] = useState(false);
  return (
    <span className="ndm-password">
      <input
        {...props}
        type={show ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <button
        type="button"
        aria-label={show ? "Hide password" : "Show password"}
        onClick={() => setShow(!show)}
      >
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </span>
  );
}
export function Header({ title: heading, description, children }) {
  return (
    <section className="ndm-banner">
      <div>
        <h1>{heading}</h1>
        {description && <p>{description}</p>}
      </div>
      {children}
    </section>
  );
}
export function Badge({ value }) {
  return (
    <span className={"ndm-badge " + String(value || "").toLowerCase()}>
      {title(value || "Unknown")}
    </span>
  );
}
export function useResource(path, options) {
  const [result, setResult] = useState(null),
    [version, setVersion] = useState(0);
  const key = JSON.stringify(options || {}),
    requestKey = JSON.stringify([path, key, version]);
  useEffect(() => {
    if (!path) return;
    const c = new AbortController();
    api(path, { ...JSON.parse(key), signal: c.signal })
      .then((data) => {
        if (!c.signal.aborted) setResult({ requestKey, data, error: "" });
      })
      .catch((e) => {
        if (!c.signal.aborted)
          setResult({ requestKey, data: null, error: e.message, errorCode: e.code, errorStatus: e.status });
      });
    return () => c.abort();
  }, [path, key, requestKey]);
  const reload = useCallback(() => setVersion((x) => x + 1), []);
  return {
    data: result?.requestKey === requestKey ? result.data : null,
    error: result?.requestKey === requestKey ? result.error : "",
    errorCode: result?.requestKey === requestKey ? result.errorCode : undefined,
    errorStatus: result?.requestKey === requestKey ? result.errorStatus : undefined,
    loading: !!path && result?.requestKey !== requestKey,
    reload,
  };
}
export function Resource({ resource, children }) {
  return resource.loading ? (
    <Loading small />
  ) : resource.error ? (
    <>
      <ErrorNotice error={resource.error} />
      <button className="ndm-btn outline" onClick={resource.reload}>
        Retry
      </button>
    </>
  ) : (
    children(resource.data)
  );
}
export function Photo({ url, alt = "Profile photo", className = "" }) {
  const [result, setResult] = useState(null),
    ref = useRef(null);
  const src = result && result.url === url ? result.src : "",
    failed = result && result.url === url && result.failed;
  useEffect(() => {
    if (!url) return;
    const c = new AbortController();
    let objectUrl;
    const load = () =>
      api(url, { blob: true, signal: c.signal })
        .then((blob) => {
          if (!c.signal.aborted) {
            objectUrl = URL.createObjectURL(blob);
            setResult({ url, src: objectUrl, failed: false });
          }
        })
        .catch(() => {
          if (!c.signal.aborted) setResult({ url, src: "", failed: true });
        });
    const observer =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              if (entries.some((e) => e.isIntersecting)) {
                observer.disconnect();
                load();
              }
            },
            { rootMargin: "200px" },
          )
        : null;
    if (observer && ref.current) observer.observe(ref.current);
    else load();
    return () => {
      observer?.disconnect();
      c.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url]);
  return (
    <span ref={ref} className={"ndm-photo " + className}>
      {src ? (
        <img src={src} alt={alt} />
      ) : (
        <UserRound aria-label={failed ? "Photo unavailable" : alt} size={36} />
      )}
    </span>
  );
}
export function Modal({ title: heading, onClose, children, className = "" }) {
  const ref = useRef(null),
    id = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={"ndm-dialog " + className}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <header>
        <h2 id={id}>{heading}</h2>
        <button className="ndm-icon" onClick={onClose} aria-label="Close">
          <X />
        </button>
      </header>
      <div className="ndm-dialog-body">{children}</div>
    </dialog>
  );
}
export function Pagination({ page, total, pageSize = 20, onPage }) {
  return (
    <div className="ndm-pagination">
      <button
        className="ndm-btn outline"
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
      >
        Previous
      </button>
      <span>
        Page {page} · {total ?? 0} records
      </span>
      <button
        className="ndm-btn outline"
        disabled={page * pageSize >= total || page >= 500}
        onClick={() => onPage(page + 1)}
      >
        Next
      </button>
    </div>
  );
}
export function Details({ values, labels = {}, exclude = [] }) {
  return (
    <dl className="ndm-details">
      {Object.entries(values || {})
        .filter(
          ([k, v]) =>
            !exclude.includes(k) &&
            !(k==="occupationId"&&values.occupation) &&
            !(k==="partnerOccupation"&&values.partnerOccupations?.length) &&
            !k.endsWith("Other") &&
            v !== null &&
            v !== "" &&
            typeof v !== "object",
        )
        .map(([k, v]) => (
          <div key={k}>
            <dt>{({educationDetail:"Education in Detail",occupationDetail:"Occupation in Detail"})[k] || title(k)}</dt>
            <dd>
              {values[k + "Other"] ||
                labels[k] ||
                (typeof v === "boolean" ? (v ? "Yes" : "No") : String(v))}
            </dd>
          </div>
        ))}
      {["partnerQualifications","partnerCourses","partnerOccupations"].filter(k=>!exclude.includes(k)&&values?.[k]?.length).map(k=><div key={k}>
        <dt>{{partnerQualifications:"Preferred qualifications",partnerCourses:"Preferred courses",partnerOccupations:"Preferred occupations"}[k]}</dt>
        <dd>{[...(labels[k]||[]).filter(Boolean),values[k+"Other"]].filter(Boolean).join(", ")}</dd>
      </div>)}
      {Array.isArray(values?.languages) && (
        <div>
          <dt>Languages</dt>
          <dd>
            {(labels.languages || []).filter(Boolean).join(", ")}{" "}
            {values.languagesOther || ""}
          </dd>
        </div>
      )}
    </dl>
  );
}
