import { Link } from 'react-router-dom';
import { ATTRIBUTION_SHORT, CODEFINDER_URL, POLICY_URL } from '../content/site';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-meta">
          <p>
            <strong>India NIC-2025 Industry Classification &amp; Crosswalk API</strong> — Keyless public REST API.
          </p>
          <p className="muted">
            Source: {ATTRIBUTION_SHORT}.{' '}
            <a href={POLICY_URL} target="_blank" rel="noreferrer">
              MoSPI Copyright Policy
            </a>{' '}
            ·{' '}
            <a href={CODEFINDER_URL} target="_blank" rel="noreferrer">
              MoSPI CodeFinder 2025
            </a>
            . Adapted JSON structure; does not imply endorsement by MoSPI or Government of India.
          </p>
        </div>
        <div className="footer-links">
          <Link to="/docs">API Docs</Link>
          <Link to="/playground">Playground</Link>
          <Link to="/guides">Guides</Link>
          <Link to="/status">Status</Link>
        </div>
      </div>
    </footer>
  );
}
