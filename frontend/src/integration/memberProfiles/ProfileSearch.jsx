import { useEffect, useId, useState } from "react";
import { ChevronDown, ChevronUp, SlidersHorizontal, Search, RotateCcw, Bookmark, IdCard } from "lucide-react";
import { api } from "../../services/api";
import { Field, ErrorNotice, Resource, useResource } from "../shared";
import { MasterField } from "../ProfileForm";
import CareerPicker, { uniqueOptions } from "../CareerPicker";

const master = (key, group, parent, other = true) => ({ key, group, parent, other });
const age = { group: "ageOptions", valueMode: "numeric", numericOnly: true, placeholder: "Any" };
const height = { group: "heightOptions", numericOnly: true, placeholder: "Any" };
const basic = [
  master("profileFor", "profileCreators"),
  master("maritalStatus", "maritalStatuses"),
  master("motherTongue", "languages"),
  master("physicalStatus", "physicalStatuses", undefined, false),
];
const heritage = [
  master("caste", "castes"),
  {...master("rashi", "rashis"),label:"Raashi"},
  {...master("nakshatra", "nakshatras"),label:"Star / Nakshatra"},
];
const career = [
  {...master("educationIds", "qualifications"),label:"Highest qualification",multiple:true},
  {...master("courses", "courses", "educationIds"),label:"Course / specialization",multiple:true},
  master("employmentStatus", "employmentStatuses"),
  {...master("employmentSector", "employmentSectors"), label:"Employment sector"},
  {...master("occupationIds", "occupations"), label:"Occupation / Designation",multiple:true},
  master("annualIncome", "incomeRanges"),
];
const location = [
  master("nativeState", "states"),
  master("nativeDistrict", "districts", "nativeState"),
];
const masterFields = [...basic, ...heritage, ...career, ...location];

function CareerFilter({spec,values,update,masters}){
  const inputId=useId();
  const parentKey=JSON.stringify(spec.parent?(values[spec.parent]||[]):[]);
  const qualifications=masters.qualifications;
  const [loaded,setLoaded]=useState({key:"",options:[],error:""});
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    const ids=JSON.parse(parentKey);
    if(!ids.length)return;
    const controller=new AbortController();
    Promise.all(ids.map(id=>api("/masters/qualifications/"+id+"/courses",{public:true,signal:controller.signal})))
     .then(results=>{if(!controller.signal.aborted)setLoaded({key:parentKey,options:uniqueOptions(results.flatMap((r,i)=>(r.options||[]).map(o=>({...o,category:qualifications?.find(q=>String(q.id)===String(ids[i]))?.label})))),error:""});})
     .catch(e=>{if(!controller.signal.aborted)setLoaded({key:parentKey,options:[],error:e.message});});
    return ()=>controller.abort();
  },[parentKey,retry,qualifications]);
  const hasParent=JSON.parse(parentKey).length>0;
  const pending=!!spec.parent&&hasParent&&loaded.key!==parentKey;
  const error=loaded.key===parentKey?loaded.error:"";
  const options=spec.parent?(loaded.key===parentKey?loaded.options:[]):(masters[spec.group]||[]);
  const label=spec.label||spec.key;
  const selected=spec.multiple?(values[spec.key]||[]):(values[spec.key]?[values[spec.key]]:[]);
  const hasOther=selected.some(id=>options.find(o=>String(o.id)===String(id))?.requiresOther);
  const disabled=!!spec.parent&&(!hasParent||pending||!!error);
  function change(next){
    update(spec.key,next);
    if(spec.multiple&&!next.some(id=>options.find(o=>String(o.id)===String(id))?.requiresOther))update(spec.key+"Other","");
  }
  return <div className="ndm-field-wrap">
    <div className="ndm-field"><label htmlFor={inputId}>{label}</label><CareerPicker label={label} attrs={{id:inputId}} options={options} value={values[spec.key]} multiple={!!spec.multiple}
      disabled={disabled} placeholder={spec.parent&&!hasParent?"Select qualifications first":pending?"Loading options…":undefined} onChange={change}/></div>
    {spec.parent&&error&&<small>{error} <button type="button" className="ndm-link" onClick={()=>{setLoaded({key:"",options:[],error:""});setRetry(n=>n+1);}}>Retry</button></small>}
    {hasOther&&<Field label={"Specify "+label.toLowerCase()+" (optional)"}><input maxLength={150} value={values[spec.key+"Other"]||""} onChange={e=>update(spec.key+"Other",e.target.value)} placeholder="Optional: all or part of a name"/></Field>}
  </div>;
}
function Section({ heading, children }) {
  return (
    <section className="ndm-search-section">
      <h3>{heading}</h3>
      <div className="ndm-search-rows">{children}</div>
    </section>
  );
}
function Range({ label, min, max, spec, values, update, masters }) {
  return (
    <div className="ndm-search-range" role="group" aria-label={label}>
      <span className="ndm-search-range-label">{label}</span>
      <div className="ndm-search-range-inputs">
        <MasterField spec={{...spec, key:min, label:"Minimum "+label.toLowerCase()}} values={values} update={update} masters={masters} optional search />
        <span aria-hidden="true">to</span>
        <MasterField spec={{...spec, key:max, rangeMin:min, label:"Maximum "+label.toLowerCase()}} values={values} update={update} masters={masters} optional search />
      </div>
    </div>
  );
}
function countCriteria(values) {
  const keys = ["profileFor","maritalStatus","motherTongue","physicalStatus","caste","rashi","nakshatra","subCommunity","educationIds","courses","employmentStatus","employmentSector","occupationIds","annualIncome","nativeState","nativeDistrict","currentCity"];
  return keys.filter(k => values[k] !== "" && values[k] != null && (!Array.isArray(values[k]) || values[k].length)).length
    + Number(Boolean(values.ageMin || values.ageMax))
    + Number(Boolean(values.heightMin || values.heightMax));
}

