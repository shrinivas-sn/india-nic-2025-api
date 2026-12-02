import { Link } from 'react-router-dom';
import identity from '../content/identity.json';
import { ATTRIBUTION_SHORT, CODEFINDER_URL, POLICY_URL } from '../content/site';

export default function Footer() {
  const { person, project } = identity;
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-grid">
          <div className="footer-meta">
            <p className="footer-builder">
              Built and maintained by <a href={person.url}>{person.name}</a>
            </p>
            <p className="muted">
              Source: {ATTRIBUTION_SHORT}.{' '}
              <a href={POLICY_URL} target="_blank" rel="noopener noreferrer">
                MoSPI Copyright Policy
              </a>{' '}
              ·{' '}
              <a href={CODEFINDER_URL} target="_blank" rel="noopener noreferrer">
                MoSPI CodeFinder 2025
              </a>
              . Adapted JSON structure; does not imply endorsement by MoSPI or Government of India.
            </p>
          </div>

          <nav className="footer-nav" aria-label="Footer navigation">
            <p className="footer-nav-heading">Resources</p>
            <ul className="footer-nav-list">
              <li>
                <Link to="/about">About &amp; contact</Link>
              </li>
              <li>
                <Link to="/docs">API Docs</Link>
              </li>
              <li>
                <Link to="/playground">Playground</Link>
              </li>
              <li>
                <Link to="/guides">Guides</Link>
              </li>
              <li>
                <Link to="/status">Status</Link>
              </li>
              <li>
                <a href={project.repo} target="_blank" rel="noopener noreferrer">
                  Source on GitHub
                </a>
              </li>
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  );
}
