export default function JsonViewer({ data, label = 'JSON response' }) {
  const formatted = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
  return (
    <pre className="json-viewer" aria-label={label}>
      <code>{formatted}</code>
    </pre>
  );
}
