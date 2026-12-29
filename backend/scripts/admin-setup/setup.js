"use strict";
const $ = id => document.getElementById(id);
const key = location.hash.slice(1);
history.replaceState(null, "", location.pathname);
const form = $("setup-form");
const submit = $("submit");
const createTab = $("create-tab");
const resetTab = $("reset-tab");
let action = "create", busy = false, completed = false;
const usable = /^[A-Za-z0-9_-]{43}$/.test(key);
function showError(message) {
  $("setup-error").textContent = message;
  $("setup-error").hidden = !message;
}
function setAction(next) {
  if (busy || completed || !usable) return;
  action = next;
  const reset = next === "reset";
  createTab.setAttribute("aria-pressed", String(!reset));
  resetTab.setAttribute("aria-pressed", String(reset));
  $("heading").textContent = reset ? "Reset administrator password" : "Create administrator";
  $("description").textContent = reset
    ? "Set a new password for an existing administrator. Account status remains unchanged."
    : "Create an admin account with access to the matrimony administration portal.";
  $("password-label").textContent = reset ? "New password *" : "Password *";
  $("reset-confirm").hidden = !reset;
  $("confirm-reset").required = reset;
  $("confirm-reset").checked = false;
  $("password").value = $("confirm-password").value = "";
  submit.textContent = reset ? "Reset password" : "Create administrator";
  showError("");
}
function lock(value) {
  busy = value;
  for (const el of form.elements) el.disabled = value;
  createTab.disabled = resetTab.disabled = value;
}
createTab.addEventListener("click", () => setAction("create"));
resetTab.addEventListener("click", () => setAction("reset"));
$("show-password").addEventListener("click", () => {
  const visible = $("password").type === "password";
  $("password").type = $("confirm-password").type = visible ? "text" : "password";
  $("show-password").textContent = visible ? "Hide" : "Show";
  $("show-password").setAttribute("aria-pressed", String(visible));
});
form.addEventListener("submit", async e => {
  e.preventDefault();
  if (!usable || busy || completed) return;
  showError("");
  if ($("password").value !== $("confirm-password").value) {
    showError("Passwords do not match.");
    $("confirm-password").focus();
    return;
  }
  const payload = {
    action, email: $("email").value,
    password: $("password").value, confirmPassword: $("confirm-password").value,
    confirmReset: $("confirm-reset").checked,
  };
  lock(true);
  submit.textContent = "Please wait…";
  try {
    const response = await fetch("/api/setup", {
      method: "POST", credentials: "omit", cache: "no-store",
      headers: {"Content-Type": "application/json", "X-Admin-Setup-Key": key},
      body: JSON.stringify(payload),
    });
    const result = await response.json();
    if (!response.ok) { showError(result.message || "Setup failed. Please retry."); return; }
    completed = true;
    form.reset();
    form.hidden = true;
    $("success").hidden = false;
    $("success-title").textContent = action === "create" ? "Administrator created successfully." : "Password reset successfully.";
    $("success-details").textContent = result.email + " · " + result.role + " · " + result.accountStatus;
    $("success-instructions").textContent = result.accountStatus === "ACTIVE"
      ? "Use this email and your chosen password on the admin login page when available."
      : "This account is not active. Resetting its password does not restore access.";
  } catch {
    showError("The setup connection was lost. Check the terminal and confirm the account status before retrying.");
  } finally {
    payload.password = payload.confirmPassword = "";
    if (!completed) {
      lock(false);
      submit.textContent = action === "create" ? "Create administrator" : "Reset password";
    }
  }
});
if (usable) submit.disabled = false;
else {
  lock(true);
  showError("Open the complete private setup URL from your terminal. If you refreshed this page, restart the tool.");
}
