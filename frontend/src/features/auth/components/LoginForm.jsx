import { useState } from "react";

import { Link, Navigate } from "react-router-dom";

import {
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  LogIn,
  ArrowRight,
  CircleAlert,
} from "lucide-react";

import { useAppDispatch, useAppSelector } from "../../../hooks/useRedux";

import { ROUTES, SECTIONS } from "../../../constants/navigation";

import { loginSuccess, selectIsAuthenticated } from "../authSlice";

import { signInDemo } from "../demoAuth";
import { validateLogin } from "../authValidation";

const initialValues = {
  email: "",
  password: "",
};

const inputClass = `
  w-full rounded-xl border bg-cream/40
  py-3.5 pl-11 pr-4
  text-sm text-text-main
  placeholder:text-text-muted/80
  outline-none transition-colors
  focus:border-accent
  focus:bg-white
  focus:ring-2 focus:ring-primary/20
`;

const LoginForm = () => {
  const dispatch = useAppDispatch();

  const isAuthenticated = useAppSelector(selectIsAuthenticated);

  const [values, setValues] = useState(initialValues);

  const [errors, setErrors] = useState({});

  const [loginError, setLoginError] = useState("");

  const [showPassword, setShowPassword] = useState(false);

  // Redirect already logged-in members
  if (isAuthenticated) {
    return <Navigate to={ROUTES.DASHBOARD} replace />;
  }

  // Handle field changes
  const handleChange = (event) => {
    const { name, value } = event.target;

    setValues((previous) => ({
      ...previous,
      [name]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [name]: "",
    }));

    setLoginError("");
  };

  // Handle login
  const handleSubmit = (event) => {
    event.preventDefault();

    setLoginError("");

    const validationErrors = validateLogin(values);

    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      const firstInvalidField = Object.keys(validationErrors)[0];

      event.currentTarget.elements.namedItem(firstInvalidField)?.focus();

      return;
    }

    if (!import.meta.env.DEV) {
      setLoginError("Sign-in is currently unavailable.");
      return;
    }

    const member = signInDemo(values.email, values.password);

    if (!member) {
      setLoginError("Invalid email address or password. Please try again.");

      return;
    }

    dispatch(loginSuccess(member));
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-5">
      {/* Login Error */}

      {loginError && (
        <div
          role="alert"
          className="
            flex items-start gap-2 rounded-xl
            border border-red-200 bg-red-50
            p-3 text-sm text-red-700
          "
        >
          <CircleAlert size={18} className="mt-0.5 shrink-0" />

          <span>{loginError}</span>
        </div>
      )}

      {/* Email Address */}

      <div className="space-y-2">
        <label
          htmlFor="login-email"
          className="block text-sm font-semibold text-primary"
        >
          Email address
          <span className="ml-1">*</span>
        </label>

        <div className="relative">
          <Mail
            size={19}
            className="
              pointer-events-none absolute left-4
              top-1/2 -translate-y-1/2
              text-text-muted
            "
          />

          <input
            id="login-email"
            type="email"
            name="email"
            value={values.email}
            onChange={handleChange}
            autoComplete="username"
            placeholder="Enter your registered email"
            required
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "login-email-error" : undefined}
            className={`
              ${inputClass}
              ${errors.email ? "border-red-500" : "border-border-light"}
            `}
          />
        </div>

        {errors.email && (
          <p
            id="login-email-error"
            className="text-xs font-medium text-red-600"
          >
            {errors.email}
          </p>
        )}
      </div>

      {/* Password */}

      <div className="space-y-2">
        <label
          htmlFor="login-password"
          className="block text-sm font-semibold text-primary"
        >
          Password
          <span className="ml-1">*</span>
        </label>

        <div className="relative">
          <LockKeyhole
            size={19}
            className="
              pointer-events-none absolute left-4
              top-1/2 -translate-y-1/2
              text-text-muted
            "
          />

          <input
            id="login-password"
            type={showPassword ? "text" : "password"}
            name="password"
            value={values.password}
            onChange={handleChange}
            autoComplete="current-password"
            placeholder="Enter your password"
            required
            aria-invalid={Boolean(errors.password)}
            aria-describedby={
              errors.password ? "login-password-error" : undefined
            }
            className={`
              ${inputClass}
              pr-12
              ${errors.password ? "border-red-500" : "border-border-light"}
            `}
          />

          {/* Password Visibility */}

          <button
            type="button"
            onClick={() => setShowPassword((previous) => !previous)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="
              absolute right-4 top-1/2
              -translate-y-1/2
              text-text-muted
              hover:text-primary
            "
          >
            {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
          </button>
        </div>

        {errors.password && (
          <p
            id="login-password-error"
            className="text-xs font-medium text-red-600"
          >
            {errors.password}
          </p>
        )}
      </div>

      {/* Forgot Password */}

      <div className="flex justify-end">
        <Link
          to={{
            pathname: ROUTES.HOME,
            hash: `#${SECTIONS.CONTACT}`,
          }}
          className="
            text-sm font-semibold text-primary
            hover:underline
          "
        >
          Forgot password?
        </Link>
      </div>

      {/* Sign In Button */}

      <button
        type="submit"
        className="
          flex w-full items-center justify-center
          gap-2 rounded-xl bg-primary
          px-5 py-3.5
          font-semibold text-white
          shadow-sm transition-all
          hover:bg-primary-dark
          hover:shadow-md
          active:scale-[0.99]
        "
      >
        <LogIn size={19} />
        Sign In
      </button>

      {/* Create Profile */}

      <div className="border-t border-border-light pt-5">
        <p className="text-center text-sm text-text-muted">
          New to Namma Devanga Matrimony?
        </p>

        <Link
          to={{
            pathname: ROUTES.HOME,
            hash: `#${SECTIONS.BIODATA}`,
          }}
          className="
            mt-2 flex items-center justify-center
            gap-1.5 text-sm font-semibold text-primary
            hover:underline
          "
        >
          Create your profile
          <ArrowRight size={16} />
        </Link>
      </div>
    </form>
  );
};

export default LoginForm;
