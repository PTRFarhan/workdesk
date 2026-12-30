export type ProjectStatus = 'planning' | 'active' | 'paused' | 'completed' | 'archived';
export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done';
export type Priority = 'low' | 'medium' | 'high';

export interface Project {
  id: number;
  title: string;
  slug: string;
  summary: string;
  category: string;
  status: ProjectStatus;
  priority: Priority;
  repo_url: string;
  live_url: string;
  tech_stack: string[];
  featured: boolean;
  start_date: string;
  due_date: string;
  created_at: string;
  updated_at: string;
  total_tasks: number;
  done_tasks: number;
  logged_minutes: number;
}

export interface Task {
  id: number;
  project_id: number | null;
  project_title?: string | null;
  title: string;
  description: string;
  status: TaskStatus;
  priority: Priority;
  due_date: string;
  estimate_minutes: number;
  logged_minutes: number;
  created_at: string;
  updated_at: string;
}

export interface Note {
  id: number;
  project_id: number | null;
  project_title?: string | null;
  title: string;
  content: string;
  tags: string[];
  pinned: boolean;
  created_at: string;
  updated_at: string;
}

export interface TimeLog {
  id: number;
  task_id: number | null;
  project_id: number | null;
  task_title?: string | null;
  project_title?: string | null;
  label: string;
  duration_seconds: number;
  started_at: string;
  ended_at: string;
}

export interface Profile {
  display_name: string;
  headline: string;
  bio: string;
  location: string;
  email: string;
  github_url: string;
  linkedin_url: string;
  skills: string[];
  updated_at: string | null;
}

export interface ActivityEvent {
  id: number;
  action: string;
  entity_type: string;
  entity_id: number | null;
  summary: string;
  created_at: string;
}

export interface OverviewResponse {
  counts: {
    projects_total: number;
    projects_active: number;
    projects_featured: number;
    tasks_total: number;
    tasks_open: number;
    tasks_done: number;
    today_focus_seconds: number;
  };
  focus_queue: Task[];
  recent_activity: ActivityEvent[];
  recent_logs: TimeLog[];
}

export type NavSection = 'today' | 'projects' | 'notes' | 'portfolio' | 'data';
