import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Building2,
  CalendarDays,
  Eye,
  GraduationCap,
  Search,
  Send,
  UserMinus,
  Users,
  X,
} from "lucide-react";
import { api } from "../lib/api";
import { useToast } from "../lib/toast";
import { shortDate } from "../lib/format";
import Avatar from "../components/Avatar";
import ConfirmDialog from "../components/ConfirmDialog";
import EmptyState from "../components/EmptyState";
import Spinner from "../components/Spinner";

const FILTERS = [
  { id: "all", label: "Everyone" },
  { id: "faculty", label: "Faculty" },
  { id: "student", label: "Students" },
];

export default function MembersPage() {
  const toast = useToast();
  const [members, setMembers] = useState([]);
  const [counts, setCounts] = useState({ faculty: 0, students: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [removeTarget, setRemoveTarget] = useState(null);
  const [removing, setRemoving] = useState(false);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const data = await api("/admin/members");
      setMembers(data.members);
      setCounts(data.counts);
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

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return members.filter((member) => {
      if (filter !== "all" && member.role !== filter) return false;
      if (!needle) return true;
      return (
        member.name.toLowerCase().includes(needle) ||
        member.email.toLowerCase().includes(needle) ||
        member.department.toLowerCase().includes(needle)
      );
    });
  }, [members, filter, query]);

  async function removeMember() {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      await api(`/admin/members/${removeTarget.id}`, { method: "DELETE" });
      setMembers((current) =>
        current.filter((member) => member.id !== removeTarget.id),
      );
      setCounts((current) => ({
        ...current,
        [removeTarget.role === "faculty" ? "faculty" : "students"]:
          Math.max(
            0,
            current[
              removeTarget.role === "faculty" ? "faculty" : "students"
            ] - 1,
          ),
      }));
      toast(`${removeTarget.name} no longer has access to NOTIFIER.`, {
        title: "Member removed",
        type: "success",
      });
      setRemoveTarget(null);
      window.dispatchEvent(new Event("cp:refresh"));
    } catch (requestError) {
      toast(requestError.message, { type: "error" });
    } finally {
      setRemoving(false);
    }
  }

  const filtersActive = filter !== "all" || query.trim();

  return (
    <div className="page">
      <header className="page-header">
        <div className="page-header__copy">
          <span className="page-eyebrow">
            <Users size={13} />
            People &amp; permissions
          </span>
          <h1>Members</h1>
          <p>
            Everyone with access to the campus feed. Removed members lose
            access immediately.
          </p>
        </div>
        <div className="page-header__actions member-counts">
          <span className="count-pill count-pill--faculty">
            <GraduationCap size={14} />
            {counts.faculty} faculty
          </span>
          <span className="count-pill count-pill--student">
            <Users size={14} />
            {counts.students} students
          </span>
        </div>
      </header>

      <section className="members-panel">
        <div className="members-toolbar">
          <div className="search-field">
            <Search size={17} />
            <input
              type="search"
              placeholder="Search by name, email or department…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Search members"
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
          <div className="role-tabs" role="group" aria-label="Filter by role">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`role-tab ${filter === item.id ? "is-active" : ""}`}
                onClick={() => setFilter(item.id)}
                aria-pressed={filter === item.id}
              >
                {item.label}
                <span>
                  {item.id === "all"
                    ? members.length
                    : counts[item.id === "faculty" ? "faculty" : "students"]}
                </span>
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="member-list" aria-label="Loading members">
            {[0, 1, 2, 3].map((item) => (
              <div className="member-row member-row--skeleton" key={item}>
                <span className="skeleton skeleton--avatar" />
                <div className="skeleton-lines">
                  <span className="skeleton skeleton--title" />
                  <span className="skeleton skeleton--short" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <EmptyState
            icon={AlertTriangle}
            title="Members couldn't be loaded"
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
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={filtersActive ? Search : Users}
            title={filtersActive ? "No members match" : "No members yet"}
            description={
              filtersActive
                ? "Try another search term or switch the role filter."
                : "Students and approved faculty will appear here once they join."
            }
            action={
              filtersActive ? (
                <button
                  type="button"
                  className="button button--ghost"
                  onClick={() => {
                    setFilter("all");
                    setQuery("");
                  }}
                >
                  Clear filters
                </button>
              ) : null
            }
          />
        ) : (
          <div className="member-table">
            <div className="member-row member-row--head" aria-hidden="true">
              <span>Member</span>
              <span>Role</span>
              <span>Department</span>
              <span>Joined</span>
              <span>Activity</span>
              <span />
            </div>
            {filtered.map((member) => (
              <div className="member-row" key={member.id}>
                <div className="member-identity">
                  <Avatar name={member.name} size="sm" />
                  <div>
                    <strong>{member.name}</strong>
                    <span>{member.email}</span>
                  </div>
                </div>
                <div className="member-row__meta">
                  <span
                    className={`role-badge role-badge--${member.role}`}
                    data-label="Role"
                  >
                    {member.role === "faculty" ? (
                      <GraduationCap size={13} />
                    ) : (
                      <Users size={13} />
                    )}
                    {member.role === "faculty" ? "Faculty" : "Student"}
                  </span>
                  <span className="member-department" data-label="Department">
                    <Building2 size={14} />
                    {member.department}
                  </span>
                  <span className="member-joined" data-label="Joined">
                    <CalendarDays size={14} />
                    {shortDate(member.createdAt)}
                  </span>
                  <span className="member-activity" data-label="Activity">
                    {member.role === "faculty" ? (
                      <>
                        <Send size={13} />
                        {member.notificationsSent} sent
                      </>
                    ) : (
                      <>
                        <Eye size={13} />
                        Read-only
                      </>
                    )}
                  </span>
                </div>
                <button
                  type="button"
                  className="icon-button icon-button--danger member-remove"
                  onClick={() => setRemoveTarget(member)}
                  aria-label={`Remove ${member.name}`}
                  title="Remove member"
                >
                  {removing && removeTarget?.id === member.id ? (
                    <Spinner size="sm" />
                  ) : (
                    <UserMinus size={17} />
                  )}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title={removeTarget ? `Remove ${removeTarget.name}?` : "Remove member?"}
        description={
          removeTarget
            ? `${removeTarget.name} will lose access to NOTIFIER immediately and any active session will end. They can submit a new join request later.`
            : ""
        }
        confirmLabel="Remove member"
        danger
        busy={removing}
        onConfirm={removeMember}
        onClose={() => {
          if (!removing) setRemoveTarget(null);
        }}
      />
    </div>
  );
}
