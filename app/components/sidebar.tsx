
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Target,
  MessageSquare,
  FolderKanban,
  BriefcaseBusiness,
  FileText,
  Wallet,
  CalendarDays,
  ClipboardList,
  Settings,
  CircleHelp,
  X,
  TrendingUp,
  BarChart3,
  Archive,
} from "lucide-react";

type SidebarProps = {
  mobileOpen?: boolean;
  onNavigate?: () => void;
};

const navigation = [
  { label: "Overview", href: "/", icon: LayoutDashboard },
  { label: "Clients", href: "/clients", icon: Users },
  { label: "Leads & pipeline", href: "/contacts", icon: Target },
  { label: "Communication Log", href: "/communications", icon: MessageSquare },
  { label: "Projects", href: "/projects", icon: FolderKanban },
  { label: "Services", href: "/services", icon: BriefcaseBusiness },
  { label: "Client Services & Billing", href: "/invoices", icon: FileText },
  { label: "Revenue Forecast", href: "/revenue-forecast", icon: TrendingUp },
  { label: "Business Performance Reports", href: "/reports", icon: BarChart3 },
  { label: "Payments & expenses", href: "/expenses", icon: Wallet },
  { label: "Tasks", href: "/tasks", icon: ClipboardList },
  { label: "Calendar", href: "/calendar", icon: CalendarDays },
  { label: "Data Backup & Export", href: "/data-export", icon: Archive },
];

export default function Sidebar({
  mobileOpen = false,
  onNavigate,
}: SidebarProps) {
  const pathname = usePathname();

  const isActive = (href: string) =>
    href === "/"
      ? pathname === "/"
      : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
      <div className="brand">
        <div className="brand-mark">B</div>

        <div>
          <div className="brand-name">BRITS WEB SOLUTIONS</div>
          <div className="brand-sub">BUSINESS CRM</div>
        </div>

        <button
          type="button"
          className="close-menu"
          onClick={onNavigate}
          aria-label="Close navigation"
        >
          <X size={18} />
        </button>
      </div>

      <div className="workspace-label">WORKSPACE</div>

      <div className="workspace-switch">
        <div className="workspace-avatar">BW</div>

        <div className="workspace-text">
          <strong>Brits Web Solutions</strong>
          <span>Owner workspace</span>
        </div>
      </div>

      <div className="nav-label">MENU</div>

      <nav className="nav-list" aria-label="Main navigation">
        {navigation.map(({ label, href, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            className={`nav-item ${isActive(href) ? "active" : ""}`}
          >
            <Icon size={18} />
            <span>{label}</span>
          </Link>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <Link
          href="/settings"
          onClick={onNavigate}
          className={`nav-item ${isActive("/settings") ? "active" : ""}`}
        >
          <Settings size={18} />
          <span>Settings</span>
        </Link>

        <a
          href="mailto:brits.web.solutions.sa@gmail.com"
          className="nav-item"
          onClick={onNavigate}
        >
          <CircleHelp size={18} />
          <span>Help &amp; support</span>
        </a>

        <div className="profile-card">
          <div className="profile-avatar">BW</div>
          <div className="profile-info">
            <strong>Business Owner</strong>
            <span>Administrator</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
