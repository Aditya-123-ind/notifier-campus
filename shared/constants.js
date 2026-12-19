export const APP_NAME = "NOTIFIER";
export const UNIVERSITY_NAME = "Northgate University";

export const CATEGORIES = [
  {
    id: "academic",
    label: "Academic",
    color: "#4f46e5",
    soft: "#eef2ff",
  },
  {
    id: "exams",
    label: "Examination",
    color: "#b45309",
    soft: "#fffbeb",
  },
  {
    id: "events",
    label: "Campus life",
    color: "#be185d",
    soft: "#fdf2f8",
  },
  {
    id: "placements",
    label: "Placements",
    color: "#047857",
    soft: "#ecfdf5",
  },
  {
    id: "general",
    label: "General",
    color: "#475569",
    soft: "#f1f5f9",
  },
];

export const CATEGORY_IDS = CATEGORIES.map((category) => category.id);

export const PRIORITIES = [
  { id: "normal", label: "Normal" },
  { id: "important", label: "Important" },
  { id: "urgent", label: "Urgent" },
];

export const PRIORITY_IDS = PRIORITIES.map((priority) => priority.id);

export const AUDIENCES = [
  { id: "everyone", label: "Everyone", help: "Students, faculty and staff" },
  { id: "students", label: "Students only", help: "Student accounts only" },
  { id: "faculty", label: "Faculty & staff", help: "Faculty and staff accounts" },
  {
    id: "specific",
    label: "Specific students",
    help: "Manually pick each recipient",
  },
];

export const AUDIENCE_IDS = AUDIENCES.map((audience) => audience.id);

export const ROLE_LABELS = {
  admin: "Administrator",
  faculty: "Faculty",
  student: "Student",
};

export const AUDIENCE_LABELS = Object.fromEntries(
  AUDIENCES.map((audience) => [audience.id, audience.label]),
);

export const PRIORITY_LABELS = Object.fromEntries(
  PRIORITIES.map((priority) => [priority.id, priority.label]),
);

export function categoryById(id) {
  return CATEGORIES.find((category) => category.id === id) ?? CATEGORIES[4];
}
