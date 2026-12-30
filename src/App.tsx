import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
import { DataView } from './components/DataView';
import {
  IconClose,
  IconCollapse,
  IconData,
  IconMenu,
  IconMoon,
  IconNotes,
  IconPortfolio,
  IconProjects,
  IconSun,
  IconToday,
} from './components/Icons';
import { NotesView } from './components/NotesView';
import { PortfolioView } from './components/PortfolioView';
import { ProjectsView } from './components/ProjectsView';
import { TodayView } from './components/TodayView';
import type { NavSection, Note, OverviewResponse, Profile, Project } from './types';

function readInitialSection(): NavSection {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (hash === 'projects' || hash === 'notes' || hash === 'portfolio' || hash === 'data') {
    return hash;
  }
  return 'today';
}

function readInitialTheme(): 'light' | 'dark' {
  const saved = window.localStorage.getItem('workdesk-theme');
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function App() {
  const [section, setSection] = useState<NavSection>(readInitialSection);
  const [theme, setTheme] = useState<'light' | 'dark'>(readInitialTheme);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileTriggerRef = useRef<HTMLButtonElement | null>(null);

  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    window.localStorage.setItem('workdesk-theme', theme);
  }, [theme]);

  useEffect(() => {
    const onHash = () => setSection(readInitialSection());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        mobileTriggerRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen]);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, projs, nts, prof] = await Promise.all([
        api.getOverview(),
        api.listProjects(),
        api.listNotes(),
        api.getProfile(),
      ]);
      setOverview(ov);
      setProjects(projs);
      setNotes(nts);
      setProfile(prof);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach the local Workdesk API.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  function navigateTo(next: NavSection) {
    setSection(next);
    window.location.hash = `#${next}`;
    setMobileMenuOpen(false);
  }

  return (
    <div className={`app-shell ${collapsed ? 'is-collapsed' : ''}`}>
      <div
        className={`mobile-backdrop ${mobileMenuOpen ? 'is-visible' : ''}`}
        onClick={() => {
          setMobileMenuOpen(false);
          mobileTriggerRef.current?.focus();
        }}
        aria-hidden="true"
      />

      <aside
        className={`sidebar ${mobileMenuOpen ? 'is-mobile-open' : ''}`}
        aria-label="Primary navigation"
      >
        <div className="sidebar-brand">
          <a
            href="#today"
            className="brand-mark"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('today');
            }}
          >
            <span className="brand-square" aria-hidden="true">
              W
            </span>
            <span className="brand-text">Workdesk</span>
          </a>

          <button
            type="button"
            className="btn btn-icon btn-ghost"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            onClick={() => setCollapsed((c) => !c)}
          >
            <IconCollapse />
          </button>
        </div>

        <nav aria-label="Workspace sections">
          <div className="nav-group">
            <div className="nav-group-label">Workspace</div>
            <ul className="nav-list">
              <li>
                <a
                  href="#today"
                  className="nav-link"
                  aria-current={section === 'today' ? 'page' : undefined}
                  aria-label="Today"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateTo('today');
                  }}
                >
                  <IconToday />
                  <span className="nav-label">Today</span>
                </a>
              </li>
              <li>
                <a
                  href="#projects"
                  className="nav-link"
                  aria-current={section === 'projects' ? 'page' : undefined}
                  aria-label="Projects"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateTo('projects');
                  }}
                >
                  <IconProjects />
                  <span className="nav-label">Projects</span>
                </a>
              </li>
              <li>
                <a
                  href="#notes"
                  className="nav-link"
                  aria-current={section === 'notes' ? 'page' : undefined}
                  aria-label="Notes"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateTo('notes');
                  }}
                >
                  <IconNotes />
                  <span className="nav-label">Notes</span>
                </a>
              </li>
            </ul>
          </div>

          <div className="nav-group">
            <div className="nav-group-label">Showcase</div>
            <ul className="nav-list">
              <li>
                <a
                  href="#portfolio"
                  className="nav-link"
                  aria-current={section === 'portfolio' ? 'page' : undefined}
                  aria-label="Portfolio"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateTo('portfolio');
                  }}
                >
                  <IconPortfolio />
                  <span className="nav-label">Portfolio</span>
                </a>
              </li>
            </ul>
          </div>

          <div className="nav-group">
            <div className="nav-group-label">System</div>
            <ul className="nav-list">
              <li>
                <a
                  href="#data"
                  className="nav-link"
                  aria-current={section === 'data' ? 'page' : undefined}
                  aria-label="Backup and Data"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateTo('data');
                  }}
                >
                  <IconData />
                  <span className="nav-label">Backup &amp; Data</span>
                </a>
              </li>
            </ul>
          </div>
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="btn"
            style={{ justifyContent: collapsed ? 'center' : 'flex-start' }}
            onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
            aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
          >
            {theme === 'light' ? <IconMoon /> : <IconSun />}
            <span className="sidebar-footer-text">
              {theme === 'light' ? 'Dark Theme' : 'Light Theme'}
            </span>
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="mobile-header">
          <button
            ref={mobileTriggerRef}
            type="button"
            className="btn btn-icon"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((o) => !o)}
          >
            {mobileMenuOpen ? <IconClose /> : <IconMenu />}
          </button>
          <span style={{ fontWeight: 700 }}>Workdesk</span>
          <button
            type="button"
            className="btn btn-icon"
            aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
            onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
          >
            {theme === 'light' ? <IconMoon /> : <IconSun />}
          </button>
        </header>

        <main className="main-content">
          {error && (
            <div className="error-banner" role="alert">
              <span>{error}</span>
              <button type="button" className="btn btn-sm" onClick={refreshAll}>
                Retry
              </button>
            </div>
          )}

          {section === 'today' && (
            <TodayView
              overview={overview}
              projects={projects}
              loading={loading}
              onRefresh={refreshAll}
              onNotify={notify}
              onOpenProjects={() => navigateTo('projects')}
            />
          )}

          {section === 'projects' && (
            <ProjectsView
              projects={projects}
              loading={loading}
              onRefresh={refreshAll}
              onNotify={notify}
            />
          )}

          {section === 'notes' && (
            <NotesView
              notes={notes}
              projects={projects}
              loading={loading}
              onRefresh={refreshAll}
              onNotify={notify}
            />
          )}

          {section === 'portfolio' && (
            <PortfolioView
              profile={profile}
              projects={projects}
              onRefresh={refreshAll}
              onNotify={notify}
              onOpenProjects={() => navigateTo('projects')}
            />
          )}

          {section === 'data' && (
            <DataView
              overview={overview}
              notesCount={notes.length}
              onRefresh={refreshAll}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
