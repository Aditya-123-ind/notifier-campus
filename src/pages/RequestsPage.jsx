import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Building2,
  Check,
  Clock3,
  Mail,
  ShieldCheck,
  UserCheck,
  UserX,
} from "lucide-react";
import { api } from "../lib/api";
import { useToast } from "../lib/toast";
import { fullTimestamp, relativeTime } from "../lib/format";
import Avatar from "../components/Avatar";
import ConfirmDialog from "../components/ConfirmDialog";
import EmptyState from "../components/EmptyState";
import Spinner from "../components/Spinner";

export default function RequestsPage() {
  const toast = useToast();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [action, setAction] = useState(null);
  const [declineTarget, setDeclineTarget] = useState(null);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const data = await api("/admin/requests");
      setRequests(data.requests);
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const handler = () => load({ silent: true });
    window.addEventListener("cp:refresh", handler);
    return () => window.removeEventListener("cp:refresh", handler);
  }, [load]);

  async function approve(request) {
    setAction({ id: request.id, type: "approve" });
    try {
      await api(`/admin/requests/${request.id}/approve`, { method: "POST" });
      setRequests((current) =>
        current.filter((item) => item.id !== request.id),
      );
      toast(`${request.name} can now publish notifications.`, {
        title: "Faculty access approved",
        type: "success",
      });
      window.dispatchEvent(new Event("cp:refresh"));
    } catch (requestError) {
      toast(requestError.message, { type: "error" });
    } finally {
      setAction(null);
    }
  }

  async function decline() {
    if (!declineTarget) return;
    setAction({ id: declineTarget.id, type: "decline" });
    try {
      await api(`/admin/requests/${declineTarget.id}/reject`, {
        method: "POST",
      });
      setRequests((current) =>
        current.filter((item) => item.id !== declineTarget.id),
      );
      toast(`${declineTarget.name}'s request was declined.`, {
        type: "info",
      });
      setDeclineTarget(null);
      window.dispatchEvent(new Event("cp:refresh"));
    } catch (requestError) {
      toast(requestError.message, { type: "error" });
    } finally {
      setAction(null);
    }
  }

  return (
    <div className="page">
      <header className="page-header">
        <div className="page-header__copy">
          <span className="page-eyebrow">
            <ShieldCheck size={13} />
            Administrator workspace
          </span>
          <h1>Access requests</h1>
          <p>
            Review faculty requests to join NOTIFIER. Approved members can
            publish notices immediately.
          </p>
        </div>
        <div className="page-header__actions">
          <span className="count-pill">
            <Clock3 size={14} />
            {requests.length} pending
          </span>
        </div>
      </header>

      <div className="approval-note">
        <span className="approval-note__icon">
          <ShieldCheck size={20} />
        </span>
        <div>
          <strong>You control who can publish</strong>
          <p>
            Students get read-only access. Faculty accounts stay locked until
            you approve them, and you can remove any member at any time.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="request-grid" aria-label="Loading access requests">
          {[0, 1].map((item) => (
            <div className="request-card request-card--skeleton" key={item}>
              <span className="skeleton skeleton--avatar" />
              <div className="skeleton-lines">
                <span className="skeleton skeleton--title" />
                <span className="skeleton skeleton--line skeleton--medium" />
                <span className="skeleton skeleton--short" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <EmptyState
          icon={AlertTriangle}
          title="Requests couldn't be loaded"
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
      ) : requests.length === 0 ? (
        <EmptyState
          icon={UserCheck}
          title="No pending requests"
          description="You're all caught up. New faculty access requests will appear here for review."
          tone="success"
          action={
            <button
              type="button"
              className="button button--ghost"
              onClick={() => load({ silent: true })}
            >
              Refresh requests
            </button>
          }
        />
      ) : (
        <div className="request-grid">
          {requests.map((request) => {
            const isApproving =
              action?.id === request.id && action.type === "approve";
            const isDeclining =
              action?.id === request.id && action.type === "decline";
            const busy = isApproving || isDeclining;

            return (
              <article className="request-card" key={request.id}>
                <div className="request-card__top">
                  <Avatar name={request.name} size="lg" />
                  <div className="request-card__identity">
                    <h2>{request.name}</h2>
                    <span className="request-card__role">Faculty access</span>
                  </div>
                  <time
                    className="request-card__time"
                    dateTime={request.requestedAt}
                    title={fullTimestamp(request.requestedAt)}
                  >
                    {relativeTime(request.requestedAt)}
                  </time>
                </div>

                <dl className="request-card__details">
                  <div>
                    <dt>
                      <Mail size={14} />
                      Email
                    </dt>
                    <dd>{request.email}</dd>
                  </div>
                  <div>
                    <dt>
                      <Building2 size={14} />
                      Department
                    </dt>
                    <dd>{request.department}</dd>
                  </div>
                </dl>

                <div className="request-card__actions">
                  <button
                    type="button"
                    className="button button--primary"
                    onClick={() => approve(request)}
                    disabled={busy}
                  >
                    {isApproving ? <Spinner size="sm" /> : <Check size={16} />}
                    {isApproving ? "Approving…" : "Approve access"}
                  </button>
                  <button
                    type="button"
                    className="button button--ghost button--danger-text"
                    onClick={() => setDeclineTarget(request)}
                    disabled={busy}
                  >
                    {isDeclining ? <Spinner size="sm" /> : <UserX size={16} />}
                    Decline
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(declineTarget)}
        title="Decline this request?"
        description={
          declineTarget
            ? `${declineTarget.name} will not be able to sign in. They can submit a new faculty request later.`
            : ""
        }
        confirmLabel="Decline request"
        danger
        busy={action?.type === "decline"}
        onConfirm={decline}
        onClose={() => {
          if (action?.type !== "decline") setDeclineTarget(null);
        }}
      />
    </div>
  );
}
