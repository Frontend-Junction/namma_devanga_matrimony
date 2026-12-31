import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Eye, EyeOff, LockKeyhole, Mail, Phone, Images, UserRound, GraduationCap, Sparkles, UsersRound, Leaf, MapPin, ArrowRight, SearchX, CircleAlert, Search, RotateCcw } from "lucide-react";
import { api } from "../../services/api";
import { ErrorNotice, Loading, Photo, Modal, useResource } from "../shared";

const valueText = value => Array.isArray(value) ? value.filter(x=>typeof x==="string").join(", ") : typeof value==="boolean" ? (value?"Yes":"No") : (typeof value==="string"||typeof value==="number") ? String(value) : "";
function ProfileSection({ title, icon: Icon, rows }) {
  const visible = rows.map(([label,value])=>[label,valueText(value)]).filter(([,value])=>value.trim());
  if (!visible.length) return null;
  return <section className="ndm-member-detail-section">
    <h3><Icon size={18} aria-hidden="true"/>{title}</h3>
    <dl>{visible.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
  </section>;
}
function Gallery({ p }) {
  const photos = (p.photos?.length ? [...p.photos] : p.primaryPhoto?.url ? [p.primaryPhoto] : []).filter(ph=>ph.url).sort((a,b)=>Number(b.isPrimary===true)-Number(a.isPrimary===true)||(a.position||0)-(b.position||0));
  const [selected,setSelected]=useState(0);
  const index=Math.min(selected,Math.max(0,photos.length-1));
  return <div className="ndm-profile-gallery">
    <div className="ndm-profile-main-photo">
      <Photo url={photos[index]?.url} alt={photos.length ? p.fullName+" photo "+(index+1) : "Profile photo unavailable"} className="ndm-profile-gallery-image"/>
      {photos.length>0 && <span className="ndm-profile-photo-count"><Images size={15} aria-hidden="true"/> {index+1} / {photos.length}</span>}
    </div>
    {photos.length>1 && <div className="ndm-profile-thumbs" role="group" aria-label="Profile photos">
      {photos.map((ph,i)=><button type="button" key={ph.photoId||ph.url} aria-label={"View photo "+(i+1)} aria-pressed={i===index} onClick={()=>setSelected(i)}>
        <Photo url={ph.url} alt={"Profile photo "+(i+1)}/>
      </button>)}
    </div>}
  </div>;
}
const CONTACT_MASK = "XXXXXXXXXXXXXXXXXX";
function ContactPanel({ p }) {
  // Always begin masked; only this explicit POST can reveal contacts. The
  // server, not a cached plan or profile flag, decides eligibility and quota.
  const [contact,setContact]=useState(null);
  const [usage,setUsage]=useState(null);
  const [newlyUnlocked,setNewlyUnlocked]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [denial,setDenial]=useState("");
  const inFlight=useRef(false);
  async function reveal() {
    if (inFlight.current) return;
    inFlight.current=true;
    setBusy(true); setError(""); setDenial("");
    try {
      const result=await api("/members/profiles/"+p.matrimonyId+"/contact",{method:"POST",body:{}});
      // A single response contains both values and authoritative credit usage.
      setContact(result.contacts);
      setUsage(result.usage?.contacts);
      setNewlyUnlocked(result.newlyUnlocked===true);
    } catch (e) {
      const code=e.code||"";
      setDenial(code);
      if (!["PAID_MEMBERSHIP_REQUIRED","CONTACT_LIMIT_REACHED","CONTACT_UNAVAILABLE"].includes(code)) {
        setError("Unable to check contact access. Please try again.");
      }
    } finally {
      inFlight.current=false; setBusy(false);
    }
  }
  function hide() {
    setContact(null);
    setError("");
    setDenial("");
  }
  const upgrade=denial==="PAID_MEMBERSHIP_REQUIRED" || denial==="CONTACT_LIMIT_REACHED";
  return <section className="ndm-profile-contact" aria-label="Contact details">
    <h3><LockKeyhole size={18} aria-hidden="true"/> Contact details</h3>
    <div className="ndm-contact-row"><Phone size={19} aria-hidden="true"/><div><span>Mobile / WhatsApp</span><strong className={contact?"":"ndm-contact-mask"}>{contact?.mobile||CONTACT_MASK}</strong></div></div>
    <div className="ndm-contact-row"><Mail size={19} aria-hidden="true"/><div><span>Email address</span><strong className={contact?"":"ndm-contact-mask"}>{contact?.email||CONTACT_MASK}</strong></div></div>
    {contact ? <>
      {usage && <div className="ndm-contact-credit-grid" role="status">
        <div><span>Contacts viewed</span><strong>{usage.used}</strong></div>
        <div><span>Credits remaining</span><strong>{usage.remaining}</strong></div>
      </div>}
      <p className="ndm-contact-note">{newlyUnlocked?"Phone and email unlocked using one contact credit.":"Already unlocked — no additional credit used."}</p>
      <button type="button" className="ndm-btn outline full" onClick={hide}><EyeOff size={17}/> Hide contact details</button>
    </> : <>
      {!upgrade && <button type="button" className="ndm-btn full" disabled={busy} onClick={reveal}><Eye size={17}/> {busy?"Checking contact access…":"Show phone & email"}</button>}
      {upgrade ? <div className="ndm-contact-upgrade" role="status">
        <div className="ndm-contact-upgrade-heading"><LockKeyhole size={17} aria-hidden="true"/><strong>{denial==="CONTACT_LIMIT_REACHED"?"Contact credits used up":"Unlock contacts with a paid plan"}</strong></div>
        <p>{denial==="CONTACT_LIMIT_REACHED"
          ?"You have used all contact credits in your membership."
          :"Your current membership does not include contact access. Choose a paid plan from our community to view phone and email."}</p>
        <Link className="ndm-btn full ndm-contact-plan" to="/membership-plans">View membership plans <ArrowRight size={16}/></Link>
      </div> : denial==="CONTACT_UNAVAILABLE" ? <p className="ndm-contact-note" role="status">Contact sharing is restricted for this profile.</p>
      : !error && <p className="ndm-contact-note">Phone and email are unlocked together using one contact credit.</p>}
      <ErrorNotice error={error}/>
    </>}
  </section>;
}
function ProfileContent({ p }) {
  const paid=p.hasPaidDetails===true;
  const weight=Number(p.weight);
  const weightLabel=Number.isFinite(weight)&&weight>0&&weight!==0.01
    ? [weight,p.weightUnit].filter(v=>v!=null&&v!=="").join(" ") : "";
  return <div className="ndm-member-detail-layout">
    <div className="ndm-member-detail-identity">
      <h2>{p.fullName || "Member profile"}</h2>
      <p>{p.matrimonyId}</p>
      <div>{[p.caste,p.gender,p.maritalStatus].filter(Boolean).map((v,i)=><span key={i}>{v}</span>)}</div>
    </div>
    <aside className="ndm-member-detail-aside">
      <Gallery p={p}/>
      <ContactPanel p={p}/>
    </aside>
    <div className="ndm-member-detail-main">
      <ProfileSection title="Personal details" icon={UserRound} rows={[["Age",p.age!=null?p.age+" years":""],["Height",p.height],["Weight",weightLabel],["Physical status",p.physicalStatus],["Gender",p.gender],["Marital status",p.maritalStatus],["Profile created by",p.profileFor],["Mother tongue",p.motherTongue],["Languages known",p.languages],["Caste",p.caste],["Sub-caste / community",p.subCommunity],["Place of birth",p.placeOfBirth]]}/>
      {p.aboutMe && <section className="ndm-member-detail-section"><h3><UserRound size={18}/> About me</h3><p className="ndm-member-about">{p.aboutMe}</p></section>}
      <ProfileSection title="Heritage & horoscope" icon={Sparkles} rows={[["Raashi",p.rashi],["Nakshatra",p.nakshatra],["Gotra",p.gotra],["Kuladevaru / Family deity",p.kuladevaru],["Bedagu",p.bedagu],["Kuja Dosham",p.kujaDosham]]}/>
      <ProfileSection title="Education & career" icon={GraduationCap} rows={[["Highest qualification",p.education],["Course / specialization",p.course],["College / Institution",p.institution],["Education in Detail",p.educationDetail],["Employment status",p.employmentStatus],["Employment sector",p.employmentSector],["Occupation / designation",p.occupation],["Occupation in Detail",p.occupationDetail],["Company / Business name",p.employer],["Work location",p.workLocation],["Annual income range",p.annualIncome],["Citizenship",p.citizenship]]}/>
      <ProfileSection title="Family details" icon={UsersRound} rows={[["Family type",p.familyType],...(paid?[["Father’s name",p.fatherName],["Mother’s name",p.motherName],["Father’s occupation",p.fatherOccupation],["Mother’s occupation",p.motherOccupation],["Family location",p.familyLocation]]:[]),["Father’s Bedagu",p.fatherBedagu],["Mother’s Bedagu",p.motherBedagu],["No. of brothers",p.brothersCount],["No. of sisters",p.sistersCount],["Brothers married",p.marriedBrothersCount],["Sisters married",p.marriedSistersCount],["Siblings",p.siblings]]}/>
      {p.familyAbout && <section className="ndm-member-detail-section"><h3><UsersRound size={18} aria-hidden="true"/> About family</h3><p className="ndm-member-about">{p.familyAbout}</p></section>}
      <ProfileSection title="Lifestyle" icon={Leaf} rows={[["Eating habits",p.eatingHabits],["Smoking habits",p.smokingHabits],["Drinking habits",p.drinkingHabits]]}/>
      <ProfileSection title="Location" icon={MapPin} rows={[["Current city",p.currentCity],...(paid?[["Native state / UT",p.nativeState],["Native district",p.nativeDistrict]]:[])]}/>
    </div>
  </div>;
}
export default function MemberProfileDetail({ id, fromId=false, onClose }) {
  const resource=useResource("/members/profiles/"+id);
  if(!resource.loading&&resource.data){
    return <Modal title="Full profile" onClose={onClose} className="ndm-member-profile-dialog">
      <ProfileContent key={id} p={resource.data}/>
    </Modal>;
  }

  const notFound=resource.errorCode==="PROFILE_NOT_FOUND" || resource.errorStatus===404;
  const heading=resource.loading?"Finding profile…":notFound?"Profile not found":"Unable to load profile";
  return <Modal title={heading} onClose={onClose} className="ndm-profile-lookup-dialog">
    <div className="ndm-profile-lookup-state" role={resource.loading?"status":"alert"}>
      {resource.loading ? <>
        <Loading small />
        <span className="ndm-profile-lookup-id">{id}</span>
        <p>Looking for this Matrimony ID.</p>
      </> : <>
        <div className={"ndm-profile-lookup-icon"+(notFound?"":" error")}>
          {notFound?<SearchX size={34} aria-hidden="true"/>:<CircleAlert size={34} aria-hidden="true"/>}
        </div>
        <span className="ndm-profile-lookup-id">{id}</span>
        <h3>{notFound?"No available profile found":"We couldn’t load this profile"}</h3>
        <p>{notFound
          ? (fromId?"Please check the Matrimony ID and try searching again.":"This profile is currently unavailable.")
          :"Please check your connection and try again."}</p>
        <div className="ndm-profile-lookup-actions">
          <button type="button" className={"ndm-btn"+(notFound?"":" outline")} onClick={onClose}>
            {fromId&&notFound?<Search size={17} aria-hidden="true"/>:null}{fromId&&notFound?"Search another ID":"Go back"}
          </button>
          {!notFound&&<button type="button" className="ndm-btn" onClick={resource.reload}><RotateCcw size={17} aria-hidden="true"/> Retry</button>}
        </div>
      </>}
    </div>
  </Modal>;
}
