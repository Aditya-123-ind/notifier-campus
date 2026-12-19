const RELATIVE = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const DATE_SHORT = new Intl.DateTimeFormat("en", {
  day: "numeric",
  month: "short",
});
const DATE_FULL = new Intl.DateTimeFormat("en", {
  day: "numeric",
  month: "short",
  year: "numeric",
});
const TIME = new Intl.DateTimeFormat("en", {
  hour: "numeric",
  minute: "2-digit",
});
const WEEKDAY = new Intl.DateTimeFormat("en", {
  weekday: "long",
  day: "numeric",
  month: "short",
});

export function relativeTime(iso) {
  const timestamp = new Date(iso).getTime();
  if (!Number.isFinite(timestamp)) return "";
  const diff = Date.now() - timestamp;

  if (diff < 45_000) return "Just now";
  if (diff < 60 * 60_000) {
    return RELATIVE.format(-Math.round(diff / 60_000), "minute");
  }
  if (diff < 24 * 60 * 60_000) {
    return RELATIVE.format(-Math.round(diff / 3_600_000), "hour");
  }
  if (diff < 7 * 24 * 60 * 60_000) {
    return RELATIVE.format(-Math.round(diff / 86_400_000), "day");
  }
  const date = new Date(timestamp);
  return date.getFullYear() === new Date().getFullYear()
    ? DATE_SHORT.format(date)
    : DATE_FULL.format(date);
}

export function fullTimestamp(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${DATE_FULL.format(date)} at ${TIME.format(date)}`;
}

export function shortDate(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return DATE_FULL.format(date);
}

export function dayKey(iso) {
  const date = new Date(iso);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

export function dayLabel(iso) {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (dayKey(iso) === dayKey(today.toISOString())) return "Today";
  if (dayKey(iso) === dayKey(yesterday.toISOString())) return "Yesterday";
  return WEEKDAY.format(date);
}

export function groupByDay(items, getDate = (item) => item.createdAt) {
  const groups = [];
  const index = new Map();
  for (const item of items) {
    const key = dayKey(getDate(item));
    if (!index.has(key)) {
      index.set(key, { key, label: dayLabel(getDate(item)), items: [] });
      groups.push(index.get(key));
    }
    index.get(key).items.push(item);
  }
  return groups;
}

export function initials(name = "") {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

const TONES = [
  ["#ede9fe", "#5b21b6"],
  ["#e0f2fe", "#0369a1"],
  ["#dcfce7", "#15803d"],
  ["#fef3c7", "#a16207"],
  ["#fce7f3", "#9d174d"],
  ["#e0e7ff", "#3730a3"],
];

export function toneForName(name = "") {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return TONES[hash % TONES.length];
}

export function firstName(name = "") {
  return name.trim().split(/\s+/)[0] || "there";
}

export function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}
