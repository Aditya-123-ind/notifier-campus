export default function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  tone = "neutral",
}) {
  return (
    <div className={`empty-state empty-state--${tone}`}>
      {Icon ? (
        <span className="empty-state__icon">
          <Icon size={24} strokeWidth={1.8} />
        </span>
      ) : null}
      <h3>{title}</h3>
      {description ? <p>{description}</p> : null}
      {action ? <div className="empty-state__action">{action}</div> : null}
    </div>
  );
}
