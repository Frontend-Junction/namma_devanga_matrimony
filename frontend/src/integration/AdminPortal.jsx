import { useState } from "react";
import {
  Link,
  Navigate,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { useSelector } from "react-redux";
import {
  LayoutDashboard,
  ClipboardCheck,
  UsersRound,
  CreditCard,
  ReceiptText,
  Activity,
  LogOut,
  ShieldCheck,
  UserPlus,
  Menu,
  X,
  HeartHandshake,
  RefreshCw,
  ChevronRight,
  CheckCircle2,
  Clock,
  UserRound,
  AlertCircle,
} from "lucide-react";
import { api, query, signIn, signOut } from "../services/api";
import { adminAuthError } from "../services/adminErrors";
import {
  Field,
  Password,
  ErrorNotice,
  Loading,
  Resource,
  useResource,
  Badge,
  Photo,
  Details,
  Empty,
  Modal,
  Pagination,
  date,
  money,
  title,
} from "./shared";
const ROOT = "/nammaDevanaga-adminDashboard",
  CREATE = "/create-nammaDevanga-admin",
  OP = "/admin/operations";
const nav = [
  ["", "Overview", LayoutDashboard],
  ["/reviews", "Profile Reviews", ClipboardCheck],
  ["/profiles", "All Profiles", UsersRound],
  ["/memberships", "Memberships", CreditCard],
  ["/transactions", "Transactions", ReceiptText],
  ["/audit", "Audit & Activity", Activity],
  ["/enquiries", "Contact Enquiries", ReceiptText],
];
function AdminAuth({ create = false }) {
  const {
    admin,
    member,
    ready,
    error: sessionError,
  } = useSelector((s) => s.auth);
  const location = useLocation();
  const afterLogin =
    location.state?.adminReturnTo === CREATE
      ? CREATE
      : location.pathname.toLowerCase().startsWith(ROOT.toLowerCase() + "/")
        ? location.pathname + location.search
        : ROOT;
  const navigate = useNavigate(),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [confirmation, setConfirm] = useState(""),
    [totp, setTotp] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [done, setDone] = useState(false);
  const policy = useResource(!create && !member ? "/auth/admin/login-policy" : null, {
    public: true,
  });
  const requiresTotp = policy.data?.requiresTotp === true;
  if (!ready) return <Loading />;
  async function switchAccount() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await signOut();
      if (create) {
        navigate(ROOT, {
          replace: true,
          state: { adminReturnTo: CREATE },
        });
      }
    } catch {
      setError("Unable to sign out. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  async function submit(e) {
    e.preventDefault();
    if (member || busy) return;
    setBusy(true);
    setError("");
    try {
      if (create) {
        if (password !== confirmation) {
          setError("Passwords must match.");
          return;
        }
        await api(admin ? "/admin/accounts" : "/admin/setup", {
          method: "POST",
          body: {
            email: email.trim(),
            password,
            confirmPassword: confirmation,
          },
          public: !admin,
        });
        setDone(true);
        setPassword("");
        setConfirm("");
      } else {
        const user = await signIn(
          email.trim(),
          password,
          true,
          requiresTotp ? totp : undefined,
        );
        if (user?.role !== "ADMIN")
          throw new Error(
            "The backend did not return an administrator session.",
          );
        navigate(afterLogin, { replace: true });
      }
    } catch (e) {
      setError(adminAuthError(e, create));
      // Diagnostics stay out of the UI. Never log request data or credentials.
      if (import.meta.env.DEV) {
        console.warn("Administrator request failed", { status: e.status, code: e.code });
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="ndm-admin-auth">
      <div className="ndm-auth-brand">
        <HeartHandshake size={38} />
        <div>
          <strong>Namma Devanga Matrimony</strong>
          <small>Administration portal</small>
        </div>
      </div>
      <section className="ndm-auth-card ndm-panel">
        <div className="ndm-auth-icon">
          {create ? <UserPlus size={34} /> : <ShieldCheck size={34} />}
        </div>
        <h1>{create ? "Create administrator" : "Administrator login"}</h1>
        <p className="ndm-muted">
          {member
            ? "You are signed in as a member. To continue, sign out and sign in with an administrator account."
            : create
            ? admin
              ? "Create another authorized administrator."
              : "First-time local administrator setup. Server authorization is required."
            : "Sign in with your authorized administrator account."}
        </p>
        <ErrorNotice
          error={error || (sessionError ? "Unable to restore your session. Please sign in again." : "")}
        />
        {member ? (
          <div className="ndm-form">
            <button
              type="button"
              className="ndm-btn full"
              disabled={busy}
              onClick={switchAccount}
            >
              {busy ? "Please wait…" : "Sign out & continue to administrator login"}
            </button>
            <Link to="/dashboard" className="ndm-link text-center">
              Back to my dashboard
            </Link>
          </div>
        ) : done ? (
          <div className="ndm-success">
            <CheckCircle2 size={44} />
            <h3>Administrator created</h3>
            <p>Use the new account on the administrator login page.</p>
            <Link className="ndm-btn full" to={ROOT}>
              {admin ? "Back to dashboard" : "Administrator login"}
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="ndm-form">
            <Field label="Email address" required>
              <input
                type="email"
                required
                maxLength={254}
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@example.com"
              />
            </Field>
            <Field
              label="Password"
              required
              hint={create ? "At least 10 characters." : undefined}
            >
              <Password
                required
                minLength={create ? 10 : undefined}
                maxLength={128}
                autoComplete={create ? "new-password" : "current-password"}
                value={password}
                onChange={setPassword}
              />
            </Field>
            {!create && requiresTotp && (
              <Field label="Authenticator code" required>
                <input
                  required
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  autoComplete="one-time-code"
                  value={totp}
                  onChange={(e) => setTotp(e.target.value.replace(/\D/g, ""))}
                />
              </Field>
            )}
            {create && (
              <Field label="Confirm password" required>
                <Password
                  required
                  minLength={10}
                  maxLength={128}
                  autoComplete="new-password"
                  value={confirmation}
                  onChange={setConfirm}
                />
              </Field>
            )}
            <button
              type="submit"
              className="ndm-btn full"
              disabled={busy || (!create && policy.loading)}
            >
              {busy
                ? "Please wait…"
                : create
                  ? "Create administrator"
                  : "Secure login"}
            </button>
            {create && (
              <Link to={ROOT} className="ndm-link text-center">
                Back to administrator login
              </Link>
            )}
          </form>
        )}
        <div className="ndm-admin-secure">
          <ShieldCheck size={16} /> Authorized access only
        </div>
      </section>
    </main>
  );
}
function AdminStat({ label, value, icon: Icon, color = "rose" }) {
  return (
    <div className="ndm-admin-stat">
      <div>
        <p>{label}</p>
        <strong>
          {value == null ? "—" : Number(value).toLocaleString("en-IN")}
        </strong>
      </div>
      <span className={"ndm-admin-stat-icon " + color}>
        <Icon size={24} />
      </span>
    </div>
  );
}
function AdminOverview() {
  const stats = useResource(OP + "/dashboard"),
    recent = useResource("/admin/profiles?status=PENDING&page=1&pageSize=5");
  const [detail, setDetail] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState("");
  const [notice, setNotice] = useState("");
  async function refresh() {
    setRefreshing(true);
    setRefreshError("");
    setNotice("");
    try {
      const result = await api(OP + "/dashboard/refresh", {method: "POST", body: {}});
      if (!result.refreshed) setNotice("A statistics refresh is already running. Refresh again shortly.");
      stats.reload();
      recent.reload();
    } catch (e) {
      setRefreshError(e.message);
      // Live profile counts remain available even if snapshot refresh is busy.
      stats.reload();
      recent.reload();
    } finally {
      setRefreshing(false);
    }
  }
  const m = stats.data?.metrics,
    p = m?.profiles;
  const total = p?.total || 0,
    approved = p?.approved || 0,
    pending = p?.pending || 0,
    rejected = p?.rejected || 0;
  const a = total ? (approved / total) * 100 : 0,
    b = total ? (pending / total) * 100 : 0,
    c = total ? (rejected / total) * 100 : 0;
  return (
    <div className="ndm-admin-content ndm-stack">
      <div className="ndm-between">
        <div>
          <h1>Dashboard Overview</h1>
          <p className="ndm-muted">
            Manage your matrimony community, profiles and subscriptions.
          </p>
        </div>
        <button
          className="ndm-btn outline"
          onClick={refresh}
          disabled={refreshing}
        >
          <RefreshCw size={16} /> {refreshing ? "Refreshing…" : "Refresh"}
        </button>
      </div>
      <ErrorNotice error={stats.error || refreshError} />
      {notice && <div className="ndm-note" role="status">{notice}</div>}
      {stats.loading && <Loading small />}
      {!stats.loading && !stats.error && !stats.data?.calculatedAt && (
        <div className="ndm-note">
          Membership and payment statistics are not ready yet. Select Refresh.
          Profile counts are current.
        </div>
      )}
      <div className="ndm-admin-stats">
        <AdminStat label="Total profiles" value={p?.total} icon={UsersRound} />
        <AdminStat
          label="Pending reviews"
          value={p?.pending}
          icon={Clock}
          color="amber"
        />
        <AdminStat
          label="Approved profiles"
          value={p?.approved}
          icon={CheckCircle2}
          color="green"
        />
        <AdminStat
          label="Rejected profiles"
          value={p?.rejected}
          icon={AlertCircle}
          color="red"
        />
      </div>
      {stats.data?.calculatedAt && (
        <small className="ndm-muted">
          Membership and payment snapshot:{" "}
          {new Date(stats.data.calculatedAt).toLocaleString("en-IN", {
            timeZone: "Asia/Kolkata",
          })}
        </small>
      )}
      <div className="ndm-admin-overview-grid">
        <section className="ndm-panel">
          <div className="ndm-between">
            <h2>Profile status</h2>
            <span className="ndm-muted">All profiles</span>
          </div>
          <div className="ndm-donut-row">
            <div
              className="ndm-donut"
              style={{
                background:
                  m && total
                    ? "conic-gradient(#468866 0% " +
                      a +
                      "%, #d6ab64 " +
                      a +
                      "% " +
                      (a + b) +
                      "%, #ba6270 " +
                      (a + b) +
                      "% " +
                      (a + b + c) +
                      "%, #e7e1dc " +
                      (a + b + c) +
                      "% 100%)"
                    : "#e7e1dc",
              }}
            >
              <div>
                <strong>{p?.total ?? "—"}</strong>
                <small>Total profiles</small>
              </div>
            </div>
            <div className="ndm-legend">
              <p>
                <i className="green" />
                Approved <strong>{p?.approved ?? "—"}</strong>
              </p>
              <p>
                <i className="amber" />
                Pending <strong>{p?.pending ?? "—"}</strong>
              </p>
              <p>
                <i className="red" />
                Rejected <strong>{p?.rejected ?? "—"}</strong>
              </p>
            </div>
          </div>
        </section>
        <section className="ndm-panel">
          <h2>Membership & payment overview</h2>
          <dl className="ndm-metric-list">
            {[
              ["Active subscriptions", m?.subscriptions?.active],
              ["Expiring next 7 days", m?.subscriptions?.expiringNext7Days],
              ["Paid orders", m?.payments?.paid],
              ["Pending orders", m?.payments?.pending],
              ["Orders needing review", m?.payments?.review],
              ["Refunded orders", m?.payments?.refunded],
              ["Closure requests", m?.pendingClosures],
              ["Suspended members", m?.suspendedMembers],
            ].map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v ?? "—"}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
      <section className="ndm-panel">
        <div className="ndm-between">
          <h2>Profiles awaiting review</h2>
          <Link className="ndm-link" to={ROOT + "/reviews"}>
            View all <ChevronRight size={16} />
          </Link>
        </div>
        <Resource resource={recent}>
          {(d) => <ProfileTable profiles={d.profiles} onOpen={setDetail} />}
        </Resource>
      </section>
      {detail && (
        <AdminProfile
          id={detail}
          onClose={() => setDetail(null)}
          onChanged={(message) => {
            recent.reload();
            stats.reload();
            setDetail(null);
            setNotice(message);
          }}
        />
      )}
    </div>
  );
}
function ProfileTable({ profiles, onOpen }) {
  return profiles.length ? (
    <div className="ndm-table-wrap">
      <table>
        <thead>
          <tr>
            <th>Member</th>
            <th>Matrimony ID</th>
            <th>City</th>
            <th>Submitted</th>
            <th>Review status</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {profiles.map((p) => (
            <tr key={p.matrimonyId}>
              <td>
                <div className="ndm-inline">
                  <span className="ndm-table-avatar">
                    <UserRound size={18} />
                  </span>
                  <div>
                    <strong>{p.fullName}</strong>
                    <small className="block">
                      {p.gender} · {p.caste}
                    </small>
                  </div>
                </div>
              </td>
              <td>{p.matrimonyId}</td>
              <td>{p.currentCity}</td>
              <td>{date(p.createdAt)}</td>
              <td>
                <Badge value={p.approvalStatus} />
              </td>
              <td>
                <button
                  className="ndm-btn outline small"
                  onClick={() => onOpen(p.matrimonyId)}
                >
                  {p.approvalStatus === "PENDING" ? "Review" : "View"}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <Empty>No profiles found.</Empty>
  );
}
function AdminProfile({ id, onClose, onChanged }) {
  const r = useResource("/admin/profiles/" + id),
    [reason, setReason] = useState(""),
    [statusReason, setStatusReason] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function review(decision) {
    if (decision === "REJECTED" && !reason.trim()) {
      setError("Enter a rejection reason.");
      return;
    }
    if (
      !confirm(
        decision === "APPROVED"
          ? "Approve profile and allow member login?"
          : "Reject profile and notify the member?",
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      const result = await api("/admin/profiles/" + id + "/review", {
        method: "PATCH",
        body: { decision, reason: reason.trim() || null },
      });
      onChanged(result.approvalStatus === "APPROVED" ? "Profile approved successfully. The member can now sign in if their account is eligible." : "Profile rejected successfully.");
    } catch (e) {
      setError(e.message);
      if (e.status === 409) r.reload();
    } finally {
      setBusy(false);
    }
  }
  async function account(p) {
    if (!statusReason.trim()) {
      setError("Enter the reason for the account status change.");
      return;
    }
    const status = p.accountStatus === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    if (
      !confirm(
        "Change account status to " +
          status +
          "? Existing sessions will be revoked.",
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      await api(OP + "/members/" + id + "/status", {
        method: "PATCH",
        body: {
          expectedStatus: p.accountStatus,
          status,
          reason: statusReason.trim(),
        },
      });
      onChanged(status === "SUSPENDED" ? "Member account suspended." : "Member account restored.");
    } catch (e) {
      setError(e.message);
      if (e.status === 409) r.reload();
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title={"Review profile · " + id} onClose={onClose}>
      <Resource resource={r}>
        {(p) => (
          <div className="ndm-stack">
            <div className="ndm-between">
              <h2>{p.values.fullName}</h2>
              <div className="ndm-inline">
                <Badge value={p.approvalStatus} />
                <Badge value={p.accountStatus} />
              </div>
            </div>
            <div className="ndm-gallery">
              {p.photos.map((ph) => (
                <Photo
                  key={ph.photoId}
                  url={ph.url}
                  alt={"Review photo " + ph.position}
                />
              ))}
            </div>
            <h3>Contact verification</h3>
            <Details values={p.contacts} />
            <h3>Biodata</h3>
            <Details values={p.values} labels={p.labels} />
            <h3>Review history</h3>
            {p.history?.length ? (
              p.history.map((h) => (
                <div className="ndm-note" key={h.review_id}>
                  {h.previous_status} → {h.new_status} · {date(h.reviewed_at)}{" "}
                  {h.reason && "· " + h.reason}
                </div>
              ))
            ) : (
              <p className="ndm-muted">Not reviewed yet.</p>
            )}
            <ErrorNotice error={error} />
            {p.approvalStatus === "PENDING" && (
              <div className="ndm-panel compact">
                <Field label="Review reason (required for rejection)">
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </Field>
                <div className="ndm-inline mt-3">
                  <button
                    className="ndm-btn green"
                    disabled={busy}
                    onClick={() => review("APPROVED")}
                  >
                    Approve profile
                  </button>
                  <button
                    className="ndm-btn danger"
                    disabled={busy}
                    onClick={() => review("REJECTED")}
                  >
                    Reject profile
                  </button>
                </div>
              </div>
            )}
            {["ACTIVE", "SUSPENDED"].includes(p.accountStatus) && (
              <div className="ndm-panel compact">
                <Field label="Reason for changing account status">
                  <input
                    maxLength={300}
                    value={statusReason}
                    onChange={(e) => setStatusReason(e.target.value)}
                  />
                </Field>
                <button
                  className="ndm-btn outline mt-3"
                  disabled={busy}
                  onClick={() => account(p)}
                >
                  {p.accountStatus === "ACTIVE"
                    ? "Suspend account"
                    : "Restore account"}
                </button>
              </div>
            )}
          </div>
        )}
      </Resource>
    </Modal>
  );
}
function AdminProfiles({ reviews = false }) {
  const [page, setPage] = useState(1),
    [status, setStatus] = useState(reviews ? "PENDING" : "ALL"),
    [id, setId] = useState(""),
    [filter, setFilter] = useState(""),
    [detail, setDetail] = useState(null),
    [notice, setNotice] = useState("");
  const r = useResource(
    "/admin/profiles" +
      query({ status, page, pageSize: 20, matrimonyId: filter }),
  );
  return (
    <div className="ndm-admin-content ndm-stack">
      <h1>{reviews ? "Profile Reviews" : "All Profiles"}</h1>
      {notice && <div className="ndm-success" role="status">{notice}</div>}
      <section className="ndm-panel">
        <div className="ndm-between">
          <label className="ndm-inline">
            Review status{" "}
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              {["ALL", "PENDING", "APPROVED", "REJECTED"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <form
            className="ndm-inline"
            onSubmit={(e) => {
              e.preventDefault();
              setFilter(id.trim().toUpperCase());
              setPage(1);
            }}
          >
            <input
              aria-label="Matrimony ID"
              pattern="[Nn][Dd][Mm][0-9]{8,19}"
              placeholder="Enter Matrimony ID"
              value={id}
              onChange={(e) => setId(e.target.value)}
            />
            <button className="ndm-btn">Search</button>
            <button
              type="button"
              className="ndm-btn outline"
              onClick={() => {
                setFilter("");
                setId("");
                setPage(1);
              }}
            >
              Clear
            </button>
          </form>
        </div>
        <Resource resource={r}>
          {(d) => (
            <>
              <p className="ndm-muted">{d.total} profiles</p>
              <ProfileTable profiles={d.profiles} onOpen={setDetail} />
              <Pagination page={page} total={d.total} onPage={setPage} />
            </>
          )}
        </Resource>
      </section>
      {detail && (
        <AdminProfile
          id={detail}
          onClose={() => setDetail(null)}
          onChanged={(message) => {
            setDetail(null);
            setPage(1);
            setNotice(message);
            r.reload();
          }}
        />
      )}
    </div>
  );
}
function CursorTable({
  endpoint,
  columns,
  statusFilter = [],
  withId = false,
  onOpen,
  actionLabel = "View",
}) {
  const [cursor, setCursor] = useState(null),
    [trail, setTrail] = useState([]),
    [status, setStatus] = useState(""),
    [typed, setTyped] = useState(""),
    [id, setId] = useState("");
  const r = useResource(
    endpoint + query({ limit: 25, before: cursor,
      status: statusFilter.length ? status : undefined,
      matrimonyId: withId ? id : undefined }),
  );
  // User-triggered mutations remount this table via its parent key.
  return (
    <section className="ndm-panel">
      <div className="ndm-between">
        {statusFilter.length > 0 && (
          <select
            aria-label="Filter status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setCursor(null);
              setTrail([]);
            }}
          >
            <option value="">All statuses</option>
            {statusFilter.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        )}
        {withId && (
          <form
            className="ndm-inline"
            onSubmit={(e) => {
              e.preventDefault();
              setId(typed.toUpperCase().trim());
              setCursor(null);
              setTrail([]);
            }}
          >
            <input
              placeholder="Matrimony ID"
              aria-label="Matrimony ID"
              pattern="[Nn][Dd][Mm][0-9]{8,19}"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
            />
            <button className="ndm-btn outline">Filter</button>
          </form>
        )}
        <button className="ndm-link" onClick={r.reload}>
          Refresh
        </button>
      </div>
      <Resource resource={r}>
        {(d) =>
          (
            <>
              {d.items.length ? <div className="ndm-table-wrap">
                <table>
                  <thead>
                    <tr>
                      {columns.map(([label]) => (
                        <th key={label}>{label}</th>
                      ))}
                      {onOpen && <th>Action</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {d.items.map((row, i) => (
                      <tr
                        key={
                          row.orderId ||
                          row.requestId ||
                          row.subscriptionId ||
                          row.auditId ||
                          row.enquiryId ||
                          i
                        }
                      >
                        {columns.map(([label, get]) => (
                          <td key={label}>{get(row)}</td>
                        ))}
                        {onOpen && (
                          <td>
                            <button
                              className="ndm-btn outline small"
                              onClick={() => onOpen(row)}
                            >
                              {actionLabel}
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div> : <Empty />}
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
          )
        }
      </Resource>
    </section>
  );
}
function PlanEditor({ plan, onClose, onSaved }) {
  const [v, setV] = useState({
      expectedVersion: plan.catalogVersion,
      displayName: plan.displayName,
      priceInr: plan.priceInr == null ? "" : String(plan.priceInr),
      validityType: plan.validityType,
      durationMonths: plan.durationMonths ?? 12,
      contactLimit: plan.contactLimit,
      relationshipManager: plan.relationshipManager,
      description: {
        intro: plan.description.intro,
        highlights: plan.description.highlights,
      },
      badgeText: plan.badgeText || "",
      isPublished: plan.isPublished,
      sortOrder: plan.sortOrder,
    }),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [highlights, setHighlights] = useState(
      plan.description.highlights.join("\n"),
    );
  const update = (k, x) => setV((p) => ({ ...p, [k]: x }));
  async function submit(e) {
    e.preventDefault();
    if (
      !confirm(
        "Save changes for future subscriptions? Existing paid plan snapshots remain unchanged.",
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      await api(OP + "/plans/" + plan.planCode, {
        method: "PUT",
        body: {
          ...v,
          priceInr: v.priceInr || null,
          durationMonths:
            v.validityType === "MONTHS" ? Number(v.durationMonths) : null,
          contactLimit: Number(v.contactLimit),
          sortOrder: Number(v.sortOrder),
          badgeText: v.badgeText || null,
          description: {
            intro: v.description.intro,
            highlights: highlights
              .split("\n")
              .map((x) => x.trim())
              .filter(Boolean),
          },
        },
      });
      onSaved();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title={"Edit membership plan · " + plan.planCode} onClose={onClose}>
      <form className="ndm-form" onSubmit={submit}>
        <ErrorNotice error={error} />
        <div className="ndm-field-grid">
          <Field label="Plan name" required>
            <input
              required
              maxLength={100}
              value={v.displayName}
              onChange={(e) => update("displayName", e.target.value)}
            />
          </Field>
          <Field label="Price (₹)" required={v.isPublished}>
            <input
              required={v.isPublished}
              inputMode="decimal"
              pattern="[0-9]+(\.[0-9]{1,2})?"
              value={v.priceInr}
              onChange={(e) => update("priceInr", e.target.value)}
            />
          </Field>
          <Field label="Validity type">
            <select
              value={v.validityType}
              onChange={(e) => update("validityType", e.target.value)}
            >
              <option value="MONTHS">Months</option>
              <option value="UNTIL_MARRIED">Till you marry</option>
            </select>
          </Field>
          {v.validityType === "MONTHS" && (
            <Field label="Duration in months">
              <input
                type="number"
                required
                min={1}
                max={120}
                value={v.durationMonths}
                onChange={(e) => update("durationMonths", e.target.value)}
              />
            </Field>
          )}
          <Field label="Contact credits">
            <input
              type="number"
              required
              min={0}
              max={100000}
              value={v.contactLimit}
              onChange={(e) => update("contactLimit", e.target.value)}
            />
          </Field>
          <Field label="Badge text">
            <input
              maxLength={60}
              value={v.badgeText}
              onChange={(e) => update("badgeText", e.target.value)}
            />
          </Field>
          <Field label="Sort order">
            <input
              type="number"
              required
              min={0}
              max={10000}
              value={v.sortOrder}
              onChange={(e) => update("sortOrder", e.target.value)}
            />
          </Field>
        </div>
        <Field label="Plan description">
          <textarea
            rows={4}
            maxLength={1000}
            value={v.description.intro}
            onChange={(e) =>
              update("description", { ...v.description, intro: e.target.value })
            }
          />
        </Field>
        <Field label="Highlights (one per line, up to 12)">
          <textarea
            rows={5}
            value={highlights}
            onChange={(e) => setHighlights(e.target.value)}
          />
        </Field>
        <label className="ndm-check">
          <input
            type="checkbox"
            checked={v.relationshipManager}
            onChange={(e) => update("relationshipManager", e.target.checked)}
          />{" "}
          Dedicated relationship manager benefit
        </label>
        <label className="ndm-check">
          <input
            type="checkbox"
            checked={v.isPublished}
            onChange={(e) => update("isPublished", e.target.checked)}
          />{" "}
          Publish plan
        </label>
        <button className="ndm-btn" disabled={busy}>
          {busy ? "Saving…" : "Save plan configuration"}
        </button>
      </form>
    </Modal>
  );
}
function AdminMemberships() {
  const [tab, setTab] = useState("subscriptions"),
    [edit, setEdit] = useState(null),
    [closure, setClosure] = useState(null),
    [note, setNote] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [refresh, setRefresh] = useState(0),
    plans = useResource(tab === "plans" ? OP + "/plans" : null);
  async function decide(decision) {
    setBusy(true);
    setError("");
    try {
      await api(OP + "/closure-requests/" + closure.requestId, {
        method: "PATCH",
        body: { decision, note },
      });
      setClosure(null);
      setRefresh((x) => x + 1);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="ndm-admin-content ndm-stack">
      <h1>Memberships</h1>
      <div className="ndm-tabs">
        {["subscriptions", "plans", "closures"].map((t) => (
          <button
            key={t}
            className={tab === t ? "active" : ""}
            onClick={() => setTab(t)}
          >
            {title(t)}
          </button>
        ))}
      </div>
      {tab === "subscriptions" && (
        <CursorTable
          endpoint={OP + "/subscriptions"}
          withId
          statusFilter={["ACTIVE", "EXPIRED", "CANCELLED", "SCHEDULED"]}
          columns={[
            ["Member", (r) => r.matrimonyId],
            ["Plan", (r) => r.planName],
            ["Amount", (r) => money(r.amountPaise)],
            [
              "Contacts used",
              (r) => r.contactUsage.used + "/" + r.contactUsage.limit,
            ],
            ["Start", (r) => date(r.startsAt)],
            ["End", (r) => date(r.endsAt)],
            ["Status", (r) => <Badge value={r.status} />],
          ]}
        />
      )}
      {tab === "plans" && (
        <Resource resource={plans}>
          {(d) => (
            <div className="ndm-plans">
              {d.plans.map((p) => (
                <div className="ndm-plan" key={p.planCode}>
                  <h2>{p.displayName}</h2>
                  <Badge value={p.isPublished ? "PUBLISHED" : "UNPUBLISHED"} />
                  <strong className="ndm-plan-price">
                    {money(p.pricePaise)}
                  </strong>
                  <p>
                    {p.validityLabel} · {p.contactLimit} contacts
                  </p>
                  <p>{p.description.intro}</p>
                  <button
                    className="ndm-btn outline"
                    onClick={() => setEdit(p)}
                  >
                    Edit plan
                  </button>
                </div>
              ))}
            </div>
          )}
        </Resource>
      )}
      {tab === "closures" && (
        <CursorTable
          key={refresh}
          endpoint={OP + "/closure-requests"}
          statusFilter={["PENDING", "APPROVED", "REJECTED"]}
          columns={[
            ["Member", (r) => r.matrimonyId],
            ["Reason", (r) => title(r.reason)],
            ["Requested", (r) => date(r.createdAt)],
            ["Status", (r) => <Badge value={r.status} />],
          ]}
          onOpen={(r) => {
            setClosure(r);
            setNote("");
            setError("");
          }}
          actionLabel="Review"
        />
      )}
      {edit && (
        <PlanEditor
          plan={edit}
          onClose={() => setEdit(null)}
          onSaved={() => {
            setEdit(null);
            plans.reload();
          }}
        />
      )}
      {closure && (
        <Modal
          title="Membership closure request"
          onClose={() => setClosure(null)}
        >
          <Details values={closure} />
          <p className="ndm-note">
            Approval closes the membership; it does not automatically issue a
            refund.
          </p>
          {closure.status === "PENDING" && (
            <>
              <Field label="Review note" required>
                <textarea
                  required
                  maxLength={300}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </Field>
              <ErrorNotice error={error} />
              <div className="ndm-inline">
                <button
                  className="ndm-btn green"
                  disabled={busy || !note.trim()}
                  onClick={() => decide("APPROVED")}
                >
                  Approve closure
                </button>
                <button
                  className="ndm-btn danger"
                  disabled={busy || !note.trim()}
                  onClick={() => decide("REJECTED")}
                >
                  Reject closure
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
    </div>
  );
}
function OrderDetail({ id, onClose }) {
  const r = useResource(OP + "/orders/" + id);
  return (
    <Modal title="Payment order details" onClose={onClose}>
      <Resource resource={r}>
        {(o) => (
          <>
            <Details
              values={{ ...o, amount: money(o.amountPaise) }}
              exclude={[
                "transactions",
                "refund",
                "settlements",
                "paymentSessionId",
                "amountPaise",
                "amountInr",
              ]}
            />
            <h3>Transactions</h3>
            {o.transactions?.length ? (
              o.transactions.map((t) => (
                <Details
                  key={t.transactionId}
                  values={{ ...t, amount: money(t.amountPaise) }}
                  exclude={["amountPaise"]}
                />
              ))
            ) : (
              <Empty>No transactions yet.</Empty>
            )}
            {o.refund && (
              <>
                <h3>Refund</h3>
                <Details
                  values={{ ...o.refund, amount: money(o.refund.amountPaise) }}
                  exclude={["amountPaise"]}
                />
              </>
            )}
            <h3>Settlement references</h3>
            {o.settlements?.length ? (
              o.settlements.map((t) => (
                <Details key={t.settlementId + ":" + t.transactionId} values={t} />
              ))
            ) : (
              <Empty>No settlement records yet.</Empty>
            )}
          </>
        )}
      </Resource>
    </Modal>
  );
}
function Transactions() {
  const [id, setId] = useState(null);
  return (
    <div className="ndm-admin-content ndm-stack">
      <h1>Transactions</h1>
      <p className="ndm-muted">
        Verified payment orders, gateway transaction IDs, refunds and settlement
        references.
      </p>
      <CursorTable
        endpoint={OP + "/orders"}
        withId
        statusFilter={[
          "QUEUED",
          "PENDING",
          "EXPIRED",
          "PAID",
          "REVIEW",
          "REFUNDED",
        ]}
        columns={[
          ["Order", (r) => r.orderId],
          ["Member", (r) => r.matrimonyId],
          ["Plan", (r) => r.planName],
          ["Amount", (r) => money(r.amountPaise)],
          ["Account", (r) => r.accountCode],
          ["Date", (r) => date(r.createdAt)],
          ["Status", (r) => <Badge value={r.status} />],
        ]}
        onOpen={(r) => setId(r.orderId)}
      />
      {id && <OrderDetail id={id} onClose={() => setId(null)} />}
    </div>
  );
}
function Audit() {
  const [item, setItem] = useState(null);
  return (
    <div className="ndm-admin-content ndm-stack">
      <h1>Audit & Activity</h1>
      <p className="ndm-muted">Recorded profile reviews, administrator creation, membership actions and enquiry resolution.</p>
      <CursorTable
        endpoint={OP + "/audit"}
        columns={[
          ["Action", (r) => title(r.action)],
          ["Reference", (r) => r.reference],
          ["Administrator", (r) => r.adminUserId],
          ["Date", (r) => date(r.createdAt)],
        ]}
        onOpen={setItem}
      />
      {item && (
        <Modal title="Audit record" onClose={() => setItem(null)}>
          <Details values={item} />
          <pre className="ndm-json">
            {JSON.stringify(item.details, null, 2)}
          </pre>
        </Modal>
      )}
    </div>
  );
}
function Enquiries() {
  const [item, setItem] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [version, setVersion] = useState(0);
  async function resolve() {
    setBusy(true);
    setError("");
    try {
      await api("/admin/enquiries/" + item.enquiryId + "/resolve", {
        method: "PATCH",
        body: {},
      });
      setItem(null);
      setVersion((v) => v + 1);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="ndm-admin-content ndm-stack">
      <h1>Contact Enquiries</h1>
      <p className="ndm-muted">
        Review messages submitted through the public contact form. Follow up
        manually; no automatic email is sent.
      </p>
      <CursorTable
        key={version}
        endpoint="/admin/enquiries"
        statusFilter={["NEW", "RESOLVED"]}
        columns={[
          ["Reference", (r) => r.enquiryId],
          ["Name", (r) => r.fullName],
          ["Type", (r) => title(r.enquiryType)],
          ["Date", (r) => date(r.createdAt)],
          ["Status", (r) => <Badge value={r.status} />],
        ]}
        onOpen={(e) => {
          setItem(e);
          setError("");
        }}
      />
      {item && (
        <Modal title="Contact enquiry" onClose={() => setItem(null)}>
          <Details values={item} />
          <ErrorNotice error={error} />
          {item.status === "NEW" && (
            <button className="ndm-btn" disabled={busy} onClick={resolve}>
              Mark resolved
            </button>
          )}
        </Modal>
      )}
    </div>
  );
}
function AdminShell() {
  const admin = useSelector((s) => s.auth.admin),
    navigate = useNavigate(),
    [menu, setMenu] = useState(false),
    [error, setError] = useState("");
  async function logout() {
    try {
      await signOut();
      navigate(ROOT, { replace: true });
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <div className="ndm-admin">
      <aside className={"ndm-sidebar " + (menu ? "open" : "")}>
        <div className="ndm-sidebar-brand">
          <HeartHandshake size={32} />
          <div>
            <strong>Namma Devanga</strong>
            <small>Matrimony Admin</small>
          </div>
          <button
            className="ndm-icon ndm-sidebar-close"
            aria-label="Close navigation"
            onClick={() => setMenu(false)}
          >
            <X />
          </button>
        </div>
        <div className="ndm-sidebar-nav">
          {nav.map(([path, label, Icon]) => (
            <NavLink
              end={!path}
              key={path}
              to={ROOT + path}
              onClick={() => setMenu(false)}
            >
              <Icon size={20} />
              {label}
            </NavLink>
          ))}
        </div>
        <div className="ndm-sidebar-bottom">
          <Link to={CREATE}>
            <UserPlus size={20} /> Create administrator
          </Link>
          <button onClick={logout}>
            <LogOut size={20} /> Logout
          </button>
        </div>
      </aside>
      <div className="ndm-admin-main">
        <header className="ndm-admin-top">
          <button
            className="ndm-icon ndm-menu"
            aria-label="Open navigation"
            onClick={() => setMenu(!menu)}
          >
            <Menu />
          </button>
          <div>
            <strong>Administration Dashboard</strong>
            <small>Namma Devanga Matrimony</small>
          </div>
          <div className="ndm-admin-user">
            <ShieldCheck size={21} />
            <span>
              <strong>Administrator</strong>
              <small>{admin.email}</small>
            </span>
          </div>
        </header>
        <ErrorNotice error={error} />
        <Routes>
          <Route index element={<AdminOverview />} />
          <Route
            path="reviews"
            element={<AdminProfiles key="reviews" reviews />}
          />
          <Route path="profiles" element={<AdminProfiles key="profiles" />} />
          <Route path="memberships" element={<AdminMemberships />} />
          <Route path="transactions" element={<Transactions />} />
          <Route path="audit" element={<Audit />} />
          <Route path="enquiries" element={<Enquiries />} />
          <Route path="*" element={<Navigate to={ROOT} replace />} />
        </Routes>
      </div>
    </div>
  );
}
export default function AdminPortal({ create = false }) {
  const { ready, member, admin } = useSelector((s) => s.auth);
  if (!ready) return <Loading />;
  // The two roles share one browser session. Leave the admin URL in place
  // and require an explicit account switch, never access as a member.
  if (member) return <AdminAuth create={create} />;
  if (
    create &&
    !admin &&
    (!import.meta.env.DEV || !["localhost", "127.0.0.1", "[::1]"].includes(location.hostname))
  )
    return <Navigate to={ROOT} replace state={{ adminReturnTo: CREATE }} />;
  if (create) return <AdminAuth create />;
  if (!admin) return <AdminAuth />;
  return <AdminShell />;
}
