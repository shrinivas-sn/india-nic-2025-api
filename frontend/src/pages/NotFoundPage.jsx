import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="container page-shell">
      <div className="panel">
        <h1>Page not found</h1>
        <p className="muted">
          This route does not exist on the India NIC-2025 API portal. Use the Explorer or API Docs to locate NIC-2025 and NIC-2008 codes.
        </p>
        <div className="footer-links">
          <Link to="/" className="btn" style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>
            Open Explorer
          </Link>
          <Link to="/docs" className="btn secondary" style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>
            API Docs
          </Link>
        </div>
      </div>
    </div>
  );
}
