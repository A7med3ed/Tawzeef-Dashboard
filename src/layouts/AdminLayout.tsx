import { Activity, BadgeCheck, BarChart3, BookOpen, Building2, ChevronDown, ClipboardList, Database, FileUser, Headphones, Layers, LayoutDashboard, Megaphone, Menu, ReceiptText, RectangleHorizontal, ShieldCheck, ShieldEllipsis, Users, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { adminPaths } from "@/shared/utils/navigation/adminPaths";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { SignOutButton } from "@/modules/auth/components/session/SignOutButton";
import { LandaskabLogo } from "@/shared/components/branding/LandaskabLogo";
import { LanguageSwitcher } from "@/shared/components/navigation/LanguageSwitcher";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

const navigation: Array<{ label: string; path: string; permission?: string; permissions?: string[]; icon: typeof LayoutDashboard }> = [
  { get label() { return tr("ui:adminLayout.dashboard"); }, path: adminPaths.dashboard, permission: "reports.view", icon: LayoutDashboard },
  { get label() { return tr("ui:adminLayout.reports"); }, path: adminPaths.reports, permission: "reports.view", icon: BarChart3 },
  { get label() { return tr("ui:adminLayout.ads"); }, path: adminPaths.ads, permission: "ads.manage", icon: RectangleHorizontal },
  { get label() { return tr("ui:adminLayout.announcements"); }, path: adminPaths.announcements, permission: "notifications.broadcast", icon: Megaphone },
  { get label() { return tr("ui:adminLayout.users"); }, path: adminPaths.users, permission: "users.view", icon: Users },
  { get label() { return tr("ui:adminLayout.organizations"); }, path: adminPaths.organizations, permission: "organizations.view", icon: Building2 },
  { get label() { return tr("ui:adminLayout.jobs"); }, path: adminPaths.jobs, permission: "jobs.view", icon: ShieldCheck },
  { get label() { return tr("ui:adminLayout.applications"); }, path: adminPaths.applications, permission: "applications.view", icon: FileUser },
  { get label() { return tr("ui:adminLayout.hires"); }, path: adminPaths.hires, permission: "applications.view", icon: BadgeCheck },
  { get label() { return tr("ui:adminLayout.courses"); }, path: adminPaths.courses, permission: "courses.view", icon: BookOpen },
  { get label() { return tr("ui:adminLayout.referenceData"); }, path: adminPaths.referenceData, permissions: ["industries.manage", "job_titles.manage", "skills.manage", "countries.manage", "currencies.manage", "salary_options.manage"], icon: Database },
  { get label() { return tr("ui:adminLayout.billing"); }, path: adminPaths.billing, permission: "billing.view", icon: ReceiptText },
  { get label() { return tr("ui:adminLayout.plans"); }, path: adminPaths.billingPlans, permission: "billing.view", icon: Layers },
  { get label() { return tr("ui:adminLayout.privacy"); }, path: adminPaths.privacy, permission: "privacy.view", icon: ShieldEllipsis },
  { get label() { return tr("ui:adminLayout.support"); }, path: adminPaths.support, permission: "support.view", icon: Headphones },
  { get label() { return tr("ui:adminLayout.auditLogs"); }, path: adminPaths.auditLogs, permission: "audit_logs.view", icon: ClipboardList },
  { get label() { return tr("ui:adminLayout.operations"); }, path: adminPaths.operations, permission: "settings.manage", icon: Activity },
];

export function AdminLayout() {
  useT();
  const { user, can } = useAdminSession();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileMenu = useRef<HTMLDivElement>(null);
  const profileTrigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!profileOpen) return;
    const dismissOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !profileMenu.current?.contains(event.target)) setProfileOpen(false);
    };
    const dismissOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setProfileOpen(false);
      profileTrigger.current?.focus();
    };
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("keydown", dismissOnEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("keydown", dismissOnEscape);
    };
  }, [profileOpen]);
  return (
    <div className="admin-shell">
      <button
        aria-label={tr("ui:adminLayout.closeNavigation")}
        className={`sidebar-scrim ${open ? "sidebar-scrim--open" : ""}`}
        onClick={() => setOpen(false)}
        type="button"
      />
      <aside className={`sidebar ${open ? "sidebar--open" : ""}`}>
        <div className="sidebar__header">
          <LandaskabLogo light />
          <button aria-label={tr("ui:adminLayout.closeNavigation")} className="icon-button sidebar__close" onClick={() => setOpen(false)} type="button"><X /></button>
        </div>
        <nav className="sidebar__nav" aria-label={tr("ui:adminLayout.adminNavigation")}>
          <p>{tr("ui:adminLayout.workspace")}</p>
          {navigation.filter((item) => item.permission ? can(item.permission) : item.permissions?.some(can)).map((item) => {
            const Icon = item.icon;
            return (
              <NavLink className={({ isActive }) => `nav-item ${isActive && !(item.path === adminPaths.billing && pathname.startsWith(adminPaths.billingPlans)) ? "nav-item--active" : ""}`} key={item.path} onClick={() => setOpen(false)} to={item.path}>
                <Icon size={16} aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
        <div className="sidebar__footer">
          <span className="environment-dot" />
          <span>{tr("ui:adminLayout.secureOperationsWorkspace")}</span>
        </div>
      </aside>
      <div className="admin-shell__main">
        <header className="topbar">
          <button aria-label={tr("ui:adminLayout.openNavigation")} className="icon-button mobile-menu" onClick={() => setOpen(true)} type="button"><Menu /></button>
          <div className="topbar__identity">
            <Link aria-label={tr("ui:adminLayout.landaskabAdminDashboard")} className="topbar__logo" to={adminPaths.dashboard}><LandaskabLogo compact /></Link>
            <div className="topbar__context"><span>{tr("ui:adminLayout.administration")}</span><strong>{tr("ui:adminLayout.controlCenter")}</strong></div>
          </div>
          <div className="flex items-center gap-2 max-[800px]:ms-auto">
            <LanguageSwitcher compact />
          <div className="profile-menu" ref={profileMenu}>
            <button className="profile-trigger" ref={profileTrigger} aria-label={tr("ui:adminLayout.account", { value: user?.first_name ?? "", value2: user?.last_name ?? "" })} aria-expanded={profileOpen} aria-controls="admin-account-menu" onClick={() => setProfileOpen((value) => !value)} type="button">
              <span className="avatar">{user?.first_name[0]}{user?.last_name[0]}</span>
              <span className="profile-trigger__text"><strong>{user?.first_name} {user?.last_name}</strong><small>{tr("ui:adminLayout.administrator")}</small></span>
              <ChevronDown className="profile-trigger__chevron" size={16} aria-hidden="true" />
            </button>
            {profileOpen ? (
              <div className="profile-popover" id="admin-account-menu" role="region" aria-label={tr("ui:adminLayout.administratorAccount")}>
                <div className="profile-popover__header">
                  <span className="avatar profile-popover__avatar" aria-hidden="true">{user?.first_name[0]}{user?.last_name[0]}</span>
                  <div className="profile-popover__identity">
                    <strong>{user?.first_name} {user?.last_name}</strong>
                    <span className="profile-popover__role"><ShieldCheck size={12} aria-hidden="true" />{tr("ui:adminLayout.administrator")}</span>
                  </div>
                  <p className="profile-popover__email">{user?.email}</p>
                </div>
                <div className="profile-popover__actions">
                  <SignOutButton className="profile-popover__signout" />
                  <p className="profile-popover__caption">{tr("ui:adminLayout.signOutOfThisBrowserSession")}</p>
                </div>
              </div>
            ) : null}
          </div>
          </div>
        </header>
        <main className="workspace"><Outlet /></main>
      </div>
    </div>
  );
}