export default function ProfileSearch({ onSearch, onId, onReset, saved, searching, appliedCount }) {
  const masters = useResource("/masters", { public: true });
  const [values, setValues] = useState({});
  const [expanded, setExpanded] = useState(true);
  const [advanced, setAdvanced] = useState(false);
  const [mode, setMode] = useState("criteria");
  const [id, setId] = useState("");
  const [save, setSave] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const panelId = useId(), moreId = useId();
  const selectedCount = countCriteria(values);

  function update(key, value) {
    setValues(v => {
      const n = { ...v, [key]: value };
      if (!key.endsWith("Other") && !Array.isArray(value)) delete n[key + "Other"];
      for (const f of masterFields) if (f.parent === key && (key!=="educationIds" || (v.educationIds||[]).some(id=>!value.includes(id)))) {
        delete n[f.key];
        delete n[f.key + "Other"];
      }
      if (key === "ageMin" && value && Number(n.ageMax) < Number(value)) delete n.ageMax;
      // Height IDs are not necessarily ordered by inches. Clear the dependent
      // maximum rather than comparing unrelated database identifiers.
      if (key === "heightMin") delete n.heightMax;
      return n;
    });
  }
  function execute(criteria, shouldSave) {
    setError("");
    setExpanded(false);
    onSearch(criteria, shouldSave);
  }
  function submit(e) {
    e.preventDefault();
    execute(Object.fromEntries(Object.entries(values).filter(([, v]) => v !== "" && v != null && (!Array.isArray(v) || v.length))), save);
  }
  async function clearSaved() {
    setBusy(true);
    setError("");
    try {
      await api("/members/me/saved-search", {method:"DELETE"});
      saved.reload();
      // Deleting a saved search is separate from editing current filters.
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  function reset() {
    setValues({});
    setId("");
    setError("");
    setAdvanced(false);
    onReset();
  }

  const field = (spec, m) => career.some(s=>s.key===spec.key) && !["employmentStatus","annualIncome"].includes(spec.key)
    ? <CareerFilter key={spec.key} spec={spec} values={values} update={update} masters={m}/>
    : <MasterField key={spec.key} spec={spec} values={values} update={update} masters={m} optional search />;
  return (
    <section className="ndm-panel ndm-preferred-search" aria-label="Find your preferred match">
      <div className="ndm-search-heading">
        <div className="ndm-search-title">
          <span className="ndm-search-icon"><SlidersHorizontal size={22} aria-hidden="true"/></span>
          <div>
            <h2>Find your preferred match</h2>
            <p>{appliedCount ? appliedCount + " search criteria applied" : "Search by criteria or Matrimony ID"}</p>
          </div>
        </div>
        <button type="button" className="ndm-btn outline ndm-search-collapse" aria-expanded={expanded} aria-controls={panelId} onClick={()=>setExpanded(v=>!v)}>
          {expanded ? <ChevronUp size={18}/> : <ChevronDown size={18}/>}
          {expanded ? "Hide filters" : "Show filters"}
        </button>
      </div>
      <div id={panelId} hidden={!expanded}>
        <nav className="ndm-search-tabs" aria-label="Search method">
          <button type="button" aria-pressed={mode==="criteria"} onClick={()=>setMode("criteria")}><SlidersHorizontal size={16}/> By criteria</button>
          <button type="button" aria-pressed={mode==="id"} onClick={()=>setMode("id")}><IdCard size={17}/> By Matrimony ID</button>
        </nav>
        {mode === "id" ? (
          <form className="ndm-search-id" onSubmit={e=>{e.preventDefault(); onId(id.trim().toUpperCase());}}>
            <Field label="Search by Matrimony ID">
              <input value={id} onChange={e=>setId(e.target.value)} pattern="[Nn][Dd][Mm][0-9]{8,19}" required placeholder="NDM00000001"/>
            </Field>
            <button className="ndm-btn"><Search size={16}/> Search ID</button>
          </form>
        ) : (
          <Resource resource={masters}>{m=>(
            <form className="ndm-search-form" onSubmit={submit}>
              <Section heading="Basic details">
                <Range label="Age" min="ageMin" max="ageMax" spec={age} values={values} update={update} masters={m}/>
                <Range label="Height" min="heightMin" max="heightMax" spec={height} values={values} update={update} masters={m}/>
                {field({...basic[0],label:"Profile created by"},m)}
                {advanced && basic.slice(1).map(s=>field(s,m))}
              </Section>
              <button className="ndm-link ndm-search-more" type="button" aria-expanded={advanced} aria-controls={moreId} onClick={()=>setAdvanced(v=>!v)}>
                {advanced ? "View fewer filters" : "View more filters"} {advanced ? <ChevronUp size={18}/> : <ChevronDown size={18}/>}
              </button>
              <div id={moreId} className="ndm-search-advanced" hidden={!advanced}>
                {advanced && <>
                  <Section heading="Heritage & horoscope">
                    {heritage.map(s=>field(s,m))}
                    <Field label="Sub-caste / community">
                      <input maxLength={150} value={values.subCommunity||""} onChange={e=>update("subCommunity",e.target.value)} placeholder="Enter all or part of a sub-caste"/>
                    </Field>
                  </Section>
                  <Section heading="Education & career">{career.map(s=>field(s,m))}</Section>
                  <Section heading="Location preferences">
                    {location.map(s=>field(s,m))}
                    <Field label="Current city" hint="Search by full or partial city name">
                      <input maxLength={150} value={values.currentCity||""} onChange={e=>update("currentCity",e.target.value)} placeholder="e.g. Bengaluru or Mysore"/>
                    </Field>
                  </Section>
                </>}
              </div>
              <div className="ndm-search-footer">
                <div className="ndm-search-save">
                  <label className="ndm-check">
                    <input type="checkbox" checked={save} onChange={e=>setSave(e.target.checked)}/> Save these search preferences
                  </label>
                  {saved.data?.updatedAt && <div className="ndm-search-saved-actions">
                    <button type="button" className="ndm-link" disabled={searching||busy} onClick={()=>{
                      const criteria={...(saved.data.criteria||{})};
                      delete criteria.gender; // Legacy saved searches cannot override member visibility.
                      // Convert legacy scalar qualification/course to the new list format.
                      if(criteria.education!=null){
                        if(!criteria.educationIds?.length)criteria.educationIds=[criteria.education];
                        if(criteria.educationOther)criteria.educationIdsOther=criteria.educationOther;
                        delete criteria.education;delete criteria.educationOther;
                      }
                      if(criteria.course!=null&&!criteria.courses?.length){
                        criteria.courses=[criteria.course];delete criteria.course;
                        if(criteria.courseOther){criteria.coursesOther=criteria.courseOther;delete criteria.courseOther;}
                      }
                      setValues(criteria); setAdvanced(true); execute(criteria,false);
                    }}><Bookmark size={15}/> Use saved search</button>
                    <button type="button" className="ndm-link" disabled={busy} onClick={clearSaved}>Delete saved search</button>
                  </div>}
                  {selectedCount > 0 && <small className="ndm-muted">{selectedCount} criteria selected</small>}
                </div>
                <div className="ndm-search-buttons">
                  <button type="button" className="ndm-btn outline" onClick={reset}><RotateCcw size={15}/> Reset</button>
                  <button className="ndm-btn" disabled={searching}><Search size={16}/> {searching?"Searching…":"Search profiles"}</button>
                </div>
              </div>
              <ErrorNotice error={error || saved.error}/>
            </form>
          )}</Resource>
        )}
      </div>
    </section>
  );
}
