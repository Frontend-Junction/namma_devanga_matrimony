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
  Phone,
  ArrowRight,
  HeartHandshake,
  History,
  ReceiptText,
  CalendarDays,
} from "lucide-react";
import { api, query } from "../services/api";
import {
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
import ProfileSearch from "./memberProfiles/ProfileSearch";
import ProfileCard from "./memberProfiles/ProfileCard";
import MemberProfileDetail from "./memberProfiles/MemberProfileDetail";
import "./memberProfiles/member-profiles.css";
import "./dashboard.css";
const SIZE = 12;
function Stat({ label, value, icon: Icon, membership = false }) {
  return (
    <div className={"ndm-panel ndm-stat" + (membership ? " ndm-stat-membership" : "")}>
      <div className="ndm-stat-heading">
        <span className="ndm-stat-icon"><Icon size={21} aria-hidden="true" /></span>
        <p>{label}</p>
      </div>
      <strong className="ndm-stat-value">{value ?? "—"}</strong>
    </div>
  );
}
function DashboardHeading({ icon: Icon, children }) {
  return (
    <h2 className="ndm-dashboard-heading">
      <span className="ndm-dashboard-heading-icon"><Icon size={20} aria-hidden="true" /></span>
      {children}
    </h2>
  );
}
function DashboardEmpty({ icon: Icon, children }) {
  return (
    <div className="ndm-dashboard-empty">
      <span><Icon size={24} aria-hidden="true" /></span>
      <p>{children}</p>
    </div>
  );
}
function DashboardShortcut({ to, icon: Icon, children, description }) {
  return (
    <Link className="ndm-dashboard-shortcut" to={to}>
      <span className="ndm-dashboard-shortcut-icon"><Icon size={22} aria-hidden="true" /></span>
      <span className="ndm-dashboard-shortcut-text">
        <strong>{children}</strong>
        <small>{description}</small>
      </span>
      <ArrowRight className="ndm-dashboard-shortcut-arrow" size={19} aria-hidden="true" />
    </Link>
  );
}
function ProfileDetail({ onClose }) {
  const r = useResource("/members/me/profile");
  return (
    <Modal title="My biodata" onClose={onClose}>
      <Resource resource={r}>
        {(p) => (
          <>
            <div className="ndm-detail-head">
              <div className="ndm-gallery">
                {(p.photos || []).map((ph) => <Photo key={ph.photoId} url={ph.url} alt={p.values?.fullName || p.fullName}/>)}
              </div>
              <div>
                <h2>{p.fullName || p.values?.fullName}</h2>
                <p>{p.matrimonyId}</p>
                {p.approvalStatus && <Badge value={p.approvalStatus} />}
              </div>
            </div>
            <Details values={p.values || p} labels={p.labels} exclude={["consent"]}/>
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
      <div className="ndm-page ndm-stack ndm-dashboard">
        <Resource resource={own}>
          {(p) => (
            <div className="ndm-panel ndm-welcome">
              <Photo
                url={
                  p.photos?.find((x) => x.isPrimary)?.url || p.photos?.[0]?.url
                }
              />
              <div className="ndm-dashboard-identity">
                <p className="ndm-dashboard-greeting">Welcome back</p>
                <h2>{p.values.fullName || member?.fullName}</h2>
                <div className="ndm-dashboard-id">
                  <span>Matrimony ID: <strong>{p.matrimonyId}</strong></span>
                  <Badge value={p.approvalStatus} />
                </div>
              </div>
              <div className="ndm-inline ndm-dashboard-profile-actions">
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
            membership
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
        <div className="ndm-two ndm-dashboard-main">
          <section className="ndm-panel ndm-dashboard-membership">
            <DashboardHeading icon={CreditCard}>Membership details</DashboardHeading>
            <Resource resource={membership}>
              {(v) => (
                <>
                  <div className="ndm-dashboard-plan">
                    <div>
                      <p className="ndm-dashboard-plan-label">Your current plan</p>
                      <h3>{v.plan.displayName}</h3>
                      {v.plan.validityLabel && v.plan.validityLabel.toLowerCase() !== v.plan.displayName.toLowerCase() && (
                        <p className="ndm-dashboard-validity"><CalendarDays size={15} aria-hidden="true" /> {v.plan.validityLabel}</p>
                      )}
                    </div>
                    <Badge value={v.status} />
                  </div>
                  <div className="ndm-dashboard-credits">
                    <div className="ndm-dashboard-credit-summary">
                      <div><span>Contacts viewed</span><strong>{v.usage.contacts.used}</strong></div>
                      <div><span>Contacts remaining</span><strong>{v.usage.contacts.remaining}</strong></div>
                      <div><span>Total credits</span><strong>{v.usage.contacts.limit}</strong></div>
                    </div>
                    <p className="ndm-dashboard-credit-caption">
                      <strong>{v.usage.contacts.used} of {v.usage.contacts.limit}</strong> contact credits used
                    </p>
                    <div className="ndm-progress" aria-hidden="true">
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
                  </div>
                  <p className="ndm-dashboard-plan-note">
                    <Check size={17} aria-hidden="true" />
                    {v.endsAt
                      ? "Expires " + date(v.endsAt)
                      : v.status === "FREE"
                        ? "Unlimited profile visits and interests"
                        : "No calendar expiry"}
                  </p>
                  <div className="ndm-dashboard-membership-actions">
                    <Link className="ndm-btn" to="/membership-plans">
                      View membership plans <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  </div>
                </>
              )}
            </Resource>
          </section>
          <section className="ndm-panel ndm-dashboard-discover">
            <DashboardHeading icon={HeartHandshake}>Discover your matches</DashboardHeading>
            <div className="ndm-dashboard-shortcuts">
              <DashboardShortcut to="/dashboard/matches" icon={HeartHandshake} description="Profiles based on your partner preferences">
                My matches
              </DashboardShortcut>
              <DashboardShortcut to="/dashboard/browse-profiles" icon={Search} description="Explore approved member profiles">
                Browse profiles
              </DashboardShortcut>
              <DashboardShortcut to="/dashboard/interests" icon={Send} description="Review interests received and sent">
                View interests
              </DashboardShortcut>
            </div>
          </section>
        </div>
        <ErrorNotice error={error || favorites.error || interests.error} />
        {message && (
          <p role="status" className="ndm-verified">
            {message}
          </p>
        )}
        <section className="ndm-panel ndm-dashboard-history">
          <DashboardHeading icon={History}>Membership history</DashboardHeading>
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
                <DashboardEmpty icon={History}>No paid subscriptions yet.</DashboardEmpty>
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
        <PaymentHistory dashboard />
        {show && <ProfileDetail onClose={() => setShow(false)} />}
      </div>
    </>
  );
}
function Listing({ mode }) {
  const [page, setPage] = useState(1),
    [criteria, setCriteria] = useState(null),
    [direction, setDirection] = useState("received"),
    [status, setStatus] = useState("ALL"),
    [selected, setSelected] = useState(null),
    [save, setSave] = useState(false);
  const saved = useResource(mode === "browse" ? "/members/me/saved-search" : null);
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
  const reloadSaved = saved.reload;
  useEffect(() => {
    if (mode === "browse" && save && listing.data) reloadSaved();
  }, [mode, save, listing.data, reloadSaved]);
  const appliedCount = criteria ? Object.keys(criteria).filter(k=>!k.endsWith("Other")&&!["ageMin","ageMax","heightMin","heightMax"].includes(k)).length + Number(Boolean(criteria.ageMin||criteria.ageMax)) + Number(Boolean(criteria.heightMin||criteria.heightMax)) : 0;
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
      <div className="ndm-page ndm-stack ndm-member-listing">
        {mode === "browse" && (
          <ProfileSearch
            saved={saved}
            searching={listing.loading}
            appliedCount={appliedCount}
            onSearch={(v, s) => {
              setPage(1);
              setCriteria(v);
              setSave(s);
              if (JSON.stringify(v) === JSON.stringify(criteria) && save === s)
                listing.reload();
            }}
            onId={id=>setSelected({id,fromId:true})}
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
                  <option key={s} value={s}>{s === "ACCEPTED" ? "Approved" : title(s.toLowerCase())}</option>
                ),
              )}
            </select>
          </div>
        )}
        <Resource resource={listing}>
          {(data) => (
            <>
              <div className="ndm-between ndm-member-results-heading">
                <div>
                  <h2>{mode === "browse" ? "Search results" : mode === "matches" ? "Your matches" : mode === "favorites" ? "Your favorites" : "Your interests"}</h2>
                  <p>{data.total} {mode === "interests" ? "interests" : "profiles"}{mode === "browse" ? " found" : ""}</p>
                </div>
                <button className="ndm-btn outline small" onClick={()=>{listing.reload(); relations.reload();}}>
                  Refresh
                </button>
              </div>
              {relations.error && <ErrorNotice error={relations.error} />}
              <div className="ndm-member-cards">
                {records.map((r) => (
                  <ProfileCard
                    key={r.interestId || r.matrimonyId}
                    candidate={r}
                    relationship={relationById[r.matrimonyId]}
                    relationshipPending={mode==="browse" && (relations.loading || !!relations.error)}
                    interestRecord={mode === "interests" ? r : undefined}
                    onDetail={id=>setSelected({id,fromId:false})}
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
          <MemberProfileDetail key={selected.id} id={selected.id} fromId={selected.fromId} onClose={() => setSelected(null)} />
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
function PaymentHistory({ dashboard = false }) {
  const [cursor, setCursor] = useState(null),
    [trail, setTrail] = useState([]);
  const r = useResource("/payments/orders" + query({ pageSize: 10, cursor }));
  return (
    <section className={"ndm-panel" + (dashboard ? " ndm-dashboard-history" : "")}>
      {dashboard ? (
        <DashboardHeading icon={ReceiptText}>Payment history</DashboardHeading>
      ) : <h2>Payment history</h2>}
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
            dashboard ? (
              <DashboardEmpty icon={ReceiptText}>No payment transactions yet.</DashboardEmpty>
            ) : <Empty>No payment transactions yet.</Empty>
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
