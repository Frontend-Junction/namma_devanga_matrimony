import { HeartHandshake } from "lucide-react";

import LoginForm from "../../features/auth/components/LoginForm.jsx";

export default function Login() {
  return (
    <section
      aria-labelledby="member-login-heading"
      className="
        relative isolate flex
        min-h-[calc(100dvh-5rem)]
        items-center justify-center
        overflow-hidden
        bg-linear-to-br
        from-primary-dark
        via-primary
        to-primary-dark
        px-4 py-10
        sm:px-6 sm:py-14
      "
    >
      {/* ======================================
          Decorative background effects
          ====================================== */}

      <div
        aria-hidden="true"
        className="
          pointer-events-none absolute
          -left-32 -top-32
          size-[420px] rounded-full
          bg-accent/15 blur-3xl
        "
      />

      <div
        aria-hidden="true"
        className="
          pointer-events-none absolute
          -bottom-40 -right-24
          size-[450px] rounded-full
          bg-primary-light/10 blur-3xl
        "
      />

      <div
        aria-hidden="true"
        className="
          pointer-events-none absolute
          -left-44 top-1/2
          hidden size-[420px]
          -translate-y-1/2
          rounded-full border
          border-accent/15
          lg:block
        "
      />

      <div
        aria-hidden="true"
        className="
          pointer-events-none absolute
          -right-40 -top-36
          hidden size-[420px]
          rounded-full border
          border-white/10
          lg:block
        "
      />

      {/* ======================================
          Login card
          ====================================== */}

      <div
        className="
          relative z-10
          w-full max-w-[460px]
          overflow-hidden
          rounded-2xl bg-white
          shadow-2xl shadow-black/25
          sm:rounded-3xl
        "
      >
        {/* Gold accent line */}

        <div
          aria-hidden="true"
          className="
            h-1.5
            bg-linear-to-r
            from-primary via-accent
            to-primary
          "
        />

        <div className="px-6 py-8 sm:px-10 sm:py-10">
          {/* ==================================
              Welcome heading
              ================================== */}

          <div className="mb-8 text-center">
            <div
              className="
                mx-auto mb-5 flex size-16
                items-center justify-center
                rounded-2xl
                border border-accent/30
                bg-primary-light
                text-primary
              "
            >
              <HeartHandshake size={34} aria-hidden="true" />
            </div>

            <h1
              id="member-login-heading"
              className="
                text-3xl font-extrabold
                tracking-tight text-primary
                sm:text-4xl
              "
            >
              Welcome back
            </h1>

            <div
              aria-hidden="true"
              className="
                mx-auto mt-4 h-1
                w-12 rounded-full
                bg-accent
              "
            />

            <p
              className="
                mx-auto mt-4 max-w-sm
                text-sm leading-6
                text-text-muted
              "
            >
              Sign in to manage your biodata, check your approval status and
              discover meaningful matches.
            </p>
          </div>

          {/* Login form */}

          <LoginForm />
        </div>
      </div>
    </section>
  );
}
