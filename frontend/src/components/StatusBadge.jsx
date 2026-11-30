export default function StatusBadge({ status = 'operational' }) {
  const label =
    status === 'offline' ? 'API Offline' : status === 'checking' ? 'Checking API' : 'API Operational';
  const cls =
    status === 'offline' ? 'status-badge offline' : status === 'checking' ? 'status-badge checking' : 'status-badge';
  return (
    <span className={cls} aria-live="polite">
      <span className="status-dot" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
