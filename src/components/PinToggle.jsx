import { useState } from "react";
import { Pin, PinOff } from "lucide-react";

export default function PinToggle({ pinned, onChange, label, disabled }) {
  const [activating, setActivating] = useState(false);

  async function toggle() {
    if (activating || disabled) return;
    setActivating(true);
    try {
      await onChange(!pinned);
    } finally {
      setActivating(false);
    }
  }

  return (
    <button
      type="button"
      className={`pin-toggle pin-toggle--${pinned ? "on" : "off"}`}
      onClick={toggle}
      disabled={activating || disabled}
      aria-pressed={pinned}
      title={label || (pinned ? "Remove pin" : "Pin to top")}
      aria-label={label || (pinned ? "Remove pin" : "Pin to top")}
    >
      {pinned ? <Pin size={15} /> : <PinOff size={15} />}
      <span className="pin-toggle__label">
        {pinned ? (label || "Pinned") : (label || "Pin to top")}
      </span>
    </button>
  );
}
