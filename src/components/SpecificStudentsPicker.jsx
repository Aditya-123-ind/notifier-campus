import { useCallback, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import Avatar from "./Avatar";

function SelectedRow({ student, onRemove }) {
  return (
    <li className="ssp-selected">
      <Avatar name={student.name} size="xs" />
      <div className="ssp-selected__identity">
        <strong>{student.name}</strong>
        <span className="ssp-selected__email">{student.email}</span>
        <span className="ssp-selected__department">{student.department}</span>
      </div>
      <button
        type="button"
        className="ssp-remove"
        onClick={() => onRemove(student)}
        aria-label={`Remove ${student.name}`}
        title={`Remove ${student.name}`}
      >
        <X size={14} />
      </button>
    </li>
  );
}

export default function SpecificStudentsPicker({
  members: memberList,
  selectedIds: selectedIdsProp,
  onChange,
}) {
  const [search, setSearch] = useState("");

  const selectedIds = useMemo(
    () =>
      Array.isArray(selectedIdsProp)
        ? selectedIdsProp.filter((id) => typeof id === "string")
        : [],
    [selectedIdsProp],
  );

  const selected = useMemo(
    () => memberList.filter((m) => selectedIds.includes(m.id)),
    [memberList, selectedIds],
  );

  const available = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return memberList.filter(
      (m) =>
        !selectedIds.includes(m.id) &&
        (!needle ||
          m.name.toLowerCase().includes(needle) ||
          m.email.toLowerCase().includes(needle) ||
          m.department.toLowerCase().includes(needle)),
    );
  }, [memberList, selectedIds, search]);

  const allSelected = available.length === 0 || available.every((m) => selectedIds.includes(m.id));

  const toggle = useCallback(
    (member) => {
      const next = selectedIds.includes(member.id)
        ? selectedIds.filter((id) => id !== member.id)
        : [...selectedIds, member.id];
      onChange(next);
    },
    [selectedIds, onChange],
  );

  const selectAllVisible = useCallback(() => {
    onChange(available.map((m) => m.id));
  }, [available, onChange]);

  const clearAllSelected = useCallback(() => {
    onChange([]);
  }, [onChange]);

  function clearAll() {
    onChange([]);
  }

  return (
    <div className="ssp">
      <label className="ssp__search-field" aria-label="Search students">
        <Search size={15} />
        <input
          type="search"
          className="ssp__search"
          placeholder="Search by name, email or department"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="Search available students"
          autoComplete="off"
        />
        {search ? (
          <button
            type="button"
            className="ssp__clear"
            onClick={() => setSearch("")}
            aria-label="Clear search"
          >
            <X size={14} />
          </button>
        ) : null}
      </label>

      {selected.length > 0 ? (
        <div className="ssp__selected-panel">
          <div className="ssp__selected-head">
            <span className="ssp__selected-label">
              Selected ({selected.length})
            </span>
            {selected.length > 0 ? (
              <button
                type="button"
                className="ssp__clear"
                onClick={clearAll}
                aria-label="Clear all selected students"
              >
                Clear all
              </button>
            ) : null}
          </div>
          <ul className="ssp__selected-list" role="list">
            {selected.map((student) => (
              <SelectedRow
                key={student.id}
                student={student}
                onRemove={(m) => toggle(m)}
              />
            ))}
          </ul>
        </div>
      ) : null}

      <div className="ssp__avail">
        <div className="ssp__avail-head">
          <span className="ssp__avail-label">{available.length} available</span>
          <label className="ssp__select-all">
            <input
              type="checkbox"              checked={allSelected}              onChange={(event) => {
                if (event.target.checked) {
                  selectAllVisible();
                } else {
                  clearAllSelected();
                }
              }}
              aria-label={`Select all ${available.length} available students`}
            />
            <span>Select all visible</span>
          </label>
        </div>
        <ul
          className="ssp__list"
          role="listbox"
          aria-label="Available students"
        >
          {available.length === 0 ? (
            <li className="ssp__empty">
              {search.trim() ? (
                <>No students match "{search}".</>
              ) : (
                <>
                  {selected.length === 0
                    ? "No students available."
                    : "All students are already selected."}
                </>
              )}
            </li>
          ) : (
            available.map((student) => (
              <li
                key={student.id}
                className={`ssp__row ssp__row--${selectedIds.includes(student.id) ? "disabled" : "avail"}`}
                role="option"
                aria-selected={selectedIds.includes(student.id)}
              >
                <Avatar name={student.name} size="xs" />
                <div className="ssp__identity">
                  <strong>{student.name}</strong>
                  <span className="ssp__email">{student.email}</span>
                  <span className="ssp__department">{student.department}</span>
                </div>
                <button
                  type="button"
                  className={`ssp__toggle ssp__toggle--${selectedIds.includes(student.id) ? "on" : "off"}`}
                  onClick={() => toggle(student)}
                  aria-pressed={selectedIds.includes(student.id)}
                  aria-label={
                    selectedIds.includes(student.id)
                      ? `Deselect ${student.name}`
                      : `Select ${student.name}`
                  }
                >
                  {selectedIds.includes(student.id) ? (
                    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
                      <path
                        fill="currentColor"
                        d="M6.71 13.71l-4.28-4.28 1.42-1.42 2.86 2.86 5.68-5.68 1.42 1.42-7.1 7.1z"
                      />
                    </svg>
                  ) : (
                    <span aria-hidden="true" />
                  )}
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
