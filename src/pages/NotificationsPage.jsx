import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Bell,
  CalendarDays,
  CheckCheck,
  Inbox,
  Plus,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { CATEGORIES } from "../../shared/constants.js";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useToast } from "../lib/toast";
import { firstName, greeting, groupByDay } from "../lib/format";
import CategoryIcon from "../components/CategoryIcon";
import ComposeModal from "../components/ComposeModal";
import ConfirmDialog from "../components/ConfirmDialog";
import EmptyState from "../components/EmptyState";
import NotificationCard from "../components/NotificationCard";

function StatCard({ icon: Icon, label, value, hint, tone }) {
  return (
    <div className={`stat-card stat-card--${tone}`}>
      <span className="stat-card__icon">
        <Icon size={19} strokeWidth={1.9} />
      </span>
      <div>
        <span className="stat-card__label">{label}</span>
        <strong className="stat-card__value">{value}</strong>
        <span className="stat-card__hint">{hint}</span>
      </div>
    </div>
  );
}

export default function NotificationsPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [highlightId, setHighlightId] = useState(null);
  const highlightTimer = useRef(null);

  const canCompose = user.role === "faculty" || user.role === "admin";

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const data = await api("/notifications");
      setNotifications(data.notifications);
      setError("");
    } catch (requestError) {
      if (requestError.status !== 401) {
        setError(requestError.message);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const flash = useCallback((id) => {
    setHighlightId(id);
    if (highlightTimer.current) window.clearTimeout(highlightTimer.current);
    highlightTimer.current = window.setTimeout(
      () => setHighlightId(null),
      5000,
    );
  }, []);

  useEffect(() => {
    const onNew = (event) => {
      const notification = event.detail;
      setNotifications((current) =>
        current.some((item) => item.id === notification.id)
          ? current
          : [notification, ...current],
      );
      flash(notification.id);
    };

    const onDeleted = (event) => {
      setNotifications((current) =>
        current.filter((item) => item.id !== event.detail.id),
      );
    };

    const onRefresh = () => load({ silent: true });

    window.addEventListener("cp:notification", onNew);
    window.addEventListener("cp:notification-deleted", onDeleted);
    window.addEventListener("cp:refresh", onRefresh);
    return () => {
      window.removeEventListener("cp:notification", onNew);
      window.removeEventListener("cp:notification-deleted", onDeleted);
      window.removeEventListener("cp:refresh", onRefresh);
    };
  }, [flash, load]);

  useEffect(
    () => () => {
      if (highlightTimer.current) window.clearTimeout(highlightTimer.current);
    },
    [],
  );

  const unreadCount = notifications.filter((item) => !item.read).length;
  const urgentCount = notifications.filter(
    (item) => item.priority === "urgent",
  ).length;
  const weekCount = notifications.filter(
    (item) => Date.now() - new Date(item.createdAt).getTime() < 7 * 86_400_000,
  ).length;

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return notifications
      .filter((item) => {
      if (unreadOnly && item.read) return false;
      if (category !== "all" && item.category !== category) return false;
      if (!needle) return true;
      return (
        item.title.toLowerCase().includes(needle) ||
        item.body.toLowerCase().includes(needle) ||
        item.author.name.toLowerCase().includes(needle)
      );
      })
      .sort((a, b) => {
        const pinDiff = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
        if (pinDiff !== 0) return pinDiff;
        return new Date(b.createdAt) - new Date(a.createdAt);
      });
  }, [notifications, category, query, unreadOnly]);

  const groups = useMemo(() => groupByDay(filtered), [filtered]);
  const filtersActive = category !== "all" || unreadOnly || query.trim();

  function clearFilters() {
    setCategory("all");
    setQuery("");
    setUnreadOnly(false);
  }

  async function markRead(id) {
    const target = notifications.find((item) => item.id === id);
    if (!target || target.read) return;
    setNotifications((current) =>
      current.map((item) =>
        item.id === id
          ? { ...item, read: true, readCount: item.readCount + 1 }
          : item,
      ),
    );
    try {
      await api(`/notifications/${id}/read`, { method: "POST" });
    } catch (requestError) {
      toast(requestError.message, { type: "error" });
      load({ silent: true });
    }
  }

  async function markAllRead() {
    if (!unreadCount) return;
    setNotifications((current) =>
      current.map((item) =>
        item.read
          ? item
          : { ...item, read: true, readCount: item.readCount + 1 },
      ),
    );
    try {
      await api("/notifications/read-all", { method: "POST" });
      toast("All notifications marked as read.");
    } catch (requestError) {
      toast(requestError.message, { type: "error" });
      load({ silent: true });
    }
  }

  function handleSent(notification) {
    setNotifications((current) =>
      current.some((item) => item.id === notification.id)
        ? current
        : [notification, ...current],
    );
    flash(notification.id);
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await api(`/notifications/${pendingDelete.id}`, { method: "DELETE" });
      setNotifications((current) =>
        current.filter((item) => item.id !== pendingDelete.id),
      );
      toast("Notification deleted.", { type: "success" });
      setPendingDelete(null);
    } catch (requestError) {
      toast(requestError.message, { type: "error" });
    } finally {
      setDeleting(false);
    }
  }

  const emptyTitle = notifications.length
    ? "No notifications match those filters"
    : "No notifications yet";
  const emptyDescription = notifications.length
    ? "Try a different category or clear your search to see the full campus feed."
    : canCompose
      ? "When you send your first notice, it will appear here instantly for everyone in the selected audience."
      : "Your campus feed is clear. New notices from faculty and administration will appear here instantly.";

  return (
    <div className="page">
      <header className="page-header">
        <div className="page-header__copy">
          <span className="page-eyebrow">
            <Sparkles size={13} />
            {greeting()}, {firstName(user.name)}
          </span>
          <h1>Notifications</h1>
          <p>
            {canCompose
              ? "Publish official updates and keep track of everything reaching your campus community."
              : "Your live feed of official notices from faculty and administration."}
          </p>
        </div>
        <div className="page-header__actions">
          {unreadCount > 0 ? (
            <button
              type="button"
              className="button button--ghost"
              onClick={markAllRead}
            >
              <CheckCheck size={16} />
              Mark all read
            </button>
          ) : null}
          {canCompose ? (
            <button
              type="button"
              className="button button--primary"
              onClick={() => setComposerOpen(true)}
            >
              <Plus size={17} />
              New notification
            </button>
          ) : null}
        </div>
      </header>

      <section className="stats-grid" aria-label="Notification overview">
        <StatCard
          icon={Bell}
          label="Unread"
          value={unreadCount}
          hint={unreadCount ? "Waiting for you" : "You're all caught up"}
          tone="indigo"
        />
        <StatCard
          icon={Inbox}
          label="Total notices"
          value={notifications.length}
          hint="In your feed"
          tone="slate"
        />
        <StatCard
          icon={AlertTriangle}
          label="Urgent"
          value={urgentCount}
          hint="High-priority notices"
          tone="rose"
        />
        <StatCard
          icon={CalendarDays}
          label="This week"
          value={weekCount}
          hint="Published in last 7 days"
          tone="emerald"
        />
      </section>

      <section className="feed-panel">
        <div className="feed-toolbar">
          <div className="search-field">
            <Search size={17} />
            <input
              type="search"
              placeholder="Search notices, authors or keywords…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Search notifications"
            />
            {query ? (
              <button
                type="button"
                className="search-field__clear"
                onClick={() => setQuery("")}
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            ) : null}
          </div>
          <button
            type="button"
            className={`filter-toggle ${unreadOnly ? "is-on" : ""}`}
            onClick={() => setUnreadOnly((current) => !current)}
            aria-pressed={unreadOnly}
          >
            <span className="filter-toggle__switch" />
            Unread only
          </button>
        </div>

        <div
          className="category-filter"
          role="group"
          aria-label="Filter by category"
        >
          <button
            type="button"
            className={`category-chip ${
              category === "all" ? "is-active" : ""
            }`}
            onClick={() => setCategory("all")}
            aria-pressed={category === "all"}
          >
            All
            <span className="category-chip__count">{notifications.length}</span>
          </button>
          {CATEGORIES.map((item) => {
            const count = notifications.filter(
              (notification) => notification.category === item.id,
            ).length;
            return (
              <button
                key={item.id}
                type="button"
                className={`category-chip ${
                  category === item.id ? "is-active" : ""
                }`}
                onClick={() => setCategory(item.id)}
                aria-pressed={category === item.id}
                style={{ "--chip-color": item.color, "--chip-soft": item.soft }}
              >
                <CategoryIcon category={item.id} size={14} />
                {item.label}
                <span className="category-chip__count">{count}</span>
              </button>
            );
          })}
        </div>
      </section>

      {loading ? (
        <div className="feed-skeleton" aria-label="Loading notifications">
          {[0, 1, 2].map((item) => (
            <div className="skeleton-card" key={item}>
              <span className="skeleton skeleton--icon" />
              <div className="skeleton-lines">
                <span className="skeleton skeleton--short" />
                <span className="skeleton skeleton--title" />
                <span className="skeleton skeleton--line" />
                <span className="skeleton skeleton--line skeleton--medium" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="feed-error">
          <EmptyState
            icon={AlertTriangle}
            title="We couldn't load your feed"
            description={error}
            tone="danger"
            action={
              <button
                type="button"
                className="button button--primary"
                onClick={() => load()}
              >
                Try again
              </button>
            }
          />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={filtersActive ? Search : Bell}
          title={emptyTitle}
          description={emptyDescription}
          action={
            filtersActive ? (
              <button
                type="button"
                className="button button--ghost"
                onClick={clearFilters}
              >
                Clear filters
              </button>
            ) : canCompose ? (
              <button
                type="button"
                className="button button--primary"
                onClick={() => setComposerOpen(true)}
              >
                <Plus size={16} />
                Send a notice
              </button>
            ) : null
          }
        />
      ) : (
        <div className="feed">
          {groups.map((group) => (
            <section className="feed-group" key={group.key}>
              <div className="feed-group__header">
                <span>{group.label}</span>
                <span className="feed-group__line" />
                <span className="feed-group__count">
                  {group.items.length}{" "}
                  {group.items.length === 1 ? "notice" : "notices"}
                </span>
              </div>
              <div className="feed-list">
                {group.items.map((notification) => (
                  <NotificationCard
                    key={notification.id}
                    notification={notification}
                    highlight={highlightId === notification.id}
                    onRead={markRead}
                    onDelete={setPendingDelete}
                    onUpdate={(id, patch) =>
                      setNotifications((current) =>
                        current.map((item) =>
                          item.id === id ? { ...item, ...patch } : item,
                        ),
                      )
                    }
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {composerOpen ? (
        <ComposeModal
          onClose={() => setComposerOpen(false)}
          onSent={handleSent}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete this notification?"
        description={
          pendingDelete
            ? `“${pendingDelete.title}” will be removed from every recipient's feed immediately. This can't be undone.`
            : ""
        }
        confirmLabel="Delete notification"
        danger
        busy={deleting}
        onConfirm={confirmDelete}
        onClose={() => {
          if (!deleting) setPendingDelete(null);
        }}
      />
    </div>
  );
}
