import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "./api";

export function useMembers() {
  const [students, setStudents] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    (async () => {
      try {
        const data = await api("/members/students", {
          signal: controller.signal,
        });
        if (!cancelled) {
          const list = Array.isArray(data.students) ? data.students : [];
          setStudents([...list].sort((a, b) => a.name.localeCompare(b.name)));
          setLoading(false);
          setLoaded(true);
        }
      } catch {
        if (!cancelled) {
          setLoading(false);
          setLoaded(true);
        }
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  const selectedStudents = useMemo(
    () => students.filter((student) => selectedIds.includes(student.id)),
    [students, selectedIds],
  );

  const setFromIds = useCallback(
    (ids) => {
      setSelectedIds((current) => {
        const next = Array.isArray(ids) ? ids : [];
        const valid = [...new Set(next)].filter((id) =>
          students.some((student) => student.id === id),
        );
        if (
          valid.length === current.length &&
          valid.every((id) => current.includes(id))
        ) {
          return current;
        }
        return valid;
      });
    },
    [students],
  );

  const clearSelected = useCallback(() => setSelectedIds([]), []);

  return {
    loading,
    loaded,
    students,
    selectedStudents,
    selectedIds,
    setFromIds,
    setSelectedIds: setFromIds,
    clearSelected,
  };
}
