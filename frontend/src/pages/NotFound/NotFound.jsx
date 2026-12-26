import { Link } from "react-router-dom";
import { ROUTES } from "../../constants/navigation";

const NotFound = () => {
  return (
    <section className="flex min-h-[60vh] flex-col items-center justify-center px-6 text-center">

      <h1 className="text-7xl font-bold text-primary">
        404
      </h1>

      <h2 className="mt-4 text-2xl font-semibold">
        Page Not Found
      </h2>

      <p className="mt-2 text-text-muted">
        The page you are looking for does not exist.
      </p>

      <Link
        to={ROUTES.HOME}
        className="mt-6 rounded-lg bg-primary px-6 py-3 text-white hover:bg-primary-dark"
      >
        Back to Home
      </Link>

    </section>
  );
};

export default NotFound;