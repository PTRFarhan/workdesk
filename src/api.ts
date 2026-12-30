import { buildStandalonePortfolioHtml, localStore } from './localStore';
import type { Note, OverviewResponse, Profile, Project, Task, TimeLog } from './types';

let storageMode: 'unknown' | 'server' | 'browser' = 'unknown';
let modeCheckPromise: Promise<'server' | 'browser'> | null = null;

async function detectMode(): Promise<'server' | 'browser'> {
  if (storageMode !== 'unknown') return storageMode;
  if (!modeCheckPromise) {
    modeCheckPromise = fetch('/api/health')
      .then((res) => {
        const ct = res.headers.get('content-type') || '';
        storageMode = res.ok && ct.includes('application/json') ? 'server' : 'browser';
        return storageMode;
      })
      .catch(() => {
        storageMode = 'browser';
        return storageMode;
      });
  }
  return modeCheckPromise;
}

export function getStorageMode(): 'unknown' | 'server' | 'browser' {
  return storageMode;
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
    ...init,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) message = String(data.error);
    } catch {
      // keep status message
    }
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

export const api = {
  async getOverview(): Promise<OverviewResponse> {
    if ((await detectMode()) === 'browser') return localStore.getOverview();
    return request<OverviewResponse>('/api/overview');
  },

  async listProjects(params?: { status?: string; q?: string; featured?: boolean }): Promise<Project[]> {
    if ((await detectMode()) === 'browser') return localStore.listProjects(params);
    const search = new URLSearchParams();
    if (params?.status) search.set('status', params.status);
    if (params?.q) search.set('q', params.q);
    if (params?.featured) search.set('featured', '1');
    const qs = search.toString();
    return request<Project[]>(`/api/projects${qs ? `?${qs}` : ''}`);
  },
  async createProject(payload: Partial<Project>): Promise<Project> {
    if ((await detectMode()) === 'browser') return localStore.createProject(payload);
    return request<Project>('/api/projects', { method: 'POST', body: JSON.stringify(payload) });
  },
  async updateProject(id: number, payload: Partial<Project>): Promise<Project> {
    if ((await detectMode()) === 'browser') return localStore.updateProject(id, payload);
    return request<Project>(`/api/projects/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },
  async deleteProject(id: number): Promise<{ deleted: boolean; id: number }> {
    if ((await detectMode()) === 'browser') return localStore.deleteProject(id);
    return request<{ deleted: boolean; id: number }>(`/api/projects/${id}`, { method: 'DELETE' });
  },

  async listTasks(params?: { project_id?: number | 'inbox'; status?: string; q?: string }): Promise<Task[]> {
    if ((await detectMode()) === 'browser') return localStore.listTasks(params);
    const search = new URLSearchParams();
    if (params?.project_id !== undefined) search.set('project_id', String(params.project_id));
    if (params?.status) search.set('status', params.status);
    if (params?.q) search.set('q', params.q);
    const qs = search.toString();
    return request<Task[]>(`/api/tasks${qs ? `?${qs}` : ''}`);
  },
  async createTask(payload: Partial<Task>): Promise<Task> {
    if ((await detectMode()) === 'browser') return localStore.createTask(payload);
    return request<Task>('/api/tasks', { method: 'POST', body: JSON.stringify(payload) });
  },
  async updateTask(id: number, payload: Partial<Task>): Promise<Task> {
    if ((await detectMode()) === 'browser') return localStore.updateTask(id, payload);
    return request<Task>(`/api/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },
  async deleteTask(id: number): Promise<{ deleted: boolean; id: number }> {
    if ((await detectMode()) === 'browser') return localStore.deleteTask(id);
    return request<{ deleted: boolean; id: number }>(`/api/tasks/${id}`, { method: 'DELETE' });
  },

  async listNotes(params?: { project_id?: number; tag?: string; q?: string }): Promise<Note[]> {
    if ((await detectMode()) === 'browser') return localStore.listNotes(params);
    const search = new URLSearchParams();
    if (params?.project_id !== undefined) search.set('project_id', String(params.project_id));
    if (params?.tag) search.set('tag', params.tag);
    if (params?.q) search.set('q', params.q);
    const qs = search.toString();
    return request<Note[]>(`/api/notes${qs ? `?${qs}` : ''}`);
  },
  async createNote(payload: Partial<Note>): Promise<Note> {
    if ((await detectMode()) === 'browser') return localStore.createNote(payload);
    return request<Note>('/api/notes', { method: 'POST', body: JSON.stringify(payload) });
  },
  async updateNote(id: number, payload: Partial<Note>): Promise<Note> {
    if ((await detectMode()) === 'browser') return localStore.updateNote(id, payload);
    return request<Note>(`/api/notes/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },
  async deleteNote(id: number): Promise<{ deleted: boolean; id: number }> {
    if ((await detectMode()) === 'browser') return localStore.deleteNote(id);
    return request<{ deleted: boolean; id: number }>(`/api/notes/${id}`, { method: 'DELETE' });
  },

  async createTimeLog(payload: {
    task_id?: number | null;
    project_id?: number | null;
    label: string;
    duration_seconds: number;
    started_at?: string;
    ended_at?: string;
  }): Promise<TimeLog> {
    if ((await detectMode()) === 'browser') return localStore.createTimeLog(payload);
    return request<TimeLog>('/api/time-logs', { method: 'POST', body: JSON.stringify(payload) });
  },
  async deleteTimeLog(id: number): Promise<{ deleted: boolean; id: number }> {
    if ((await detectMode()) === 'browser') return localStore.deleteTimeLog(id);
    return request<{ deleted: boolean; id: number }>(`/api/time-logs/${id}`, { method: 'DELETE' });
  },

  async getProfile(): Promise<Profile> {
    if ((await detectMode()) === 'browser') return localStore.getProfile();
    return request<Profile>('/api/profile');
  },
  async updateProfile(payload: Partial<Profile>): Promise<Profile> {
    if ((await detectMode()) === 'browser') return localStore.updateProfile(payload);
    return request<Profile>('/api/profile', { method: 'PUT', body: JSON.stringify(payload) });
  },

  async importBackup(payload: unknown): Promise<{ imported: boolean; projects: number; tasks: number }> {
    if ((await detectMode()) === 'browser') return localStore.importBackup(payload);
    return request<{ imported: boolean; projects: number; tasks: number }>('/api/backup/import', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async downloadPortfolioHtml(): Promise<void> {
    if ((await detectMode()) === 'browser') {
      const profile = localStore.getProfile();
      const featured = localStore.listProjects({ featured: true });
      const html = buildStandalonePortfolioHtml(profile, featured);
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'portfolio.html';
      a.click();
      URL.revokeObjectURL(url);
      return;
    }
    window.location.href = '/api/portfolio/export-html';
  },

  async downloadBackupJson(): Promise<void> {
    if ((await detectMode()) === 'browser') {
      const payload = localStore.exportBackupObject();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'workdesk-backup.json';
      a.click();
      URL.revokeObjectURL(url);
      return;
    }
    window.location.href = '/api/backup';
  },
};
