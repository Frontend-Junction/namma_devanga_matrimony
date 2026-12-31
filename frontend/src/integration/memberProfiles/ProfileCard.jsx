import { useRef, useState } from "react";
import { Heart, Send, Eye, MapPin, GraduationCap, Briefcase, ArrowRight } from "lucide-react";
import { api } from "../../services/api";
import { Photo, Badge, ErrorNotice, title } from "../shared";

/** Shared member card for Browse, Matches, Favorites and Interests. */
export default function ProfileCard({ candidate, relationship, relationshipPending, onDetail, onChange, interestRecord }) {
  const p = candidate?.profile ?? candidate;
  const available = candidate?.available !== false;
  const id = candidate.matrimonyId || p?.matrimonyId;
  const rel = relationship || candidate;
  const fav = rel.isFavorite === true;
  const interest = interestRecord || rel.interest;
  const sent = interest?.direction === "SENT";
  const withdrawnByViewer = sent && interest?.status === "WITHDRAWN";
  const canSend = available && (!interest || withdrawnByViewer);
  // Discovery APIs supply the relationship's ID, status and direction; the
  // Interests API also supplies explicit action permissions. Keep those
  // permissions authoritative when present and use the same state rules
  // elsewhere. The PATCH endpoint still validates the authenticated actor.
  const receivedPending = interest?.direction === "RECEIVED" && interest?.status === "PENDING";
  const permissions = interestRecord || {
    canAccept: available && receivedPending,
    canReject: receivedPending,
    canWithdraw: false,
  };
  const interestActions = interest?.interestId
    ? [["canAccept", "ACCEPT"], ["canReject", "REJECT"], ["canWithdraw", "WITHDRAW"]]
        .filter(([key]) => permissions[key])
    : [];
  const statusLabels = {
    PENDING: ["pending", sent ? "Interest sent" : "Interest received"],
    ACCEPTED: ["approved", "Interest approved"],
    REJECTED: ["rejected", "Interest rejected"],
    WITHDRAWN: ["withdrawn", "Interest withdrawn"],
  };
  const status = statusLabels[interest?.status];
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const inFlight = useRef(false);
  async function change(path, method, body) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      await api(path, {method, body});
      onChange();
    } catch (e) {
      setError(e.message);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  const name = available ? p?.fullName || "Member profile" : "Profile unavailable";
  return (
    <article className="ndm-panel ndm-member-card">
      <div className="ndm-member-card-media">
        <Photo url={available ? p?.primaryPhoto?.url : null} alt={name + " profile photo"} className="ndm-member-card-photo"/>
        {available && p?.caste && <span className="ndm-member-card-caste">{p.caste}</span>}
        <button type="button" className={"ndm-heart ndm-member-card-favorite "+(fav?"selected":"")} disabled={busy || relationshipPending || (!available&&!fav)} aria-label={fav?"Remove favorite":"Add favorite"} aria-pressed={fav} onClick={()=>change("/members/favorites/"+id,fav?"DELETE":"PUT")}>
          <Heart size={19} fill={fav?"currentColor":"none"} aria-hidden="true"/>
        </button>
      </div>
      <div className="ndm-member-card-body">
        <div className="ndm-member-card-name">
          <h3>{name}</h3>
          {available && p.gender && <span className="ndm-member-card-gender">{p.gender}</span>}
        </div>
        <p className="ndm-member-card-id">{id}</p>
        {available && <>
          <div className="ndm-member-card-summary">
            <span>{p.age!=null?p.age+" years":"Age —"}</span><span>{p.height||"Height —"}</span>
            {p.currentCity && <span><MapPin size={13} aria-hidden="true"/>{p.currentCity}</span>}
          </div>
          <div className="ndm-member-card-facts">
            <div><GraduationCap size={14} aria-hidden="true"/><span>{p.education||"Qualification not specified"}</span></div>
            <div><Briefcase size={14} aria-hidden="true"/><span>{p.occupation||p.employmentStatus||"Occupation not specified"}</span></div>
          </div>
        </>}
        <div className="ndm-member-card-bottom">
          {status && (!withdrawnByViewer || interestRecord) && <div className="ndm-member-card-interest" role="status"><Badge value={status[0]}/><small>{status[1]}</small></div>}
          <ErrorNotice error={error}/>
          <div className="ndm-member-card-actions">
            {available && <button type="button" className="ndm-btn ndm-member-card-view" onClick={()=>onDetail(id)}><Eye size={16} aria-hidden="true"/> View profile <ArrowRight size={16} aria-hidden="true"/></button>}
            {(canSend || interestActions.length > 0) && (
              <div className="ndm-member-card-interest-actions">
                {canSend && <button type="button" className="ndm-btn outline" disabled={busy||relationshipPending} onClick={()=>change("/members/interests","POST",{matrimonyId:id})}><Send size={15} aria-hidden="true"/> Send interest</button>}
                {interestActions.map(([,action])=>(
                  <button type="button" key={action} disabled={busy||relationshipPending} className={"ndm-btn "+(action==="ACCEPT"?"":"outline")} onClick={()=>change("/members/interests/"+interest.interestId,"PATCH",{action})}>{title(action)}</button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
