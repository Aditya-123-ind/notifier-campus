import { useCallback, useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Bell,
  LogOut,
  ShieldCheck,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  APP_NAME,
  ROLE_LABELS,
  UNIVERSITY_NAME,
} from "../../shared/constants.js";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useToast } from "../lib/toast";
import Avatar from "./Avatar";

export default function AppLayout() {
  const { user, signOut, refresh } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [live, setLive] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);

  const loadPending = useCallback(async () => {
    if (user.role !== "admin") return;
    try {
      const data = await api("/admin/requests");
      setPendingCount(data.requests.length);
    } catch {
      // The badge is non-critical; leave the previous value in place.
    }
  }, [user.role]);

  useEffect(() => {
    loadPending();
    const handler = () => loadPending();
    window.addEventListener("cp:refresh", handler);
    return () => window.removeEventListener("cp:refresh", handler);
  }, [loadPending]);

  useEffect(() => {
    const source = new EventSource("/api/events");

    const onReady = () => setLive(true);
    const onOpen = () => setLive(true);
    const onError = () => setLive(false);

    const onNotification = (event) => {
      try {
        const notification = JSON.parse(event.data);
        window.dispatchEvent(
          new CustomEvent("cp:notification", { detail: notification }),
        );
        if (notification.author?.id !== user.id) {
          toast(notification.title, {
            title: `New from ${notification.author?.name || "campus staff"}`,
            type: "info",
          });
        }
      } catch {
        // Ignore a malformed event and keep the stream open.
      }
    };

    const onDeleted = (event) => {
      try {
        const data = JSON.parse(event.data);
        window.dispatchEvent(
          new CustomEvent("cp:notification-deleted", { detail: data }),
        );
      } catch {
        // Ignore malformed delete events.
      }
    };

    const onRefresh = async () => {
      window.dispatchEvent(new Event("cp:refresh"));
      const current = await refresh();
      if (!current) {
        toast("Your access to NOTIFIER is no longer active.", {
          title: "Session ended",
          type: "error",
        });
        navigate("/login", { replace: true });
      }
    };

    source.addEventListener("ready", onReady);
    source.addEventListener("notification", onNotification);
    source.addEventListener("notification-deleted", onDeleted);
    source.addEventListener("refresh", onRefresh);
    source.onopen = onOpen;
    source.onerror = onError;

    return () => {
      source.removeEventListener("ready", onReady);
      source.removeEventListener("notification", onNotification);
      source.removeEventListener("notification-deleted", onDeleted);
      source.removeEventListener("refresh", onRefresh);
      source.close();
    };
  }, [navigate, refresh, toast, user.id]);

  async function handleLogout() {
    setLoggingOut(true);
    await signOut();
    navigate("/login", { replace: true });
  }

  const navItems = [
    { to: "notifications", label: "Notifications", icon: Bell },
    ...(user.role === "admin"
      ? [
          {
            to: "requests",
            label: "Access requests",
            icon: UserPlus,
            badge: pendingCount,
          },
          { to: "members", label: "Members", icon: Users },
        ]
      : []),
  ];

  const roleDescription =
    user.role === "admin"
      ? "Full workspace access"
      : user.role === "faculty"
        ? "Publish campus notices"
        : "Read-only campus feed";

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <span className="logo-mark">
            <Bell size={19} strokeWidth={2.1} />
          </span>
          <div>
            <strong>{APP_NAME}</strong>
            <span>{UNIVERSITY_NAME}</span>
          </div>
        </div>

        <div className="sidebar-role">
          <ShieldCheck size={15} />
          <div>
            <strong>{ROLE_LABELS[user.role]}</strong>
            <span>{roleDescription}</span>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          <p className="sidebar-nav__label">Workspace</p>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `sidebar-link ${isActive ? "is-active" : ""}`
                }
              >
                <Icon size={18} strokeWidth={1.9} />
                <span>{item.label}</span>
                {item.badge > 0 ? (
                  <span className="sidebar-link__badge">{item.badge}</span>
                ) : null}
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-spacer" />

        <div className={`live-chip ${live ? "is-live" : "is-offline"}`}>
          {live ? <Wifi size={14} /> : <WifiOff size={14} />}
          <span>{live ? "Live sync active" : "Reconnecting…"}</span>
          <span className="live-chip__dot" />
        </div>

        <div className="profile-card">
          <Avatar name={user.name} size="sm" />
          <div className="profile-card__meta">
            <strong>{user.name}</strong>
            <span>{ROLE_LABELS[user.role]}</span>
          </div>
          <button
            type="button"
            className="profile-card__logout"
            onClick={handleLogout}
            disabled={loggingOut}
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut size={16} />
          </button>
        </div>
      </aside>

      <header className="mobile-topbar">
        <div className="mobile-brand">
          <span className="logo-mark logo-mark--sm">
            <Bell size={17} strokeWidth={2.1} />
          </span>
          <div>
            <strong>{APP_NAME}</strong>
            <span>{ROLE_LABELS[user.role]}</span>
          </div>
        </div>
        <div className="mobile-topbar__actions">
          <span
            className={`mobile-live ${live ? "is-live" : "is-offline"}`}
            title={live ? "Live sync active" : "Reconnecting"}
          >
            <span className="live-dot" />
          </span>
          <button
            type="button"
            className="icon-button icon-button--soft"
            onClick={handleLogout}
            disabled={loggingOut}
            aria-label="Sign out"
          >
            <LogOut size={17} />
          </button>
        </div>
      </header>

      <main className="app-main">
        <div className="app-content">
          <Outlet />
        </div>
      </main>

      <nav className="mobile-nav" aria-label="Main navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `mobile-nav__link ${isActive ? "is-active" : ""}`
              }
            >
              <Icon size={20} strokeWidth={1.9} />
              <span>{item.label}</span>
              {item.badge > 0 ? (
                <span className="mobile-nav__badge">{item.badge}</span>
              ) : null}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
