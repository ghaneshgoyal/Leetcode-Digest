import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ListChecks,
  PlusCircle,
  Layers,
  Settings as SettingsIcon,
  LogOut,
  Terminal,
} from 'lucide-react';
import { useAuth } from '../AuthContext';

const links = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/questions', label: 'Questions', icon: ListChecks },
  { to: '/add', label: 'Add Question', icon: PlusCircle },
  { to: '/patterns', label: 'Patterns', icon: Layers },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
];

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-logo">
            <Terminal size={16} />
          </span>
          LeetCode Digest
        </div>

        {links.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
            <Icon size={17} />
            {label}
          </NavLink>
        ))}

        <div className="sidebar-footer">
          <div className="small muted" style={{ padding: '0 8px' }}>
            {user?.name}
          </div>
          <button className="btn btn-sm" onClick={handleLogout}>
            <LogOut size={14} /> Log out
          </button>
        </div>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}
