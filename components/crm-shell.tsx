
"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Bell, Menu, Search } from "lucide-react";
import Sidebar from "@/app/components/sidebar";

type CrmShellProps = {
  children: ReactNode;
};

const pageNames: Record<string, string> = {
  "/": "Overview",
  "/clients": "Clients",
  "/contacts": "Leads & pipeline",
  "/communications": "Communication Log",
  "/settings": "Business settings",
  "/projects": "Projects",
  "/services": "Services",
  "/social-media": "Social media",
  "/invoices": "Quotes & invoices",
  "/expenses": "Payments & expenses",
  "/calendar": "Calendar & tasks",
  "/revenue-forecast": "Revenue Forecast",
  "/reports": "Business Performance Reports",
  "/data-export": "Data Backup & Export",
};

export default function CrmShell({ children }: CrmShellProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();

  const pageTitle = pageNames[pathname] ?? "Business workspace";

  return (
    <div className="app-shell">
      {menuOpen && (
        <button
          type="button"
          className="mobile-scrim"
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <Sidebar
        mobileOpen={menuOpen}
        onNavigate={() => setMenuOpen(false)}
      />

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu"
              onClick={() => setMenuOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={21} />
            </button>

            <div className="breadcrumb">
              Workspace <span>/</span> <strong>{pageTitle}</strong>
            </div>
          </div>

          <div className="topbar-actions">
            <div className="search-button">
              <Search size={17} />
              <span>Brits Web Solutions</span>
            </div>

            <button
              type="button"
              className="icon-button notification"
              aria-label="Notifications"
              title="Notifications"
            >
              <Bell size={19} />
            </button>

            <div className="top-avatar">BW</div>
          </div>
        </header>

        {children}
      </div>
    </div>
  );
}
