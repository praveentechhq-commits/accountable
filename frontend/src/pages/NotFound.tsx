import { Link } from "react-router";
import { useTitle } from "../components/PageHead";

export function NotFoundPage({ what = "page" }: { what?: string }) {
  useTitle("Not found");
  return (
    <section className="panel not-found">
      <h1>This {what} doesn't exist</h1>
      <p>It may have been deleted, or the address may be wrong.</p>
      <Link className="btn btn-secondary" to="/">
        Go to the dashboard
      </Link>
    </section>
  );
}
