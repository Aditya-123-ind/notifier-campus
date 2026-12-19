export default function Spinner({ size = "md", label = "Loading" }) {
  return (
    <span className={`spinner spinner--${size}`} role="status">
      <span className="sr-only">{label}</span>
    </span>
  );
}
