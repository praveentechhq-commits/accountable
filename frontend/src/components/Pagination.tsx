import { ChevronLeft, ChevronRight } from "lucide-react";

/** Previous and Next, "1–25 of 312" and the page number (6.2). */
export function Pagination({
  page,
  pageSize,
  total,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
}) {
  if (total === 0) return null;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const first = Math.min((page - 1) * pageSize + 1, total);
  const last = Math.min(page * pageSize, total);
  return (
    <nav className="pagination" aria-label="Pages">
      <p className="pagination-range">
        <span className="num">
          {first}–{last}
        </span>{" "}
        of <span className="num">{total.toLocaleString("en-US")}</span>
      </p>
      <div className="pagination-controls">
        <span className="pagination-page">
          Page {page} of {pages}
        </span>
        <button
          type="button"
          className="btn btn-secondary btn-small"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          <ChevronLeft className="icon" aria-hidden />
          Previous
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-small"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
        >
          Next
          <ChevronRight className="icon" aria-hidden />
        </button>
      </div>
    </nav>
  );
}
