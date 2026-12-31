import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";

export const optionKey = value => String(value ?? "").toLowerCase().replace(/[\s\p{P}]+/gu, "");
export function occupationChoice(options, text) {
  const key = optionKey(text);
  if (!key) return null;
  return options.find(o => !o.requiresOther && [o.label, ...(o.aliases || "").split(",")].some(s => optionKey(s) === key))
    || options.find(o => o.requiresOther) || null;
}
export function uniqueOptions(options) {
  return [...new Map(options.map(o => [String(o.id), o])).values()];
}
function groups(options) {
  const g = new Map();
  options.forEach(o => {
    const name = o.category || "";
    if (!g.has(name)) g.set(name, []);
    g.get(name).push(o);
  });
  return [...g];
}

// Single selection is a conventional native dropdown with native optgroups.
// Multiple selection uses a keyboard-accessible, searchable checkbox panel.
export default function CareerPicker({ label, options = [], value, onChange, multiple = false, disabled = false,
  placeholder, attrs = {}, max = 30, optional = true }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const root = useRef(null), trigger = useRef(null), search = useRef(null);
  const menuId = useId();
  const choices = useMemo(() => uniqueOptions(options), [options]);
  const picked = multiple ? (Array.isArray(value) ? value : []) : [];
  const isPicked = id => picked.some(x => String(x) === String(id));
  const shown = choices.filter(o => !query.trim() || optionKey([o.label, o.category, o.aliases].filter(Boolean).join(" ")).includes(optionKey(query)));
  const prompt = placeholder || (optional ? "Any / not specified" : "Select " + label.toLowerCase());
  function close(restore = false) {
    setOpen(false); setQuery("");
    if (restore) trigger.current?.focus();
  }
  useEffect(() => {
    if (!open) return;
    const outside = e => { if (!root.current?.contains(e.target)) close(); };
    document.addEventListener("pointerdown", outside);
    search.current?.focus();
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  useEffect(() => { if (disabled) { setOpen(false); setQuery(""); } }, [disabled]);
  if (!multiple) {
    return <div className="ndm-career-picker">
      <select {...attrs} className="ndm-career-select" aria-label={label} aria-required={!optional || undefined}
        disabled={disabled} value={value ?? ""} onChange={e=>onChange(e.target.value ? Number(e.target.value) : "")}>
        <option value="">{prompt}</option>
        {groups(choices).map(([group,items])=>group
          ? <optgroup key={group} label={group}>{items.map(o=><option key={o.id} value={o.id}>{o.label}</option>)}</optgroup>
          : items.map(o=><option key={o.id} value={o.id}>{o.label}</option>))}
      </select>
    </div>;
  }
  return <div className="ndm-career-picker" ref={root}
    onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))close();}}
    onKeyDown={e=>{if(e.key==="Escape"&&open){e.preventDefault();e.stopPropagation();close(true);}}}>
    <button {...attrs} ref={trigger} className="ndm-career-trigger" type="button" disabled={disabled}
      aria-label={label} aria-expanded={open} aria-controls={open?menuId:undefined}
      onClick={()=>open?close():setOpen(true)}>
      <span>{picked.length ? picked.length+" selected" : (placeholder || (optional?"Any / select options":"Select options"))}</span>
      <ChevronDown size={17} aria-hidden="true" className={open?"ndm-career-up":""}/>
    </button>
    {open && <div id={menuId} className="ndm-career-popup" role="group" aria-label={label+" options"}>
      <div className="ndm-career-query">
        <Search size={15} aria-hidden="true"/>
        <input ref={search} type="search" aria-label={"Find "+label.toLowerCase()+" options"} placeholder="Search options" value={query}
          onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")e.preventDefault();}} maxLength={100}/>
      </div>
      <div className="ndm-career-options">
        {groups(shown).map(([group,items])=><div key={group} className="ndm-career-group">
          {group&&<div className="ndm-career-group-title">{group}</div>}
          {items.map(o=><label className={"ndm-career-option"+(isPicked(o.id)?" selected":"")} key={o.id}>
            <input type="checkbox" checked={isPicked(o.id)} disabled={!isPicked(o.id)&&picked.length>=max}
              onChange={()=>onChange(isPicked(o.id)?picked.filter(id=>String(id)!==String(o.id)):[...picked,Number(o.id)])}/>
            <span>{o.label}</span>
          </label>)}
        </div>)}
        {!shown.length&&<small className="ndm-career-empty">No matching options.</small>}
      </div>
      <div className="ndm-career-actions">
        <button type="button" className="ndm-link" disabled={!picked.length} onClick={()=>onChange([])}>Clear selection</button>
        <button type="button" className="ndm-btn" onClick={()=>close(true)}><Check size={15}/> Done</button>
      </div>
    </div>}
    {picked.length>0&&<div className="bio-chips">
      {picked.map(id=><button key={id} type="button" disabled={disabled} aria-label={"Remove "+(choices.find(o=>String(o.id)===String(id))?.label||"selected option")}
        onClick={()=>onChange(picked.filter(x=>String(x)!==String(id)))}>
        {choices.find(o=>String(o.id)===String(id))?.label||"Selected option"} <X size={13} aria-hidden="true"/>
      </button>)}
    </div>}
    {picked.length>=max&&<small>Maximum {max} selections.</small>}
  </div>;
}
