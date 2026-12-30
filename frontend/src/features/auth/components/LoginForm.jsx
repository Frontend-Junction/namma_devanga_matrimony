import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { signIn } from "../../../services/api";
import {
  ErrorNotice,
  Field,
  Password,
  Loading,
} from "../../../integration/shared";
export default function LoginForm() {
  const { member, ready } = useSelector((s) => s.auth),
    navigate = useNavigate(),
    location = useLocation();
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const next = location.state?.from;
  const target =
    typeof next === "string" &&
    /^\/(?:dashboard(?:\/|$)|membership-plans(?:\?|$)|interests(?:\?|$)|payments\/|payment-status(?:\?|$))/.test(
      next,
    )
      ? next
      : "/dashboard";
  if (!ready) return <Loading small />;
  if (member) return <Navigate to={target} replace />;
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await signIn(email, password);
      navigate(target, { replace: true });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="ndm-form" onSubmit={submit}>
      {new URLSearchParams(location.search).get("review") === "submitted" && (
        <div className="ndm-note">
          Your updated biodata was submitted for administrator review. Sign in
          after approval.
        </div>
      )}
      <ErrorNotice error={error} />
      <Field label="Email address" required>
        <input
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="name@example.com"
        />
      </Field>
      <Field label="Password" required>
        <Password
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          required
        />
      </Field>
      <Link className="ndm-link text-right" to="/forgot-password">
        Forgot password?
      </Link>
      <button disabled={busy} className="ndm-btn full">
        {busy ? "Signing in…" : "Member Login"}
      </button>
      <p className="text-center text-sm">
        New to Devanga matrimony?{" "}
        <Link className="ndm-link" to="/#create-biodata">
          Create profile
        </Link>
      </p>
    </form>
  );
}
