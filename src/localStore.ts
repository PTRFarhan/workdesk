import type {
  ActivityEvent,
  Note,
  OverviewResponse,
  Priority,
  Profile,
  Project,
  ProjectStatus,
  Task,
  TaskStatus,
  TimeLog,
} from './types';

const STORAGE_KEY = 'workdesk-local-db-v1';

interface LocalDbState {
  nextId: number;
  profile: Profile;
  projects: Project[];
  tasks: Task[];
  notes: Note[];
  time_logs: TimeLog[];
  activity_log: ActivityEvent[];
}

function nowIso(): string {
  return new Date().toISOString();
}

function nowSql(): string {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

function defaultState(): LocalDbState {
  return {
    nextId: 1,
    profile: {
      display_name: '',
      headline: '',
      bio: '',
      location: '',
      email: '',
      github_url: '',
      linkedin_url: '',
      skills: [],
      updated_at: null,
    },
    projects: [],
    tasks: [],
    notes: [],
    time_logs: [],
    activity_log: [],
  };
}

function loadState(): LocalDbState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw) as Partial<LocalDbState>;
    return {
      ...defaultState(),
      ...parsed,
      profile: { ...defaultState().profile, ...(parsed.profile || {}) },
    };
  } catch {
    return defaultState();
  }
}

function saveState(state: LocalDbState) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function pushActivity(
  state: LocalDbState,
  action: string,
  entityType: string,
  entityId: number | null,
  summary: string
) {
  state.activity_log.unshift({
    id: state.nextId++,
    action,
    entity_type: entityType,
    entity_id: entityId,
    summary,
    created_at: nowSql(),
  });
  if (state.activity_log.length > 50) {
    state.activity_log.length = 50;
  }
}

function hydrateProject(state: LocalDbState, p: Project): Project {
  const projTasks = state.tasks.filter((t) => t.project_id === p.id);
  const doneTasks = projTasks.filter((t) => t.status === 'done').length;
  const loggedMinutes = projTasks.reduce((sum, t) => sum + (t.logged_minutes || 0), 0);
  return {
    ...p,
    total_tasks: projTasks.length,
    done_tasks: doneTasks,
    logged_minutes: loggedMinutes,
  };
}

function hydrateTask(state: LocalDbState, t: Task): Task {
  const proj = t.project_id ? state.projects.find((p) => p.id === t.project_id) : null;
  return { ...t, project_title: proj ? proj.title : null };
}

function hydrateNote(state: LocalDbState, n: Note): Note {
  const proj = n.project_id ? state.projects.find((p) => p.id === n.project_id) : null;
  return { ...n, project_title: proj ? proj.title : null };
}

function slugify(title: string): string {
  return (
    title
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'project'
  );
}

function escapeHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeHref(url: string): string {
  const trimmed = String(url || '').trim();
  if (/^https?:\/\//i.test(trimmed) || /^mailto:/i.test(trimmed)) {
    return escapeHtml(trimmed);
  }
  return '';
}

