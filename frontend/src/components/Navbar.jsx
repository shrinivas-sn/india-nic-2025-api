import { NavLink } from 'react-router-dom';
import StatusBadge from './StatusBadge';

export default function Navbar({ apiStatus }) {
  return (
    <header className="site-header">
      <div className="container nav-row">
        <NavLink to="/" className="brand">
          <span className="brand-mark" aria-hidden="true">NIC</span>
          <span>India NIC-2025 API</span>
        </NavLink>
        <nav className="nav-links" aria-label="Primary">
          <NavLink to="/" end className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
            Explorer
          </NavLink>
          <NavLink to="/playground" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
            Playground
          </NavLink>
          <NavLink to="/docs" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
            Docs
          </NavLink>
          <NavLink to="/guides" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
            Guides
          </NavLink>
          <NavLink to="/about" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
            About
          </NavLink>
          <NavLink to="/status" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
            Status
          </NavLink>
        </nav>
        <StatusBadge status={apiStatus} />
      </div>
    </header>
  );
}
