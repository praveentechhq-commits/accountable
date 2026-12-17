import { useEffect } from "react";
import type { ReactNode } from "react";

/** Sets the browser tab's title. */
export function useTitle(title: string): void {
  useEffect(() => {
    document.title = title ? `${title} · Accountable` : "Accountable";
  }, [title]);
}

/** The page's one heading, with its actions on the right. */
export function PageHead({
  title,
  actions,
  children,
  before,
}: {
  title: string;
  actions?: ReactNode;
  children?: ReactNode;
  before?: ReactNode;
}) {
  useTitle(title);
  return (
    <div className="page-head">
      <div>
        {before}
        <div className="page-head-main">
          <h1>{title}</h1>
          {children}
        </div>
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}
