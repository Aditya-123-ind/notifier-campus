import { useCallback, useEffect, useState } from "react";
import { CheckCheck, Pin, PinOff, Trash2, Users } from "lucide-react";
import {
  AUDIENCE_LABELS,
  PRIORITY_LABELS,
  ROLE_LABELS,
  categoryById,
} from "../../shared/constants.js";
import { api } from "../lib/api";
import { fullTimestamp, relativeTime } from "../lib/format";
import Avatar from "./Avatar";
import CategoryIcon from "./CategoryIcon";
import PinToggle from "./PinToggle";

export default function NotificationCard({
  notification,
  highlight = false,
  onRead,
  onDelete,
  onUpdate,
}) {
  const [expanded, setExpanded] = useState(false);
  const [pinToggling, setPinToggling] = useState(false);
  const [pinned, setPinned] = useState(notification.pinned);
  const category = categoryById(notification.category);
  const isLong = notification.body.length > 190;

  useEffect(() => {
    setPinned(notification.pinned);
  }, [notification.pinned]);

  function toggleExpanded() {
    setExpanded((current) => !current);
    if (!notification.read) onRead(notification.id);
  }

  const togglePin = useCallback(async () => {
    if (pinToggling) return;
    setPinToggling(true);
    try {
      await api(`/notifications/${notification.id}/pin`, {
        method: "POST",
        body: { pinned: !notification.pinned },
      });
      onUpdate?.(notification.id, { pinned: !notification.pinned });
      window.dispatchEvent(new Event("cp:refresh"));
    } catch {
      // Pin is best-effort; keep the existing card state.
    } finally {
      setPinToggling(false);
    }
  }, [notification.id, notification.pinned, pinToggling, onUpdate]);

  return (
    <article
      className={[
        "notification",
        notification.read ? "" : "is-unread",
        highlight ? "is-new" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      style={{
        "--category-color": category.color,
        "--category-soft": category.soft,
      }}
    >
      <span className={"notification__icon notification__icon--pinned"}>
        <CategoryIcon category={notification.category} size={20} />
        {notification.pinned ? <Pin size={11} /> : null}
      </span>

      <div className="notification__main">
        <div className="notification__meta">
          <span className="notification__category">{category.label}</span>
          <span
            className={`priority-pill priority-pill--${notification.priority}`}
          >
            {notification.priority !== "normal" ? (
              <span className="priority-pill__dot" />
            ) : null}
            {PRIORITY_LABELS[notification.priority]}
          </span>
          <span className="notification__audience">
            <Users size={12} />
            {AUDIENCE_LABELS[notification.audience]}
          </span>
          <span className="notification__dot">·</span>
          <time
            className="notification__time"
            dateTime={notification.createdAt}
            title={fullTimestamp(notification.createdAt)}
          >
            {relativeTime(notification.createdAt)}
          </time>
          {!notification.read ? (
            <span className="unread-dot" title="Unread" />
          ) : null}
        </div>

        <h3 className="notification__title">{notification.title}</h3>
        <p
          className={`notification__body ${
            isLong && !expanded ? "is-clamped" : ""
          }`}
        >
          {notification.body}
        </p>
        {isLong ? (
          <button
            type="button"
            className="read-more"
            onClick={toggleExpanded}
            aria-expanded={expanded}
          >
            {expanded ? "Show less" : "Read full notice"}
          </button>
        ) : null}

        <footer className="notification__footer">
          <div className="notification__author">
            <Avatar name={notification.author.name} size="xs" />
            <span className="notification__author-name">
              {notification.author.name}
            </span>
            <span className="notification__author-role">
              {ROLE_LABELS[notification.author.role] || "Staff"}
            </span>
            {notification.author.department ? (
              <span className="notification__author-dept">
                {notification.author.department}
              </span>
            ) : null}
          </div>

          <div className="notification__actions">
            {notification.pinned ? (
              <span className="notification__pinned-badge" title="Pinned to top">
                <Pin size={12} />
                Pinned
              </span>
            ) : null}
            {notification.canDelete && notification.readCount > 0 ? (
              <span className="read-count">
                <CheckCheck size={13} />
                {notification.readCount} read
              </span>
            ) : null}
            {!notification.read ? (
              <button
                type="button"
                className="text-button"
                onClick={() => onRead(notification.id)}
              >
                Mark read
              </button>
            ) : null}
            <div className="notification__action-buttons">
              {notification.canDelete && (
                <PinToggle
                  pinned={!!notification.pinned}
                  onChange={togglePin}
                  label={notification.pinned ? "Remove pin" : "Pin to top"}
                  disabled={pinToggling}
                />
              )}
              {notification.canDelete ? (
                <button
                  type="button"
                  className="icon-button icon-button--danger notification__delete"
                  onClick={() => onDelete(notification)}
                  aria-label={`Delete “${notification.title}”`}
                  title="Delete notification"
                >
                  <Trash2 size={16} />
                </button>
              ) : null}
            </div>
          </div>
        </footer>
      </div>
    </article>
  );
}
