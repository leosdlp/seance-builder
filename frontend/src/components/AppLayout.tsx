import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  Activity,
  ClipboardList,
  Dumbbell,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const links = [
  { to: '/app/dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
  { to: '/app/exercices', label: 'Exercices', icon: Dumbbell },
  { to: '/app/modeles', label: 'Modèles de séance', icon: ClipboardList },
  { to: '/app/seance', label: 'Séance en cours', icon: Activity },
  { to: '/app/historique', label: 'Historique', icon: History },
];

export function AppLayout() {
  const { user, logout } = useAuth();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <div className="app-shell">
      <aside className="sidebar" data-open={mobileNavOpen}>
        <div className="brand">
          <div className="brand-mark">SB</div>
          <div>
            <p className="brand-label">Séance Builder</p>
            <small>Optimise tes entraînements</small>
          </div>
        </div>
        <nav>
          {links.map((link) => {
            const Icon = link.icon;
            return (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                onClick={() => setMobileNavOpen(false)}
              >
                <Icon size={18} />
                <span>{link.label}</span>
              </NavLink>
            );
          })}
        </nav>
        <button className="nav-link logout" onClick={logout}>
          <LogOut size={18} />
          <span>Déconnexion</span>
        </button>
      </aside>

      <div className="app-main">
        <header className="page-header">
          <button className="menu-button" onClick={() => setMobileNavOpen((prev) => !prev)}>
            <Menu size={20} />
          </button>
          <div className="user-chip">
            <div className="avatar">{user?.prenom?.[0]?.toUpperCase() ?? '?'}</div>
            <div>
              <p>{user?.prenom}</p>
              <small>{user?.email}</small>
            </div>
          </div>
        </header>
        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
