// The Midnight navigation bar from mockup B, the skip link and the server-down message (6.1).
import { Briefcase, Building2, Check, Columns3, LayoutDashboard, TriangleAlert, Users } from "lucide-react";
import { NavLink, Outlet } from "react-router";
import { useServerDown } from "../api/client";
import { ToastProvider } from "./Toasts";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/organizations", label: "Organizations", icon: Building2 },
  { to: "/contacts", label: "Contacts", icon: Users },
  { to: "/deals", label: "Deals", icon: Briefcase },
  { to: "/pipeline", label: "Pipeline", icon: Columns3 },
];

export function AppShell() {
  const serverDown = useServerDown();
  return (
    <ToastProvider>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <div className="app">
        <nav className="nav" aria-label="Main">
          <div className="brand">
            <span className="brand-mark" aria-hidden>
              <Check className="icon" />
            </span>
            Accountable
          </div>
          <ul className="nav-list">
            {NAV.map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <NavLink to={to} end={to === "/"} className="nav-link">
                  <Icon className="icon" aria-hidden />
                  <span>{label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <main id="main" className="main" tabIndex={-1}>
          {serverDown && (
            <div className="server-down" role="alert">
              <TriangleAlert className="icon" aria-hidden />
              Accountable can't reach its server. Check that it's running, then refresh.
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </ToastProvider>
  );
}
