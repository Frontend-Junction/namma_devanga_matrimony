import { useState } from "react";
import { Eye, Hash, Search } from "lucide-react";

export default function ProfileIdSearch({ onFind }) {
  const [id, setId] = useState("");
  const [error, setError] = useState("");
  function handleSubmit(event) {
    event.preventDefault();
    if (!id.trim()) return;
    const found = onFind(id);
    setError(found ? "" : "No approved profile was found for this ID. Please check and try again.");
  }
  return (
    <form onSubmit={handleSubmit} className="p-4 sm:p-6 lg:p-8">
      <div className="max-w-2xl rounded-2xl border border-border-light bg-cream/60 p-4 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary"><Hash size={24} aria-hidden="true" /></span>
          <div><h2 className="text-xl font-bold text-primary">Find a specific profile</h2><p className="mt-1 text-sm leading-6 text-text-muted">Enter the member's Matrimony ID to view their profile.</p></div>
        </div>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1 space-y-2">
            <label htmlFor="browse-profile-id" className="block text-sm font-semibold text-primary">Matrimony ID</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-text-muted" aria-hidden="true" />
              <input id="browse-profile-id" type="text" value={id} onChange={(event) => { setId(event.target.value.toUpperCase()); setError(""); }} placeholder="e.g. NDM000101" maxLength={40} autoComplete="off" spellCheck={false} aria-invalid={Boolean(error)} aria-describedby={error ? "browse-id-error" : undefined} className={`w-full min-w-0 rounded-xl border bg-white py-3.5 pl-11 pr-3 text-sm text-text-main outline-none transition-colors focus:border-accent focus:ring-2 focus:ring-primary/20 ${error ? "border-red-500" : "border-border-light"}`} />
            </div>
          </div>
          <button type="submit" disabled={!id.trim()} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-5 py-3.5 text-sm font-semibold text-white hover:bg-primary-dark disabled:cursor-not-allowed disabled:bg-primary-light disabled:text-text-muted"><Eye size={18} aria-hidden="true" /> View Profile</button>
        </div>
        {error && <p role="alert" id="browse-id-error" className="mt-3 text-sm font-medium text-red-700">{error}</p>}
      </div>
    </form>
  );
}