export function buildStandalonePortfolioHtml(profile: Profile, featuredProjects: Project[]): string {
  const name = profile.display_name || '[Your Name]';
  const headline = profile.headline || '[Your Role or Engineering Focus]';
  const links: string[] = [];
  if (profile.email) links.push(`<a href="mailto:${escapeHtml(profile.email)}">${escapeHtml(profile.email)}</a>`);
  if (safeHref(profile.github_url)) links.push(`<a href="${safeHref(profile.github_url)}" target="_blank" rel="noreferrer">GitHub</a>`);
  if (safeHref(profile.linkedin_url)) links.push(`<a href="${safeHref(profile.linkedin_url)}" target="_blank" rel="noreferrer">LinkedIn</a>`);

  const items = featuredProjects.length
    ? featuredProjects
        .map((project) => {
          const repo = safeHref(project.repo_url);
          const live = safeHref(project.live_url);
          return `<article class="project-card">
            <div class="project-meta"><span>${escapeHtml(project.category)}</span><span>${escapeHtml(project.status)}</span></div>
            <h3>${escapeHtml(project.title)}</h3>
            ${project.summary ? `<p>${escapeHtml(project.summary)}</p>` : ''}
            ${
              project.tech_stack.length
                ? `<ul class="tag-list">${project.tech_stack.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}</ul>`
                : ''
            }
            ${
              repo || live
                ? `<div class="project-links">${repo ? `<a href="${repo}" target="_blank" rel="noreferrer">Source Repository</a>` : ''}${live ? `<a href="${live}" target="_blank" rel="noreferrer">Live Demo</a>` : ''}</div>`
                : ''
            }
          </article>`;
        })
        .join('')
    : '<p class="empty">No featured projects selected yet.</p>';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(name)} | Portfolio</title>
  <style>
    :root { color-scheme: light dark; --bg:#f6f4ef; --surface:#fff; --border:#d9d3c7; --ink:#181a1c; --muted:#52565e; --accent:#b84a24; }
    @media (prefers-color-scheme: dark) { :root { --bg:#121416; --surface:#1a1d21; --border:#31363e; --ink:#f1eee8; --muted:#a8adb6; --accent:#e0734a; } }
    * { box-sizing: border-box; }
    body { margin:0; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; background:var(--bg); color:var(--ink); line-height:1.6; }
    main { max-width:880px; margin:0 auto; padding:48px 24px 72px; }
    header { border-bottom:1px solid var(--border); padding-bottom:32px; margin-bottom:40px; }
    h1 { font-size:clamp(2rem,4vw,2.75rem); margin:0 0 8px; line-height:1.15; }
    .headline { font-size:1.125rem; color:var(--muted); margin:0 0 16px; }
    .bio { max-width:65ch; margin:0 0 20px; }
    .links { display:flex; flex-wrap:wrap; gap:16px; font-weight:500; }
    a { color:var(--accent); text-decoration:none; }
    a:hover { text-decoration:underline; }
    h2 { font-size:1.35rem; margin:36px 0 16px; }
    .tag-list { list-style:none; padding:0; margin:12px 0 0; display:flex; flex-wrap:wrap; gap:8px; }
    .tag-list li { border:1px solid var(--border); background:var(--surface); padding:4px 10px; border-radius:6px; font-size:0.875rem; }
    .projects { display:grid; grid-template-columns:repeat(auto-fit,minmax(260px,1fr)); gap:16px; }
    .project-card { background:var(--surface); border:1px solid var(--border); border-radius:10px; padding:20px; display:flex; flex-direction:column; gap:8px; }
    .project-meta { display:flex; justify-content:space-between; font-size:0.8rem; color:var(--muted); text-transform:uppercase; letter-spacing:0.04em; }
    .project-card h3 { margin:0; font-size:1.125rem; }
    .project-card p { margin:0; color:var(--muted); }
    .project-links { margin-top:auto; padding-top:12px; display:flex; gap:14px; font-size:0.9rem; font-weight:500; }
    .empty { color:var(--muted); }
  </style>
</head>
<body>
  <main>
    <header>
      <h1>${escapeHtml(name)}</h1>
      <p class="headline">${escapeHtml(headline)}${profile.location ? ` &middot; ${escapeHtml(profile.location)}` : ''}</p>
      ${profile.bio ? `<p class="bio">${escapeHtml(profile.bio)}</p>` : ''}
      ${links.length ? `<nav class="links" aria-label="Contact links">${links.join('')}</nav>` : ''}
    </header>
    ${profile.skills.length ? `<section><h2>Core Skills</h2><ul class="tag-list">${profile.skills.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ul></section>` : ''}
    <section><h2>Selected Projects</h2><div class="projects">${items}</div></section>
  </main>
</body>
</html>`;
}

export const localStore = {
  getOverview(): OverviewResponse {
    const state = loadState();
    const today = nowIso().slice(0, 10);
    const todayFocus = state.time_logs
      .filter((l) => l.started_at.slice(0, 10) === today)
      .reduce((sum, l) => sum + l.duration_seconds, 0);

    const priorityRank: Record<Priority, number> = { high: 0, medium: 1, low: 2 };
    const focusQueue = state.tasks
      .filter((t) => t.status !== 'done')
      .sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority] || b.id - a.id)
      .slice(0, 25)
      .map((t) => hydrateTask(state, t));

    const recentLogs = state.time_logs.slice(0, 15).map((l) => ({
      ...l,
      task_title: l.task_id ? state.tasks.find((t) => t.id === l.task_id)?.title || null : null,
      project_title: l.project_id ? state.projects.find((p) => p.id === l.project_id)?.title || null : null,
    }));

    return {
      counts: {
        projects_total: state.projects.length,
        projects_active: state.projects.filter((p) => p.status === 'active').length,
        projects_featured: state.projects.filter((p) => p.featured).length,
        tasks_total: state.tasks.length,
        tasks_open: state.tasks.filter((t) => t.status !== 'done').length,
        tasks_done: state.tasks.filter((t) => t.status === 'done').length,
        today_focus_seconds: todayFocus,
      },
      focus_queue: focusQueue,
      recent_activity: state.activity_log.slice(0, 20),
      recent_logs: recentLogs,
    };
  },

  listProjects(params?: { status?: string; q?: string; featured?: boolean }): Project[] {
    const state = loadState();
    return state.projects
      .filter((p) => {
        if (params?.status && p.status !== params.status) return false;
        if (params?.featured && !p.featured) return false;
        if (params?.q) {
          const term = params.q.toLowerCase();
          if (!`${p.title} ${p.summary} ${p.tech_stack.join(' ')}`.toLowerCase().includes(term)) return false;
        }
        return true;
      })
      .map((p) => hydrateProject(state, p));
  },

  createProject(payload: Partial<Project>): Project {
    const state = loadState();
    const title = String(payload.title || '').trim();
    if (!title) throw new Error('Project title is required.');
    const id = state.nextId++;
    const stamp = nowSql();
    const proj: Project = {
      id,
      title,
      slug: `${slugify(title)}-${id}`,
      summary: String(payload.summary || '').trim(),
      category: String(payload.category || 'General').trim() || 'General',
      status: (payload.status as ProjectStatus) || 'active',
      priority: (payload.priority as Priority) || 'medium',
      repo_url: String(payload.repo_url || '').trim(),
      live_url: String(payload.live_url || '').trim(),
      tech_stack: Array.isArray(payload.tech_stack) ? payload.tech_stack : [],
      featured: Boolean(payload.featured),
      start_date: String(payload.start_date || ''),
      due_date: String(payload.due_date || ''),
      created_at: stamp,
      updated_at: stamp,
      total_tasks: 0,
      done_tasks: 0,
      logged_minutes: 0,
    };
    state.projects.unshift(proj);
    pushActivity(state, 'created_project', 'project', id, `Created project "${title}"`);
    saveState(state);
    return proj;
  },

  updateProject(id: number, payload: Partial<Project>): Project {
    const state = loadState();
    const idx = state.projects.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error('Project not found.');
    const updated: Project = {
      ...state.projects[idx],
      ...payload,
      id,
      updated_at: nowSql(),
    };
    state.projects[idx] = updated;
    pushActivity(state, 'updated_project', 'project', id, `Updated project "${updated.title}"`);
    saveState(state);
    return hydrateProject(state, updated);
  },

  deleteProject(id: number): { deleted: boolean; id: number } {
    const state = loadState();
    const existing = state.projects.find((p) => p.id === id);
    state.projects = state.projects.filter((p) => p.id !== id);
    state.tasks = state.tasks.filter((t) => t.project_id !== id);
    state.notes = state.notes.map((n) => (n.project_id === id ? { ...n, project_id: null } : n));
    if (existing) {
      pushActivity(state, 'deleted_project', 'project', id, `Deleted project "${existing.title}"`);
    }
    saveState(state);
    return { deleted: true, id };
  },

  listTasks(params?: { project_id?: number | 'inbox'; status?: string; q?: string }): Task[] {
    const state = loadState();
    return state.tasks
      .filter((t) => {
        if (params?.project_id === 'inbox' && t.project_id !== null) return false;
        if (typeof params?.project_id === 'number' && t.project_id !== params.project_id) return false;
        if (params?.status && t.status !== params.status) return false;
        if (params?.q && !`${t.title} ${t.description}`.toLowerCase().includes(params.q.toLowerCase())) return false;
        return true;
      })
      .map((t) => hydrateTask(state, t));
  },

  createTask(payload: Partial<Task>): Task {
    const state = loadState();
    const title = String(payload.title || '').trim();
    if (!title) throw new Error('Task title is required.');
    const id = state.nextId++;
    const stamp = nowSql();
    const task: Task = {
      id,
      project_id: payload.project_id ?? null,
      title,
      description: String(payload.description || '').trim(),
      status: (payload.status as TaskStatus) || 'todo',
      priority: (payload.priority as Priority) || 'medium',
      due_date: String(payload.due_date || ''),
      estimate_minutes: Number(payload.estimate_minutes || 0),
      logged_minutes: 0,
      created_at: stamp,
      updated_at: stamp,
    };
    state.tasks.unshift(task);
    pushActivity(state, 'created_task', 'task', id, `Added task "${title}"`);
    saveState(state);
    return hydrateTask(state, task);
  },

  updateTask(id: number, payload: Partial<Task>): Task {
    const state = loadState();
    const idx = state.tasks.findIndex((t) => t.id === id);
    if (idx === -1) throw new Error('Task not found.');
    const prev = state.tasks[idx];
    const updated: Task = { ...prev, ...payload, id, updated_at: nowSql() };
    state.tasks[idx] = updated;
    if (updated.status === 'done' && prev.status !== 'done') {
      pushActivity(state, 'completed_task', 'task', id, `Completed task "${updated.title}"`);
    } else if (updated.status !== prev.status) {
      pushActivity(state, 'moved_task', 'task', id, `Moved "${updated.title}" to ${updated.status.replace('_', ' ')}`);
    }
    saveState(state);
    return hydrateTask(state, updated);
  },

  deleteTask(id: number): { deleted: boolean; id: number } {
    const state = loadState();
    const existing = state.tasks.find((t) => t.id === id);
    state.tasks = state.tasks.filter((t) => t.id !== id);
    if (existing) {
      pushActivity(state, 'deleted_task', 'task', id, `Deleted task "${existing.title}"`);
    }
    saveState(state);
    return { deleted: true, id };
  },

  listNotes(params?: { project_id?: number; tag?: string; q?: string }): Note[] {
    const state = loadState();
    return state.notes
      .filter((n) => {
        if (typeof params?.project_id === 'number' && n.project_id !== params.project_id) return false;
        if (params?.tag && !n.tags.includes(params.tag)) return false;
        if (params?.q && !`${n.title} ${n.content} ${n.tags.join(' ')}`.toLowerCase().includes(params.q.toLowerCase())) return false;
        return true;
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.id - a.id)
      .map((n) => hydrateNote(state, n));
  },

  createNote(payload: Partial<Note>): Note {
    const state = loadState();
    const title = String(payload.title || '').trim();
    if (!title) throw new Error('Note title is required.');
    const id = state.nextId++;
    const stamp = nowSql();
    const note: Note = {
      id,
      project_id: payload.project_id ?? null,
      title,
      content: String(payload.content || ''),
      tags: Array.isArray(payload.tags) ? payload.tags : [],
      pinned: Boolean(payload.pinned),
      created_at: stamp,
      updated_at: stamp,
    };
    state.notes.unshift(note);
    pushActivity(state, 'created_note', 'note', id, `Created note "${title}"`);
    saveState(state);
    return hydrateNote(state, note);
  },

  updateNote(id: number, payload: Partial<Note>): Note {
    const state = loadState();
    const idx = state.notes.findIndex((n) => n.id === id);
    if (idx === -1) throw new Error('Note not found.');
    const updated: Note = { ...state.notes[idx], ...payload, id, updated_at: nowSql() };
    state.notes[idx] = updated;
    saveState(state);
    return hydrateNote(state, updated);
  },

  deleteNote(id: number): { deleted: boolean; id: number } {
    const state = loadState();
    const existing = state.notes.find((n) => n.id === id);
    state.notes = state.notes.filter((n) => n.id !== id);
    if (existing) {
      pushActivity(state, 'deleted_note', 'note', id, `Deleted note "${existing.title}"`);
    }
    saveState(state);
    return { deleted: true, id };
  },

  createTimeLog(payload: {
    task_id?: number | null;
    project_id?: number | null;
    label: string;
    duration_seconds: number;
    started_at?: string;
    ended_at?: string;
  }): TimeLog {
    const state = loadState();
    const id = state.nextId++;
    const log: TimeLog = {
      id,
      task_id: payload.task_id ?? null,
      project_id: payload.project_id ?? null,
      label: payload.label || 'Focus session',
      duration_seconds: payload.duration_seconds,
      started_at: payload.started_at || nowIso(),
      ended_at: payload.ended_at || nowIso(),
    };
    state.time_logs.unshift(log);
    if (log.task_id) {
      const task = state.tasks.find((t) => t.id === log.task_id);
      if (task) {
        task.logged_minutes += Math.max(1, Math.round(log.duration_seconds / 60));
      }
    }
    const mins = Math.max(1, Math.round(log.duration_seconds / 60));
    pushActivity(state, 'logged_focus', 'time_log', id, `Logged ${mins} min on "${log.label}"`);
    saveState(state);
    return log;
  },

  deleteTimeLog(id: number): { deleted: boolean; id: number } {
    const state = loadState();
    state.time_logs = state.time_logs.filter((l) => l.id !== id);
    saveState(state);
    return { deleted: true, id };
  },

  getProfile(): Profile {
    return loadState().profile;
  },

  updateProfile(payload: Partial<Profile>): Profile {
    const state = loadState();
    state.profile = { ...state.profile, ...payload, updated_at: nowSql() };
    pushActivity(state, 'updated_profile', 'profile', 1, 'Updated portfolio profile details');
    saveState(state);
    return state.profile;
  },

  exportBackupObject() {
    const state = loadState();
    return {
      schema_version: 1,
      exported_at: nowIso(),
      profile: state.profile,
      projects: state.projects,
      tasks: state.tasks,
      notes: state.notes,
      time_logs: state.time_logs,
    };
  },

  importBackup(payload: unknown): { imported: boolean; projects: number; tasks: number } {
    if (!payload || typeof payload !== 'object') {
      throw new Error('Invalid backup JSON.');
    }
    const data = payload as Partial<LocalDbState>;
    if (!Array.isArray(data.projects) || !Array.isArray(data.tasks)) {
      throw new Error('Backup JSON must include projects and tasks arrays.');
    }
    const next = defaultState();
    next.profile = { ...next.profile, ...(data.profile || {}) };
    next.projects = data.projects;
    next.tasks = data.tasks;
    next.notes = Array.isArray(data.notes) ? data.notes : [];
    next.time_logs = Array.isArray(data.time_logs) ? data.time_logs : [];
    const maxId = Math.max(
      0,
      ...next.projects.map((p) => p.id || 0),
      ...next.tasks.map((t) => t.id || 0),
      ...next.notes.map((n) => n.id || 0),
      ...next.time_logs.map((l) => l.id || 0)
    );
    next.nextId = maxId + 1;
    pushActivity(
      next,
      'imported_backup',
      'workspace',
      null,
      `Restored backup (${next.projects.length} projects, ${next.tasks.length} tasks)`
    );
    saveState(next);
    return { imported: true, projects: next.projects.length, tasks: next.tasks.length };
  },
};
