import { OTHER } from "../searchOptions";

const fieldClass = "w-full min-w-0 rounded-xl border border-border-light bg-white px-3.5 py-3 text-sm text-text-main outline-none transition-colors focus:border-accent focus:bg-cream/40 focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:bg-cream disabled:opacity-75";
const labelClass = "text-sm font-semibold text-primary";
const fieldId = (name) => `browse-${name}`;

function SelectInput({ name, value, options, onChange, placeholder = "Any", disabled = false, ariaLabel }) {
  return (
    <select id={fieldId(name)} name={name} value={value} onChange={(event) => onChange(name, event.target.value)} disabled={disabled} aria-label={ariaLabel} className={fieldClass}>
      <option value="">{placeholder}</option>
      {options.map((option) => <option key={option} value={option}>{option}</option>)}
    </select>
  );
}

export function SearchSelect({ name, label, criteria, onChange, options, disabled = false, placeholder = "Any", customOther = true }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <label htmlFor={fieldId(name)} className={labelClass}>{label}</label>
      <SelectInput name={name} value={criteria[name]} options={options} onChange={onChange} disabled={disabled} placeholder={placeholder} />
      {customOther && criteria[name] === OTHER && !disabled && (
        <div className="mt-2 space-y-1.5">
          <label htmlFor={fieldId(`${name}Other`)} className="text-xs font-medium text-text-muted">Specify {label.toLowerCase()} (optional)</label>
          <input id={fieldId(`${name}Other`)} value={criteria[`${name}Other`] ?? ""} onChange={(event) => onChange(`${name}Other`, event.target.value)} maxLength={100} placeholder="Enter a custom value" className={fieldClass} />
        </div>
      )}
    </div>
  );
}

export function SearchText({ name, label, value, onChange, placeholder }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <label htmlFor={fieldId(name)} className={labelClass}>{label}</label>
      <input id={fieldId(name)} name={name} value={value} onChange={(event) => onChange(name, event.target.value)} placeholder={placeholder} maxLength={100} className={fieldClass} />
    </div>
  );
}

export function SearchRange({ label, minName, maxName, criteria, minOptions, maxOptions, onChange }) {
  return (
    <fieldset className="min-w-0">
      <legend className={labelClass}>{label}</legend>
      <div className="mt-1.5 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
        <SelectInput name={minName} ariaLabel={`Minimum ${label.toLowerCase()}`} value={criteria[minName]} options={minOptions} onChange={onChange} placeholder="Any" />
        <span className="text-xs text-text-muted">to</span>
        <SelectInput name={maxName} ariaLabel={`Maximum ${label.toLowerCase()}`} value={criteria[maxName]} options={maxOptions} onChange={onChange} placeholder="Any" />
      </div>
    </fieldset>
  );
}

export function SearchGroup({ title, Icon, children }) {
  return (
    <section>
      <h3 className="mb-4 flex items-center gap-2 border-b border-border-light pb-3 text-base font-bold text-primary">
        <Icon className="size-5 text-primary" aria-hidden="true" />
        {title}
      </h3>
      <div className="grid grid-cols-1 gap-x-5 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </section>
  );
}
