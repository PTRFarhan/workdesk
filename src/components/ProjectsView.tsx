import { useEffect, useState } from 'react';
import { api } from '../api';
import type { Priority, Project, ProjectStatus, Task, TaskStatus } from '../types';
import { IconClose } from './Icons';

interface ProjectsViewProps {
  projects: Project[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (message: string) => void;
}

const BOARD_COLUMNS: { status: TaskStatus; label: string }[] = [
  { status: 'todo', label: 'To Do' },
  { status: 'in_progress', label: 'In Progress' },
  { status: 'review', label: 'Review' },
  { status: 'done', label: 'Done' },
];

interface ProjectFormState {
  title: string;
  summary: string;
  category: string;
  status: ProjectStatus;
  priority: Priority;
  repo_url: string;
  live_url: string;
  tech_stack: string;
  featured: boolean;
  due_date: string;
}

const EMPTY_FORM: ProjectFormState = {
  title: '',
  summary: '',
  category: 'Engineering',
  status: 'active',
  priority: 'medium',
  repo_url: '',
  live_url: '',
  tech_stack: '',
  featured: false,
  due_date: '',
};

export function ProjectsView({ projects, loading, onRefresh, onNotify }: ProjectsViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [projectTasks, setProjectTasks] = useState<Task[]>([]);
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [taskViewMode, setTaskViewMode] = useState<'board' | 'list'>('board');

  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState<Priority>('medium');
  const [newTaskDue, setNewTaskDue] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [form, setForm] = useState<ProjectFormState>(EMPTY_FORM);
  const [savingProject, setSavingProject] = useState(false);

  const selectedProject = projects.find((p) => p.id === selectedProjectId) || null;

  useEffect(() => {
    if (selectedProjectId === null) return;
    let active = true;
    setLoadingTasks(true);
    api
      .listTasks({ project_id: selectedProjectId })
      .then((rows) => {
        if (active) setProjectTasks(rows);
      })
      .catch((err) => {
        if (active) onNotify(err instanceof Error ? err.message : 'Failed to load tasks.');
      })
      .finally(() => {
        if (active) setLoadingTasks(false);
      });
    return () => {
      active = false;
    };
  }, [selectedProjectId, projects]);

  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalOpen]);

  const filteredProjects = projects.filter((project) => {
    if (statusFilter !== 'all' && project.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${project.title} ${project.summary} ${project.category} ${project.tech_stack.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  function openCreateModal() {
    setEditingProject(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEditModal(project: Project) {
    setEditingProject(project);
    setForm({
      title: project.title,
      summary: project.summary,
      category: project.category,
      status: project.status,
      priority: project.priority,
      repo_url: project.repo_url,
      live_url: project.live_url,
      tech_stack: project.tech_stack.join(', '),
      featured: project.featured,
      due_date: project.due_date,
    });
    setModalOpen(true);
  }

  async function handleSaveProject(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSavingProject(true);
    try {
      const payload = {
        ...form,
        title: form.title.trim(),
        tech_stack: form.tech_stack
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };
      if (editingProject) {
        await api.updateProject(editingProject.id, payload);
        onNotify(`Updated "${payload.title}".`);
      } else {
        const created = await api.createProject(payload);
        setSelectedProjectId(created.id);
        onNotify(`Created project "${payload.title}".`);
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save project.');
    } finally {
      setSavingProject(false);
    }
  }

  async function handleDeleteProject(project: Project) {
    if (!window.confirm(`Delete project "${project.title}" and all of its tasks?`)) return;
    try {
      await api.deleteProject(project.id);
      if (selectedProjectId === project.id) setSelectedProjectId(null);
      await onRefresh();
      onNotify(`Deleted "${project.title}".`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete project.');
    }
  }

  async function toggleFeatured(project: Project) {
    try {
      await api.updateProject(project.id, { featured: !project.featured });
      await onRefresh();
      onNotify(
        !project.featured
          ? `Added "${project.title}" to Portfolio.`
          : `Removed "${project.title}" from Portfolio.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update portfolio flag.');
    }
  }

  async function handleAddTask(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedProject || !newTaskTitle.trim()) return;
    try {
      await api.createTask({
        project_id: selectedProject.id,
        title: newTaskTitle.trim(),
        priority: newTaskPriority,
        due_date: newTaskDue,
        status: 'todo',
      });
      setNewTaskTitle('');
      setNewTaskDue('');
      const rows = await api.listTasks({ project_id: selectedProject.id });
      setProjectTasks(rows);
      await onRefresh();
      onNotify('Task added to project.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to add task.');
    }
  }

  async function moveTask(task: Task, status: TaskStatus) {
    if (task.status === status) return;
    try {
      await api.updateTask(task.id, { status });
      if (selectedProject) {
        setProjectTasks(await api.listTasks({ project_id: selectedProject.id }));
      }
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to move task.');
    }
  }

  async function deleteTask(task: Task) {
    try {
      await api.deleteTask(task.id);
      if (selectedProject) {
        setProjectTasks(await api.listTasks({ project_id: selectedProject.id }));
      }
      await onRefresh();
      onNotify(`Deleted task "${task.title}".`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete task.');
    }
  }

  return (
    <div>
      {selectedProject ? (
        <div>
          <header className="page-header">
            <div>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                style={{ marginBottom: 8, paddingLeft: 0 }}
                onClick={() => setSelectedProjectId(null)}
              >
                &larr; All Projects
              </button>
              <h1 className="page-title">{selectedProject.title}</h1>
              <p className="page-subtitle">
                {selectedProject.summary || 'No project summary written yet.'}
              </p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button
                type="button"
                className={`btn ${selectedProject.featured ? 'btn-primary' : ''}`}
                onClick={() => toggleFeatured(selectedProject)}
              >
                {selectedProject.featured ? 'Featured on Portfolio' : 'Feature on Portfolio'}
              </button>
              <button type="button" className="btn" onClick={() => openEditModal(selectedProject)}>
                Edit Project
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => handleDeleteProject(selectedProject)}
              >
                Delete
              </button>
            </div>
          </header>

          <div className="summary-strip">
            <div className="summary-item">
              <span className="summary-label">Status</span>
              <span className={`status-tag is-${selectedProject.status}`}>{selectedProject.status}</span>
            </div>
            <div className="summary-item">
              <span className="summary-label">Progress</span>
              <span className="summary-value">
                {selectedProject.done_tasks}/{selectedProject.total_tasks} tasks
              </span>
            </div>
            <div className="summary-item">
              <span className="summary-label">Logged Time</span>
              <span className="summary-value">{selectedProject.logged_minutes}m</span>
            </div>
            {selectedProject.due_date && (
              <div className="summary-item">
                <span className="summary-label">Target Date</span>
                <span className="summary-value">{selectedProject.due_date}</span>
              </div>
            )}
          </div>

          <form className="quick-add-form" onSubmit={handleAddTask}>
            <div className="field">
              <label htmlFor="proj-task-title" className="sr-only">
                New project task
              </label>
              <input
                id="proj-task-title"
                className="input"
                type="text"
                placeholder="Add a task to this project..."
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="proj-task-due" className="sr-only">
                Due date
              </label>
              <input
                id="proj-task-due"
                className="input"
                type="date"
                value={newTaskDue}
                onChange={(e) => setNewTaskDue(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="proj-task-priority" className="sr-only">
                Priority
              </label>
              <select
                id="proj-task-priority"
                className="select"
                value={newTaskPriority}
                onChange={(e) => setNewTaskPriority(e.target.value as Priority)}
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
            <button type="submit" className="btn btn-primary">
              Add Task
            </button>
          </form>

          <div className="toolbar" style={{ justifyContent: 'space-between' }}>
            <h2 className="section-heading" style={{ margin: 0 }}>
              Project Tasks
            </h2>
            <div role="group" aria-label="Task view mode" style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className={`btn btn-sm ${taskViewMode === 'board' ? 'btn-primary' : ''}`}
                onClick={() => setTaskViewMode('board')}
              >
                Board
              </button>
              <button
                type="button"
                className={`btn btn-sm ${taskViewMode === 'list' ? 'btn-primary' : ''}`}
                onClick={() => setTaskViewMode('list')}
              >
                List
              </button>
            </div>
          </div>

          {loadingTasks ? (
            <div className="panel">Loading project tasks...</div>
          ) : projectTasks.length === 0 ? (
            <div className="empty-state">
              <h3>No tasks in this project yet</h3>
              <p>Use the form above to add milestones, bugs, or deliverables for this project.</p>
            </div>
          ) : taskViewMode === 'board' ? (
            <div className="kanban-grid">
              {BOARD_COLUMNS.map((col) => {
                const colTasks = projectTasks.filter((t) => t.status === col.status);
                return (
                  <div key={col.status} className="kanban-col">
                    <div className="kanban-col-header">
                      <span>{col.label}</span>
                      <span className="mono">{colTasks.length}</span>
                    </div>
                    {colTasks.map((task) => (
                      <article key={task.id} className="kanban-card">
                        <div style={{ fontWeight: 500 }}>{task.title}</div>
                        <div className="task-meta">
                          <span className={`status-tag is-${task.priority}`}>{task.priority}</span>
                          {task.due_date && <span className="mono">{task.due_date}</span>}
                        </div>
                        <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                          <label htmlFor={`move-${task.id}`} className="sr-only">
                            Status for {task.title}
                          </label>
                          <select
                            id={`move-${task.id}`}
                            className="select"
                            style={{ minHeight: 32, padding: '2px 8px', fontSize: '0.82rem' }}
                            value={task.status}
                            onChange={(e) => moveTask(task, e.target.value as TaskStatus)}
                          >
                            {BOARD_COLUMNS.map((opt) => (
                              <option key={opt.status} value={opt.status}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => deleteTask(task)}
                            aria-label={`Delete task "${task.title}"`}
                          >
                            Delete
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                );
              })}
            </div>
          ) : (
            <ul className="task-list">
              {projectTasks.map((task) => (
                <li key={task.id} className="task-row">
                  <input
                    type="checkbox"
                    className="task-check"
                    checked={task.status === 'done'}
                    onChange={() => moveTask(task, task.status === 'done' ? 'todo' : 'done')}
                    aria-label={`Toggle "${task.title}" done`}
                  />
                  <div>
                    <div className={`task-title ${task.status === 'done' ? 'is-done' : ''}`}>
                      {task.title}
                    </div>
                    <div className="task-meta">
                      <span className={`status-tag is-${task.status}`}>
                        {task.status.replace('_', ' ')}
                      </span>
                      <span className={`status-tag is-${task.priority}`}>{task.priority}</span>
                      {task.due_date && <span className="mono">{task.due_date}</span>}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={() => deleteTask(task)}
                  >
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div>
          <header className="page-header">
            <div>
              <h1 className="page-title">Projects</h1>
              <p className="page-subtitle">
                Track active builds, manage Kanban boards, and pick projects to showcase in your
                portfolio.
              </p>
            </div>
            <button type="button" className="btn btn-primary" onClick={openCreateModal}>
              New Project
            </button>
          </header>

          <div className="toolbar">
            <div className="field search-input">
              <label htmlFor="project-search" className="sr-only">
                Search projects
              </label>
              <input
                id="project-search"
                className="input"
                type="search"
                placeholder="Search projects by title, stack, or category..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="field" style={{ minWidth: 160 }}>
              <label htmlFor="project-status-filter" className="sr-only">
                Filter by status
              </label>
              <select
                id="project-status-filter"
                className="select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">All statuses</option>
                <option value="planning">Planning</option>
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="completed">Completed</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          {loading && projects.length === 0 ? (
            <div className="panel">Loading projects from local database...</div>
          ) : filteredProjects.length === 0 ? (
            <div className="empty-state">
              <h3>{projects.length === 0 ? 'No projects created yet' : 'No matching projects'}</h3>
              <p>
                {projects.length === 0
                  ? 'Start by creating your first project. You can track tasks on a Kanban board and feature finished projects in your exported portfolio.'
                  : 'Try clearing your search query or switching the status filter.'}
              </p>
              {projects.length === 0 && (
                <button type="button" className="btn btn-primary" onClick={openCreateModal}>
                  Create First Project
                </button>
              )}
            </div>
          ) : (
            <div className="projects-list">
              {filteredProjects.map((project) => {
                const pct =
                  project.total_tasks > 0
                    ? Math.round((project.done_tasks / project.total_tasks) * 100)
                    : 0;
                return (
                  <article key={project.id} className="project-card">
                    <div className="project-card-top">
                      <div>
                        <span className="field-hint">{project.category}</span>
                        <h3>{project.title}</h3>
                      </div>
                      <span className={`status-tag is-${project.status}`}>{project.status}</span>
                    </div>

                    {project.summary && <p className="project-summary">{project.summary}</p>}

                    <div>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: '0.8rem',
                          marginBottom: 4,
                        }}
                      >
                        <span>Tasks</span>
                        <span className="mono">
                          {project.done_tasks}/{project.total_tasks} ({pct}%)
                        </span>
                      </div>
                      <div className="progress-track" aria-hidden="true">
                        <div className="progress-fill" style={{ width: `${pct}%` }} />
                      </div>
                    </div>

                    {project.tech_stack.length > 0 && (
                      <div className="tag-row">
                        {project.tech_stack.map((tech) => (
                          <span key={tech} className="tag-chip">
                            {tech}
                          </span>
                        ))}
                      </div>
                    )}

                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 8,
                        marginTop: 'auto',
                        paddingTop: 8,
                      }}
                    >
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => setSelectedProjectId(project.id)}
                      >
                        Open Board
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => toggleFeatured(project)}
                      >
                        {project.featured ? 'Unfeature' : 'Feature'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => openEditModal(project)}
                      >
                        Edit
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {modalOpen && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className="modal-card">
            <div className="modal-header">
              <h2 id="project-modal-title">{editingProject ? 'Edit Project' : 'New Project'}</h2>
              <button
                type="button"
                className="btn btn-icon btn-ghost"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
              >
                <IconClose />
              </button>
            </div>
            <form onSubmit={handleSaveProject}>
              <div className="form-grid">
                <div className="field full">
                  <label htmlFor="proj-title">Project Title</label>
                  <input
                    id="proj-title"
                    className="input"
                    type="text"
                    placeholder="e.g. 3-Phase Load Calculator"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    required
                  />
                </div>

                <div className="field">
                  <label htmlFor="proj-category">Category</label>
                  <input
                    id="proj-category"
                    className="input"
                    type="text"
                    placeholder="e.g. Electrical, Web App, Embedded"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                  />
                </div>

                <div className="field">
                  <label htmlFor="proj-status">Status</label>
                  <select
                    id="proj-status"
                    className="select"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as ProjectStatus })}
                  >
                    <option value="planning">Planning</option>
                    <option value="active">Active</option>
                    <option value="paused">Paused</option>
                    <option value="completed">Completed</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="proj-priority">Priority</label>
                  <select
                    id="proj-priority"
                    className="select"
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="proj-due">Target Due Date</label>
                  <input
                    id="proj-due"
                    className="input"
                    type="date"
                    value={form.due_date}
                    onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                  />
                </div>

                <div className="field full">
                  <label htmlFor="proj-summary">Summary</label>
                  <textarea
                    id="proj-summary"
                    className="textarea"
                    placeholder="Concise description of the goal, architecture, or outcome."
                    value={form.summary}
                    onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  />
                </div>

                <div className="field full">
                  <label htmlFor="proj-stack">Tech Stack / Tools (comma-separated)</label>
                  <input
                    id="proj-stack"
                    className="input"
                    type="text"
                    placeholder="TypeScript, SQLite, KiCad, ESP32"
                    value={form.tech_stack}
                    onChange={(e) => setForm({ ...form, tech_stack: e.target.value })}
                  />
                </div>

                <div className="field">
                  <label htmlFor="proj-repo">Repository URL</label>
                  <input
                    id="proj-repo"
                    className="input"
                    type="url"
                    placeholder="https://github.com/username/repo"
                    value={form.repo_url}
                    onChange={(e) => setForm({ ...form, repo_url: e.target.value })}
                  />
                </div>

                <div className="field">
                  <label htmlFor="proj-live">Live / Demo URL</label>
                  <input
                    id="proj-live"
                    className="input"
                    type="url"
                    placeholder="https://example.com"
                    value={form.live_url}
                    onChange={(e) => setForm({ ...form, live_url: e.target.value })}
                  />
                </div>

                <div className="field full">
                  <label
                    htmlFor="proj-featured"
                    style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 500 }}
                  >
                    <input
                      id="proj-featured"
                      type="checkbox"
                      checked={form.featured}
                      onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                    />
                    Feature this project on my Portfolio page
                  </label>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingProject}>
                  {savingProject ? 'Saving...' : editingProject ? 'Save Changes' : 'Create Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
