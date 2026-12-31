import { useEffect, useState, useRef } from "react";
import {
  Link,
  useParams,
  useSearchParams,
  useNavigate,
} from "react-router-dom";
import { useSelector } from "react-redux";
import {
  Heart,
  Send,
  Eye,
  Search,
  Check,
  CreditCard,
  Pencil,
  Mail,
  Phone,
} from "lucide-react";
import { api, query } from "../services/api";
import {
  Field,
  ErrorNotice,
  Empty,
  Header,
  Badge,
  Photo,
  Modal,
  Details,
  Pagination,
  Resource,
  useResource,
  money,
  date,
  title,
} from "./shared";
import { MasterField } from "./ProfileForm";
const SIZE = 12;
function Stat({ label, value, icon: Icon, children }) {
  return (
    <div className="ndm-panel ndm-stat">
      <div className="ndm-stat-icon">{Icon && <Icon size={22} />}</div>
      <div>
        <p>{label}</p>
        <strong>{value ?? "—"}</strong>
        {children}
      </div>
    </div>
  );
}
function ProfileDetail({ id, own = false, onClose }) {
  const r = useResource(
      own ? "/members/me/profile" : "/members/profiles/" + id,
    ),
    [contacts, setContacts] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function reveal() {
    if (
      !confirm(
        "Unlock this member’s phone and email? A first unlock for this profile uses one contact credit.",
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      setContacts(
        await api("/members/profiles/" + id + "/contact", {
          method: "POST",
          body: {},
        }),
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title={own ? "My biodata" : "Member biodata"} onClose={onClose}>
      <Resource resource={r}>
        {(p) => (
          <>
            <div className="ndm-detail-head">
              <div className="ndm-gallery">
                {(p.photos || []).map((ph) => (
                  <Photo
                    key={ph.photoId}
                    url={ph.url}
                    alt={p.fullName || p.values?.fullName}
                  />
                ))}
              </div>
              <div>
                <h2>{p.fullName || p.values?.fullName}</h2>
                <p>{p.matrimonyId}</p>
                {p.approvalStatus && <Badge value={p.approvalStatus} />}
              </div>
            </div>
            <Details
              values={p.values || p}
              labels={p.labels}
              exclude={
                own
                  ? ["consent"]
                  : [
                      "primaryPhoto",
                      "photos",
                      "contactSharingEnabled",
                      "matrimonyId",
                      "fullName",
                      "heightInches",
                    ]
              }
            />
            {!own && (
              <div className="ndm-panel compact">
                <h3>Contact details</h3>
                <ErrorNotice error={error} />
                {contacts ? (
                  <>
                    <p>
                      <Phone size={16} /> {contacts.contacts.mobile}
                    </p>
                    <p>
                      <Mail size={16} /> {contacts.contacts.email}
                    </p>
                    <p>
                      {contacts.usage.contacts.remaining} contact credits
                      remaining
                    </p>
                  </>
                ) : (
                  <>
                    <p className="ndm-muted">
                      {p.contactSharingEnabled
                        ? "Membership contact credits are required to unlock phone and email."
                        : "This member has disabled contact sharing."}
                    </p>
                    <button
                      className="ndm-btn"
                      disabled={busy || !p.contactSharingEnabled}
                      onClick={reveal}
                    >
                      {busy ? "Checking…" : "View phone & email"}
                    </button>
                    <Link className="ndm-link ml-3" to="/membership-plans">
                      Membership plans
                    </Link>
                  </>
                )}
              </div>
            )}
          </>
        )}
      </Resource>
    </Modal>
  );
}
function Dashboard() {
  const own = useResource("/members/me/profile"),
    membership = useResource("/members/membership"),
    favorites = useResource("/members/favorites?page=1&pageSize=1"),
    interests = useResource(
      "/members/interests/received?page=1&pageSize=1&status=PENDING",
    ),
    history = useResource("/members/membership/history?page=1&pageSize=5"),
    lifecycle = useResource("/members/membership/lifecycle");
  const [show, setShow] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const member = useSelector((s) => s.auth.member);
  const m = membership.data;
  async function sharing() {
    setBusy(true);
    setError("");
    try {
      await api("/members/membership/contact-sharing", {
        method: "PUT",
        body: { enabled: !m.contactSharingEnabled },
      });
      membership.reload();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function close(reason) {
    if (
      !confirm(
        "Submit membership closure for admin review? This does not automatically refund payment.",
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      await api("/members/membership/lifecycle/closure-requests", {
        method: "POST",
        body: { reason, confirmClosure: true },
      });
      setMessage("Closure request submitted.");
      lifecycle.reload();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Header
        title="My Dashboard"
        description="Manage your biodata and matrimonial journey."
      />
      <div className="ndm-page ndm-stack">
        <Resource resource={own}>
          {(p) => (
            <div className="ndm-panel ndm-welcome">
              <Photo
                url={
                  p.photos?.find((x) => x.isPrimary)?.url || p.photos?.[0]?.url
                }
              />
              <div className="grow">
                <p className="ndm-muted">Welcome back</p>
                <h2>{p.values.fullName || member?.fullName}</h2>
                <p>
                  Matrimony ID: <strong>{p.matrimonyId}</strong> ·{" "}
                  <Badge value={p.approvalStatus} />
                </p>
              </div>
              <div className="ndm-inline">
                <button
                  className="ndm-btn outline"
                  onClick={() => setShow(true)}
                >
                  <Eye size={17} /> View my profile
                </button>
                <Link className="ndm-btn" to="/dashboard/edit-biodata">
                  <Pencil size={17} /> Edit profile
                </Link>
              </div>
            </div>
          )}
        </Resource>
        <div className="ndm-stats">
          <Stat
            label="Membership"
            value={m?.plan?.displayName}
            icon={CreditCard}
          />
          <Stat
            label="Contacts viewed"
            value={m?.usage?.contacts?.used}
            icon={Eye}
          />
          <Stat
            label="Contacts remaining"
            value={m?.usage?.contacts?.remaining}
            icon={Phone}
          />
          <Stat label="Favorites" value={favorites.data?.total} icon={Heart} />
          <Stat
            label="Pending interests"
            value={interests.data?.total}
            icon={Send}
          />
        </div>
        <div className="ndm-two">
          <div className="ndm-panel">
            <h2>Membership details</h2>
            <Resource resource={membership}>
              {(v) => (
                <>
                  <Badge value={v.status} />
                  <p>
                    {v.plan.displayName} · {v.plan.validityLabel}
                  </p>
                  <p>
                    {v.usage.contacts.used} of {v.usage.contacts.limit} contact
                    credits used
                  </p>
                  <div className="ndm-progress">
                    <span
                      style={{
                        width:
                          (v.usage.contacts.limit
                            ? Math.min(
                                100,
                                (100 * v.usage.contacts.used) /
                                  v.usage.contacts.limit,
                              )
                            : 0) + "%",
                      }}
                    />
                  </div>
                  <p className="ndm-muted">
                    {v.endsAt
                      ? "Expires " + date(v.endsAt)
                      : v.status === "FREE"
                        ? "Unlimited profile visits and interests"
                        : "No calendar expiry"}
                  </p>
                  <Link className="ndm-btn" to="/membership-plans">
                    View membership plans
                  </Link>
                  <div className="mt-4">
                    <button
                      className="ndm-btn outline"
                      disabled={busy}
                      onClick={sharing}
                    >
                      {v.contactSharingEnabled
                        ? "Disable contact sharing"
                        : "Enable contact sharing"}
                    </button>
                  </div>
                </>
              )}
            </Resource>
          </div>
          <div className="ndm-panel">
            <h2>Discover your matches</h2>
            <p>
              Find profiles using your partner preferences, browse approved
              members or view incoming interests.
            </p>
            <div className="ndm-stack">
              <Link className="ndm-btn outline" to="/dashboard/matches">
                My matches
              </Link>
              <Link className="ndm-btn outline" to="/dashboard/browse-profiles">
                Browse profiles
              </Link>
              <Link className="ndm-btn outline" to="/dashboard/interests">
                View interests
              </Link>
            </div>
          </div>
        </div>
        <ErrorNotice error={error || favorites.error || interests.error} />
        {message && (
          <p role="status" className="ndm-verified">
            {message}
          </p>
        )}
        <section className="ndm-panel">
          <h2>Membership history</h2>
          <Resource resource={history}>
            {(v) =>
              v.subscriptions.length ? (
                <div className="ndm-table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Plan</th>
                        <th>Start</th>
                        <th>Expiry</th>
                        <th>Contacts used</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {v.subscriptions.map((s) => (
                        <tr key={s.subscriptionId}>
                          <td>{s.plan.displayName}</td>
                          <td>{date(s.startsAt)}</td>
                          <td>
                            {s.endsAt ? date(s.endsAt) : "Till you marry"}
                          </td>
                          <td>
                            {s.usage.contacts.used}/{s.usage.contacts.limit}
                          </td>
                          <td>
                            <Badge value={s.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Empty>No paid subscriptions yet.</Empty>
              )
            }
          </Resource>
          <Resource resource={lifecycle}>
            {(v) => (
              <>
                {v.closure.eligible && (
                  <div className="ndm-inline mt-4">
                    <button
                      className="ndm-btn outline"
                      disabled={busy}
                      onClick={() => close("MARRIED")}
                    >
                      I'm married — request closure
                    </button>
                    <button
                      className="ndm-btn outline"
                      disabled={busy}
                      onClick={() => close("STOP_SEARCH")}
                    >
                      Stop searching — request closure
                    </button>
                  </div>
                )}
                {v.closure.history.map((c) => (
                  <p key={c.requestId}>
                    Closure request · {title(c.reason)} ·{" "}
                    <Badge value={c.status} />
                  </p>
                ))}
              </>
            )}
          </Resource>
        </section>
        <PaymentHistory />
        {show && <ProfileDetail own onClose={() => setShow(false)} />}
      </div>
    </>
  );
}
const searchFields = [
  ["profileFor", "profileCreators"],
  ["gender", "genders"],
  ["caste", "castes"],
  ["maritalStatus", "maritalStatuses"],
  ["motherTongue", "languages"],
  ["nakshatra", "nakshatras"],
  ["education", "qualifications"],
  ["course", "courses", "education"],
  ["employmentStatus", "employmentStatuses"],
  ["annualIncome", "incomeRanges"],
  ["nativeState", "states"],
  ["nativeDistrict", "districts", "nativeState"],
].map(([key, group, parent]) => ({
  key,
  group,
  parent,
  other: key !== "gender",
}));
function SearchForm({ onSearch, onId, onReset, initial }) {
  const masters = useResource("/masters", { public: true }),
    saved = useResource("/members/me/saved-search");
  const [values, setValues] = useState(initial || {}),
    [id, setId] = useState(""),
    [save, setSave] = useState(true),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  function update(key, value) {
    setValues((v) => {
      const n = { ...v, [key]: value };
      if (!key.endsWith("Other")) delete n[key + "Other"];
      for (const f of searchFields)
        if (f.parent === key) {
          delete n[f.key];
          delete n[f.key + "Other"];
        }
      if (key === "ageMin") delete n.ageMax;
      if (key === "heightMin") delete n.heightMax;
      return n;
    });
  }
  function submit(e) {
    e.preventDefault();
    setError("");
    onSearch(
      Object.fromEntries(
        Object.entries(values).filter(([, v]) => v !== "" && v != null),
      ),
      save,
    );
  }
  async function clear() {
    setBusy(true);
    setError("");
    try {
      await api("/members/me/saved-search", { method: "DELETE" });
      setValues({});
      saved.reload();
      onReset();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="ndm-panel ndm-search">
      <h2>Find your preferred match</h2>
      <form
        className="ndm-inline"
        onSubmit={(e) => {
          e.preventDefault();
          onId(id.trim().toUpperCase());
        }}
      >
        <Field label="Search by Matrimony ID">
          <input
            value={id}
            onChange={(e) => setId(e.target.value)}
            pattern="[Nn][Dd][Mm][0-9]{8,19}"
            required
            placeholder="NDM00000001"
          />
        </Field>
        <button className="ndm-btn">
          <Search size={16} /> Search ID
        </button>
      </form>
      <hr />
      <Resource resource={masters}>
        {(m) => (
          <form className="ndm-stack" onSubmit={submit}>
            <div className="ndm-search-grid">
              {[
                {
                  key: "ageMin",
                  group: "ageOptions",
                  valueMode: "numeric",
                  numericOnly: true,
                },
                {
                  key: "ageMax",
                  group: "ageOptions",
                  valueMode: "numeric",
                  numericOnly: true,
                  rangeMin: "ageMin",
                },
                { key: "heightMin", group: "heightOptions", numericOnly: true },
                {
                  key: "heightMax",
                  group: "heightOptions",
                  numericOnly: true,
                  rangeMin: "heightMin",
                },
                ...searchFields,
              ].map((spec) => (
                <MasterField
                  key={spec.key}
                  spec={spec}
                  values={values}
                  update={update}
                  masters={m}
                  optional
                  search
                />
              ))}
              <Field label="Sub-caste / community">
                <input
                  maxLength={150}
                  value={values.subCommunity || ""}
                  onChange={(e) => update("subCommunity", e.target.value)}
                  placeholder="Any"
                />
              </Field>
            </div>
            <div className="ndm-inline">
              <label className="ndm-check">
                <input
                  type="checkbox"
                  checked={save}
                  onChange={(e) => setSave(e.target.checked)}
                />{" "}
                Save these search preferences
              </label>
              <button className="ndm-btn">
                <Search size={16} /> Search profiles
              </button>
              <button
                type="button"
                className="ndm-btn outline"
                onClick={() => {
                  setValues({});
                  onReset();
                }}
              >
                Reset
              </button>
              {saved.data?.updatedAt && (
                <>
                  <button
                    type="button"
                    className="ndm-btn outline"
                    onClick={() => {
                      setValues(saved.data.criteria);
                      onSearch(saved.data.criteria, false);
                    }}
                  >
                    Use saved search
                  </button>
                  <button
                    type="button"
                    className="ndm-link"
                    disabled={busy}
                    onClick={clear}
                  >
                    Delete saved search
                  </button>
                </>
              )}
            </div>
            <ErrorNotice error={error || saved.error} />
          </form>
        )}
      </Resource>
    </div>
  );
}
function ProfileCard({
  candidate,
  relationship,
  onDetail,
  onChange,
  interestRecord,
}) {
  const p = candidate?.profile ?? candidate,
    available = candidate?.available !== false,
    id = candidate.matrimonyId || p?.matrimonyId;
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const rel = relationship || candidate;
  const fav = rel.isFavorite === true,
    interest = interestRecord || rel.interest;
  async function change(path, method, body) {
    setBusy(true);
    setError("");
    try {
      await api(path, { method, body });
      onChange();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="ndm-panel ndm-profile-card">
      <div className="ndm-profile-top">
        <Photo url={available ? p?.primaryPhoto?.url : null} />
        <div className="grow">
          <h3>{available ? p?.fullName : "Profile unavailable"}</h3>
          <p>{id}</p>
          {available && (
            <small>
              {p?.age} years · {p?.height || "—"}
            </small>
          )}
        </div>
        <button
          className={"ndm-heart " + (fav ? "selected" : "")}
          disabled={busy || (!available && !fav)}
          aria-label={fav ? "Remove favorite" : "Add favorite"}
          onClick={() =>
            change("/members/favorites/" + id, fav ? "DELETE" : "PUT")
          }
        >
          <Heart size={22} fill={fav ? "currentColor" : "none"} />
        </button>
      </div>
      {available && (
        <dl className="ndm-card-details">
          {[
            ["Caste", p.caste],
            ["City", p.currentCity],
            ["Qualification", p.education],
            ["Occupation", p.occupation],
          ].map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v || "—"}</dd>
            </div>
          ))}
        </dl>
      )}
      {interest && (
        <p>
          <Badge value={interest.status} />{" "}
          <small>{title(interest.direction)}</small>
        </p>
      )}
      <ErrorNotice error={error} />
      <div className="ndm-card-actions">
        {available && (
          <button className="ndm-btn outline" onClick={() => onDetail(id)}>
            <Eye size={17} /> View profile
          </button>
        )}
        {!interest && available && (
          <button
            disabled={busy}
            className="ndm-btn"
            onClick={() =>
              change("/members/interests", "POST", { matrimonyId: id })
            }
          >
            <Send size={17} /> Send interest
          </button>
        )}
        {interestRecord &&
          [
            ["canAccept", "ACCEPT"],
            ["canReject", "REJECT"],
            ["canWithdraw", "WITHDRAW"],
          ]
            .filter(([k]) => interestRecord[k])
            .map(([, action]) => (
              <button
                key={action}
                disabled={busy}
                className={"ndm-btn " + (action === "ACCEPT" ? "" : "outline")}
                onClick={() =>
                  change(
                    "/members/interests/" + interestRecord.interestId,
                    "PATCH",
                    { action },
                  )
                }
              >
                {title(action)}
              </button>
            ))}
      </div>
    </article>
  );
}
function Listing({ mode }) {
  const [page, setPage] = useState(1),
    [criteria, setCriteria] = useState(null),
    [direction, setDirection] = useState("received"),
    [status, setStatus] = useState("ALL"),
    [selected, setSelected] = useState(null),
    [save, setSave] = useState(false);
  const listing = useResource(
    mode === "browse"
      ? criteria
        ? "/members/search"
        : "/members/profiles" + query({ page, pageSize: SIZE })
      : mode === "interests"
        ? "/members/interests/" +
          direction +
          query({ page, pageSize: SIZE, status })
        : "/members/" + mode + query({ page, pageSize: SIZE }),
    mode === "browse" && criteria
      ? { method: "POST", body: { criteria, page, pageSize: SIZE, save } }
      : undefined,
  );
  const records =
    listing.data?.profiles ||
    listing.data?.favorites ||
    listing.data?.interests ||
    [];
  const ids =
    mode === "browse" ? records.map((r) => r.matrimonyId).join(",") : "";
  const relations = useResource(
    ids ? "/members/relationships" + query({ ids }) : null,
  );
  const relationById = Object.fromEntries(
    (relations.data?.relationships || []).map((r) => [r.matrimonyId, r]),
  );
  const descriptions = {
    browse:
      "Explore member profiles using your preferred criteria or Matrimony ID.",
    matches:
      "Discover approved profiles matching your saved partner preferences.",
    favorites: "Keep your shortlisted profiles in one place.",
    interests: "Manage interests you have sent and received.",
  };
  return (
    <>
      <Header
        title={mode === "browse" ? "Browse Profiles" : title(mode)}
        description={descriptions[mode]}
      />
      <div className="ndm-page ndm-stack">
        {mode === "browse" && (
          <SearchForm
            onSearch={(v, s) => {
              setPage(1);
              setCriteria(v);
              setSave(s);
              if (JSON.stringify(v) === JSON.stringify(criteria) && save === s)
                listing.reload();
            }}
            onId={setSelected}
            onReset={() => {
              setCriteria(null);
              setPage(1);
              setSave(false);
            }}
          />
        )}
        {mode === "interests" && (
          <div className="ndm-inline">
            <div className="ndm-tabs">
              {["received", "sent"].map((d) => (
                <button
                  key={d}
                  className={d === direction ? "active" : ""}
                  onClick={() => {
                    setDirection(d);
                    setPage(1);
                  }}
                >
                  {title(d)} interests
                </button>
              ))}
            </div>
            <select
              aria-label="Filter interests"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              {["ALL", "PENDING", "ACCEPTED", "REJECTED", "WITHDRAWN"].map(
                (s) => (
                  <option key={s}>{s}</option>
                ),
              )}
            </select>
          </div>
        )}
        <Resource resource={listing}>
          {(data) => (
            <>
              <div className="ndm-between">
                <strong>
                  {data.total} {mode === "interests" ? "interests" : "profiles"}
                </strong>
                <button className="ndm-link" onClick={listing.reload}>
                  Refresh
                </button>
              </div>
              {relations.error && <ErrorNotice error={relations.error} />}
              <div className="ndm-profiles">
                {records.map((r) => (
                  <ProfileCard
                    key={r.interestId || r.matrimonyId}
                    candidate={r}
                    relationship={relationById[r.matrimonyId]}
                    interestRecord={mode === "interests" ? r : undefined}
                    onDetail={setSelected}
                    onChange={() => {
                      listing.reload();
                      relations.reload();
                    }}
                  />
                ))}
              </div>
              {records.length === 0 && (
                <Empty>No matching records found.</Empty>
              )}
              <Pagination
                page={page}
                total={data.total}
                pageSize={SIZE}
                onPage={(p) => {
                  setSave(false);
                  setPage(p);
                }}
              />
            </>
          )}
        </Resource>
        {selected && (
          <ProfileDetail id={selected} onClose={() => setSelected(null)} />
        )}
      </div>
    </>
  );
}
let sdk;
function loadCashfree() {
  if (!sdk)
    sdk = new Promise((resolve, reject) => {
      if (window.Cashfree) return resolve(window.Cashfree);
      const script = document.createElement("script");
      script.src = "https://sdk.cashfree.com/js/v3/cashfree.js";
      script.async = true;
      script.onload = () =>
        window.Cashfree
          ? resolve(window.Cashfree)
          : reject(new Error("Cashfree SDK unavailable."));
      script.onerror = () => {
        script.remove();
        reject(new Error("Unable to load Cashfree checkout."));
      };
      document.head.append(script);
    }).catch((e) => {
      sdk = null;
      throw e;
    });
  return sdk;
}
function Plans() {
  const r = useResource("/members/membership/plans"),
    current = useResource("/members/membership"),
    options = useResource("/payments/options");
  const [selection, setSelection] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    key = useRef(null),
    navigate = useNavigate();
  async function order() {
    if (!selection || busy) return;
    setBusy(true);
    setError("");
    try {
      if (!key.current) key.current = crypto.randomUUID();
      const o = await api("/payments/orders", {
        method: "POST",
        body: { planCode: selection.planCode },
        headers: { "Idempotency-Key": key.current },
      });
      navigate("/payment-status?order_id=" + encodeURIComponent(o.orderId));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Header
        title="Membership Plans"
        description="Choose a plan that suits your journey. Every member can browse profiles and send interests without a membership quota."
      />
      <div className="ndm-page ndm-stack">
        <Resource resource={current}>
          {(m) => (
            <div className="ndm-panel ndm-between">
              <div>
                <h3>Current membership: {m.plan.displayName}</h3>
                <p>
                  {m.usage.contacts.used} contacts viewed ·{" "}
                  {m.usage.contacts.remaining} remaining
                </p>
              </div>
              <Badge value={m.status} />
            </div>
          )}
        </Resource>
        <Resource resource={r}>
          {(data) => (
            <>
              {!data.purchaseAvailable && (
                <div className="ndm-note">
                  Payment checkout is not enabled on the backend. You can review
                  the plans in development without any real payment.
                </div>
              )}
              <div className="ndm-plans">
                {data.plans.map((p) => (
                  <article
                    className={"ndm-plan " + (p.badgeText ? "featured" : "")}
                    key={p.planCode}
                  >
                    {p.badgeText && (
                      <div className="ndm-plan-badge">{p.badgeText}</div>
                    )}
                    <h2>{p.displayName}</h2>
                    <p className="ndm-plan-valid">{p.validityLabel}</p>
                    <strong className="ndm-plan-price">
                      {money(p.pricePaise)}
                    </strong>
                    <p>{p.description?.intro}</p>
                    <ul>
                      {[
                        ...(p.benefits || []),
                        ...(p.description?.highlights || []),
                      ].map((b, i) => (
                        <li key={i}>
                          <Check size={17} />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="ndm-plan-bottom">
                      <div className="ndm-between">
                        <span>Total</span>
                        <strong>{money(p.pricePaise)}</strong>
                      </div>
                      <button
                        className="ndm-btn full"
                        disabled={
                          !p.purchaseAvailable ||
                          current.data?.status === "ACTIVE" ||
                          !options.data?.purchaseAvailable ||
                          options.data?.environment !== "test"
                        }
                        onClick={() => {
                          setSelection(p);
                          key.current = null;
                          setError("");
                        }}
                      >
                        Pay Now
                      </button>
                      {options.data?.environment === "test" && (
                        <small>Sandbox payment only</small>
                      )}
                    </div>
                  </article>
                ))}
              </div>
              {!data.plans.length && <Empty>No published plans.</Empty>}
            </>
          )}
        </Resource>
        <PaymentHistory />
        {selection && (
          <Modal
            title="Order summary"
            onClose={() => {
              if (!busy) setSelection(null);
            }}
          >
            <h3>{selection.displayName}</h3>
            <p>
              {selection.validityLabel} · {selection.contactLimit} contact
              credits
            </p>
            <div className="ndm-between">
              <strong>You have to pay</strong>
              <strong>{money(selection.pricePaise)}</strong>
            </div>
            <p className="ndm-note">
              Cashfree hosted sandbox checkout. Available methods:{" "}
              {options.data?.upi ? "UPI " : ""}
              {options.data?.cards ? "Credit / Debit Cards" : ""}. No real money
              is transferred.
            </p>
            <ErrorNotice error={error} />
            <button className="ndm-btn full" onClick={order} disabled={busy}>
              {busy ? "Creating order…" : "Continue securely"}
            </button>
          </Modal>
        )}
      </div>
    </>
  );
}
function PaymentHistory() {
  const [cursor, setCursor] = useState(null),
    [trail, setTrail] = useState([]);
  const r = useResource("/payments/orders" + query({ pageSize: 10, cursor }));
  return (
    <section className="ndm-panel">
      <h2>Payment history</h2>
      <Resource resource={r}>
        {(d) =>
          d.orders.length ? (
            <>
              <div className="ndm-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Plan</th>
                      <th>Amount</th>
                      <th>Date</th>
                      <th>Status</th>
                      <th>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.orders.map((o) => (
                      <tr key={o.orderId}>
                        <td>{o.planName}</td>
                        <td>{money(o.amountPaise)}</td>
                        <td>{date(o.createdAt)}</td>
                        <td>
                          <Badge value={o.status} />
                        </td>
                        <td>
                          <Link
                            className="ndm-link"
                            to={"/payments/receipt/" + o.orderId}
                          >
                            View details
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="ndm-pagination">
                <button
                  className="ndm-btn outline"
                  disabled={!trail.length}
                  onClick={() => {
                    setCursor(trail.at(-1));
                    setTrail((t) => t.slice(0, -1));
                  }}
                >
                  Previous
                </button>
                <button
                  className="ndm-btn outline"
                  disabled={!d.nextCursor}
                  onClick={() => {
                    setTrail((t) => [...t, cursor]);
                    setCursor(d.nextCursor);
                  }}
                >
                  Next
                </button>
              </div>
            </>
          ) : (
            <Empty>No payment transactions yet.</Empty>
          )
        }
      </Resource>
    </section>
  );
}
function Receipt() {
  const params = useParams(),
    [search] = useSearchParams(),
    id = params.orderId || search.get("order_id"),
    valid = /^ndm_[a-f0-9]{32}$/.test(id || "");
  const r = useResource(valid ? "/payments/orders/" + id : null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const state = r.data?.status,
    reload = r.reload;
  useEffect(() => {
    if (!["QUEUED", "PENDING"].includes(state)) return;
    const timer = setTimeout(reload, 5000);
    return () => clearTimeout(timer);
  }, [state, r.data, reload]); // bounded polling on pending order only
  async function checkout() {
    setBusy(true);
    setError("");
    try {
      const fresh = await api("/payments/orders/" + id);
      if (
        fresh.environment !== "test" ||
        fresh.status !== "PENDING" ||
        !fresh.paymentSessionId
      )
        throw new Error("Sandbox checkout is not ready.");
      const cf = await loadCashfree();
      await cf({ mode: "sandbox" }).checkout({
        paymentSessionId: fresh.paymentSessionId,
        redirectTarget: "_self",
      });
      r.reload();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Header
        title="Payment details"
        description="Payment status comes only from the verified backend."
      />
      <div className="ndm-page ndm-stack">
        <Link to="/membership-plans" className="ndm-link">
          Back to membership plans
        </Link>
        {!valid ? (
          <ErrorNotice error="Invalid payment order ID." />
        ) : (
          <Resource resource={r}>
            {(o) => (
              <div className="ndm-panel ndm-stack">
                <div className="ndm-between">
                  <h2>{o.planName}</h2>
                  <Badge value={o.status} />
                </div>
                <Details
                  values={{
                    orderId: o.orderId,
                    amount: money(o.amountPaise),
                    environment: o.environment,
                    createdAt: date(o.createdAt),
                    gatewayOrderId: o.gatewayOrderId,
                    subscriptionId: o.subscriptionId,
                  }}
                />
                {o.isTestPayment && (
                  <div className="ndm-note">
                    Sandbox transaction — no funds are transferred.
                  </div>
                )}
                {o.status === "QUEUED" && (
                  <p>
                    Preparing the checkout. Make sure the backend payment worker
                    is running.
                  </p>
                )}
                {o.status === "PENDING" && o.environment === "test" && (
                  <button
                    className="ndm-btn"
                    disabled={!o.paymentSessionId || busy}
                    onClick={checkout}
                  >
                    {busy
                      ? "Opening checkout…"
                      : "Open Cashfree sandbox checkout"}
                  </button>
                )}
                <ErrorNotice error={error} />
                <button className="ndm-btn outline" onClick={r.reload}>
                  Refresh status
                </button>
                {o.status === "PAID" && (
                  <button
                    className="ndm-btn outline"
                    onClick={() => window.print()}
                  >
                    Print payment confirmation
                  </button>
                )}
                <h3>Transaction references</h3>
                {o.transactions?.length ? (
                  o.transactions.map((t) => (
                    <Details
                      key={t.transactionId}
                      values={{ ...t, amount: money(t.amountPaise) }}
                      exclude={["amountPaise"]}
                    />
                  ))
                ) : (
                  <p className="ndm-muted">
                    No confirmed transactions recorded yet.
                  </p>
                )}
                {o.refund && (
                  <>
                    <h3>Refund details</h3>
                    <Details
                      values={{
                        ...o.refund,
                        amount: money(o.refund.amountPaise),
                      }}
                      exclude={["amountPaise"]}
                    />
                  </>
                )}
              </div>
            )}
          </Resource>
        )}
      </div>
    </>
  );
}
export default function MemberPages({ mode }) {
  return mode === "dashboard" ? (
    <Dashboard />
  ) : mode === "plans" ? (
    <Plans />
  ) : ["receipt", "return"].includes(mode) ? (
    <Receipt />
  ) : (
    <Listing key={mode} mode={mode} />
  );
}
