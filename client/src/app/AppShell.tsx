import { Suspense } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { AccountMenu } from './AccountMenu';
import { useDueCount } from './DueCountContext';
import type { AppFeature } from './feature';
import './appShell.css';

export function AppShell({ features }: { features: readonly AppFeature[] }) {
  const { due } = useDueCount();
  const navItems = features
    .filter((feature): feature is AppFeature & { nav: NonNullable<AppFeature['nav']> } => feature.nav !== undefined)
    .sort((a, b) => a.nav.order - b.nav.order);
  const links = navItems.filter((item) => !item.nav.primary);
  const primary = navItems.find((item) => item.nav.primary);

  const badge = (show?: boolean) =>
    show && due ? (
      <span className="nav-count numeric" aria-label={`${due} due`}>
        {due}
      </span>
    ) : null;

  return (
    <div className="shell">
      <header className="topbar">
        <Link to="/" className="brand" aria-label="Signpost home">
          <span className="brand__mark" lang="ko" aria-hidden="true">
            길
          </span>
          <span className="brand__name">Signpost</span>
        </Link>

        <nav className="topnav" aria-label="Main">
          {links.map(({ id, path, nav }) => (
            <NavLink key={id} to={path} end={path === '/'} className="topnav__link">
              {nav.label}
              {badge(nav.showDueCount)}
            </NavLink>
          ))}
        </nav>

        <div className="topbar__actions">
          {primary && (
            <Link to={primary.path} className="button button--primary topbar__cta">
              <primary.nav.icon size={18} aria-hidden="true" />
              {primary.nav.label}
            </Link>
          )}
          <AccountMenu />
        </div>
      </header>

      <main className="shell__main">
        <Suspense fallback={<div className="page" aria-busy="true" />}>
          <Outlet />
        </Suspense>
      </main>

      <nav className="tabbar" aria-label="Main">
        {navItems.map(({ id, path, nav }) => (
          <NavLink key={id} to={path} end={path === '/'} className={nav.primary ? 'tabbar__link tabbar__link--primary' : 'tabbar__link'}>
            <nav.icon size={22} aria-hidden="true" />
            <span>{nav.primary ? 'Scan' : nav.label}</span>
            {badge(nav.showDueCount)}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
