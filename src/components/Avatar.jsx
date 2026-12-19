import { initials, toneForName } from "../lib/format";

export default function Avatar({ name, size = "md", className = "" }) {
  const [background, color] = toneForName(name);
  return (
    <span
      className={`avatar avatar--${size} ${className}`.trim()}
      style={{ background, color }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}
