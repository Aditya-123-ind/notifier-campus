import {
  BookOpen,
  Briefcase,
  CalendarDays,
  FileText,
  Megaphone,
} from "lucide-react";

const ICONS = {
  academic: BookOpen,
  exams: FileText,
  events: CalendarDays,
  placements: Briefcase,
  general: Megaphone,
};

export default function CategoryIcon({ category, size = 18 }) {
  const Icon = ICONS[category] || Megaphone;
  return <Icon size={size} strokeWidth={1.9} aria-hidden="true" />;
}
