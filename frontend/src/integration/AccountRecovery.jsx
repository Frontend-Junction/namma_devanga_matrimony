import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { api, clearSession } from "../services/api";
import { ErrorNotice, Field, Password } from "./shared";
export default function AccountRecovery({ reset = false }) {
  const [token] = useState(() => {
    if (!reset) return "";
    const p = new URLSearchParams(location.hash.slice(1));
    return p.get("token") || "";
  });
  useEffect(() => {
    if (reset && location.hash)
      history.replaceState(null, "", location.pathname + location.search);
  }, [reset]);
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [confirmPassword, setConfirm] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [done, setDone] = useState(false);
  // The reset token is never stored outside this component or sent in a URL.
  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (reset) {
        if (!token) throw new Error("Invalid reset link. Request a new one.");
        if (password !== confirmPassword)
          throw new Error("Passwords must match.");
        await api("/auth/reset-password", {
          method: "POST",
          public: true,
          body: { token, password, confirmPassword },
        });
        clearSession();
        history.replaceState(null, "", location.pathname);
      } else
        await api("/auth/forgot-password", {
          method: "POST",
          public: true,
          body: { email },
        });
      setDone(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="ndm-auth-bg">
      <section className="ndm-panel ndm-auth-card">
        <h1>{reset ? "Reset password" : "Forgot password?"}</h1>
        <ErrorNotice error={error} />
        {done ? (
          <>
            <p>
              {reset
                ? "Password updated. Please sign in again."
                : "If an eligible account exists, reset instructions will be sent. Check the backend terminal/preview in development."}
            </p>
            <Link className="ndm-btn" to="/login">
              Back to login
            </Link>
          </>
        ) : (
          <form className="ndm-form" onSubmit={submit}>
            {reset ? (
              <>
                <Field label="New password" required>
                  <Password
                    value={password}
                    onChange={setPassword}
                    required
                    minLength={8}
                    autoComplete="new-password"
                  />
                </Field>
                <Field label="Confirm password" required>
                  <Password
                    value={confirmPassword}
                    onChange={setConfirm}
                    required
                    minLength={8}
                    autoComplete="new-password"
                  />
                </Field>
              </>
            ) : (
              <Field label="Registered email" required>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>
            )}
            <button className="ndm-btn" disabled={busy}>
              {busy
                ? "Please wait…"
                : reset
                  ? "Reset password"
                  : "Send reset instructions"}
            </button>
            <Link className="ndm-link" to="/login">
              Back to login
            </Link>
          </form>
        )}
      </section>
    </div>
  );
}
