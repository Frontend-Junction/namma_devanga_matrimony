import { HeartHandshake, LogOut, UserRound, ShieldCheck } from "lucide-react";

import { useAppDispatch, useAppSelector } from "../../hooks/useRedux";

import { logout, selectCurrentMember } from "../../features/auth/authSlice";

import { clearDemoSession } from "../../features/auth/demoAuth";

const Dashboard = () => {
  const dispatch = useAppDispatch();

  const member = useAppSelector(selectCurrentMember);

  const handleLogout = () => {
    clearDemoSession();

    dispatch(logout());
  };

  return (
    <div className="min-h-screen bg-cream">
      {/* Temporary Member Navbar */}

      <header
        className="
          sticky top-0 z-50
          border-b border-border-light
          bg-white shadow-sm
        "
      >
        <div
          className="
            mx-auto flex min-h-20 max-w-[1800px]
            items-center justify-between
            gap-4 px-4 sm:px-6 lg:px-12
          "
        >
          {/* Brand */}

          <div className="flex min-w-0 items-center gap-3">
            <div
              className="
                flex size-12 shrink-0
                items-center justify-center
                rounded-xl bg-primary text-white
              "
            >
              <HeartHandshake size={28} />
            </div>

            <div>
              <h1
                className="
                  text-base font-bold text-primary
                  sm:text-xl
                "
              >
                Namma Devanga Matrimony
              </h1>

              <p className="text-xs text-text-muted">Member Portal</p>
            </div>
          </div>

          {/* Logout */}

          <button
            type="button"
            onClick={handleLogout}
            className="
              inline-flex shrink-0 items-center
              justify-center gap-2 rounded-full
              border border-primary
              px-4 py-2.5
              text-sm font-semibold text-primary
              transition-colors
              hover:bg-primary hover:text-white
            "
          >
            <LogOut size={18} />
            Logout
          </button>
        </div>
      </header>

      {/* Dashboard Content */}

      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        {/* Welcome Card */}

        <section
          className="
            rounded-3xl bg-linear-to-r
            from-primary-dark to-primary
            p-6 text-white shadow-lg
            sm:p-10
          "
        >
          <div
            className="
              mb-5 flex size-16
              items-center justify-center
              rounded-full bg-white/15
            "
          >
            <UserRound size={32} />
          </div>

          <h2 className="text-2xl font-bold sm:text-3xl">
            Welcome, {member?.fullName}!
          </h2>

          <p className="mt-2 text-sm leading-relaxed text-white/80">
            Welcome to your personal matrimony dashboard.
          </p>

          <div
            className="
              mt-5 inline-flex items-center gap-2
              rounded-full bg-white/15
              px-4 py-2 text-sm
            "
          >
            <ShieldCheck size={18} />
            Profile status: {member?.approvalStatus}
          </div>
        </section>
      </main>
    </div>
  );
};

export default Dashboard;
