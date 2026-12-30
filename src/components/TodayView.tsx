import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import type { OverviewResponse, Priority, Project, Task } from '../types';

interface TodayViewProps {
  overview: OverviewResponse | null;
  projects: Project[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (message: string) => void;
  onOpenProjects: () => void;
}

function formatDuration(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatMinutesLabel(totalSeconds: number): string {
  if (totalSeconds > 0 && totalSeconds < 60) return `${totalSeconds}s`;
  const mins = Math.round(totalSeconds / 60);
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export function TodayView({
  overview,
  projects,
  loading,
  onRefresh,
  onNotify,
  onOpenProjects,
}: TodayViewProps) {
  const [quickTitle, setQuickTitle] = useState('');
  const [quickProjectId, setQuickProjectId] = useState<string>('');
  const [quickPriority, setQuickPriority] = useState<Priority>('medium');
  const [submittingTask, setSubmittingTask] = useState(false);

  // Focus timer state
  const [timerMode, setTimerMode] = useState<'countdown' | 'stopwatch'>('countdown');
  const [presetMinutes, setPresetMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [focusTaskId, setFocusTaskId] = useState<string>('');
  const [focusLabel, setFocusLabel] = useState('');
  const [savingLog, setSavingLog] = useState(false);
  const startedAtRef = useRef<string | null>(null);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
      if (timerMode === 'countdown') {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            setRunning(false);
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, timerMode]);

  function selectPreset(minutes: number) {
    setRunning(false);
    setTimerMode('countdown');
    setPresetMinutes(minutes);
    setSecondsLeft(minutes * 60);
    setElapsedSeconds(0);
    startedAtRef.current = null;
  }

  function selectStopwatch() {
    setRunning(false);
    setTimerMode('stopwatch');
    setElapsedSeconds(0);
    startedAtRef.current = null;
  }

  function toggleTimer() {
    if (!running) {
      if (!startedAtRef.current) {
        startedAtRef.current = new Date().toISOString();
      }
      if (timerMode === 'countdown' && secondsLeft === 0) {
        setSecondsLeft(presetMinutes * 60);
        setElapsedSeconds(0);
      }
      setRunning(true);
    } else {
      setRunning(false);
    }
  }

  function resetTimer() {
    setRunning(false);
    setElapsedSeconds(0);
    setSecondsLeft(presetMinutes * 60);
    startedAtRef.current = null;
  }

  async function saveFocusSession() {
    const duration = elapsedSeconds > 0 ? elapsedSeconds : timerMode === 'countdown' ? presetMinutes * 60 : 0;
    if (duration <= 0) {
      onNotify('Run the timer first or choose a preset before logging.');
      return;
    }
    setSavingLog(true);
    try {
      const linkedTask = overview?.focus_queue.find((t) => String(t.id) === focusTaskId);
      const label =
        focusLabel.trim() ||
        linkedTask?.title ||
        (timerMode === 'countdown' ? `${presetMinutes}m focus block` : 'Focus session');

      await api.createTimeLog({
        task_id: linkedTask ? linkedTask.id : null,
        project_id: linkedTask ? linkedTask.project_id : null,
        label,
        duration_seconds: duration,
        started_at: startedAtRef.current || new Date(Date.now() - duration * 1000).toISOString(),
        ended_at: new Date().toISOString(),
      });
      resetTimer();
      setFocusLabel('');
      await onRefresh();
      onNotify(`Logged ${formatMinutesLabel(duration)} to local database.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save focus log.');
    } finally {
      setSavingLog(false);
    }
  }

  async function handleQuickAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    setSubmittingTask(true);
    try {
      await api.createTask({
        title: quickTitle.trim(),
        project_id: quickProjectId ? Number(quickProjectId) : null,
        priority: quickPriority,
        status: 'todo',
      });
      setQuickTitle('');
      await onRefresh();
      onNotify('Task added to your queue.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create task.');
    } finally {
      setSubmittingTask(false);
    }
  }

  async function toggleTaskDone(task: Task) {
    try {
      const nextStatus = task.status === 'done' ? 'todo' : 'done';
      await api.updateTask(task.id, { status: nextStatus });
      await onRefresh();
      onNotify(nextStatus === 'done' ? `Completed "${task.title}".` : `Reopened "${task.title}".`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update task.');
    }
  }

  async function cycleTaskStatus(task: Task) {
    const order: Task['status'][] = ['todo', 'in_progress', 'review', 'done'];
    const next = order[(order.indexOf(task.status) + 1) % order.length];
    try {
      await api.updateTask(task.id, { status: next });
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update task status.');
    }
  }

  async function removeTask(task: Task) {
    try {
      await api.deleteTask(task.id);
      await onRefresh();
      onNotify(`Deleted "${task.title}".`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete task.');
    }
  }

  async function removeTimeLog(id: number) {
    try {
      await api.deleteTimeLog(id);
      await onRefresh();
      onNotify('Removed time log entry.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete time log.');
    }
  }

  const counts = overview?.counts;
  const queue = overview?.focus_queue || [];
  const activity = overview?.recent_activity || [];
  const logs = overview?.recent_logs || [];

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Today</h1>
          <p className="page-subtitle">
            Pick your next task, run a focus block, and keep your local workspace moving.
          </p>
        </div>
        <button type="button" className="btn" onClick={onOpenProjects}>
          Manage Projects
        </button>
      </header>

      {counts && (
        <section className="summary-strip" aria-label="Workspace totals">
          <div className="summary-item">
            <span className="summary-label">Open tasks</span>
            <span className="summary-value">{counts.tasks_open}</span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Completed tasks</span>
            <span className="summary-value">{counts.tasks_done}</span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Active projects</span>
            <span className="summary-value">
              {counts.projects_active}/{counts.projects_total}
            </span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Focused today</span>
            <span className="summary-value">{formatMinutesLabel(counts.today_focus_seconds)}</span>
          </div>
        </section>
      )}

      <div className="workbench-grid">
        <section aria-labelledby="queue-heading">
          <h2 id="queue-heading" className="section-heading">
            Priority Task Queue
          </h2>

          <form className="quick-add-form" onSubmit={handleQuickAdd}>
            <div className="field">
              <label htmlFor="quick-task-title" className="sr-only">
                Task title
              </label>
              <input
                id="quick-task-title"
                className="input"
                type="text"
                placeholder="Add a concrete task to work on..."
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="quick-task-project" className="sr-only">
                Project
              </label>
              <select
                id="quick-task-project"
                className="select"
                value={quickProjectId}
                onChange={(e) => setQuickProjectId(e.target.value)}
              >
                <option value="">Inbox (no project)</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="quick-task-priority" className="sr-only">
                Priority
              </label>
              <select
                id="quick-task-priority"
                className="select"
                value={quickPriority}
                onChange={(e) => setQuickPriority(e.target.value as Priority)}
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>

            <button type="submit" className="btn btn-primary" disabled={submittingTask}>
              {submittingTask ? 'Adding...' : 'Add Task'}
            </button>
          </form>

          {loading && !overview ? (
            <div className="panel">Loading your task queue from SQLite...</div>
          ) : queue.length === 0 ? (
            <div className="empty-state">
              <h3>Your focus queue is clear</h3>
              <p>
                Add a task above or create a project to break down milestones. Every task is saved
                locally in SQLite.
              </p>
              <button type="button" className="btn" onClick={onOpenProjects}>
                Create a Project
              </button>
            </div>
          ) : (
            <ul className="task-list">
              {queue.map((task) => (
                <li key={task.id} className="task-row">
                  <input
                    type="checkbox"
                    className="task-check"
                    checked={task.status === 'done'}
                    onChange={() => toggleTaskDone(task)}
                    aria-label={`Mark "${task.title}" as done`}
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
                      {task.project_title && <span>{task.project_title}</span>}
                      {task.due_date && <span className="mono">Due {task.due_date}</span>}
                      {task.logged_minutes > 0 && (
                        <span className="mono">{task.logged_minutes}m logged</span>
                      )}
                    </div>
                  </div>
                  <div className="task-actions">
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => cycleTaskStatus(task)}
                      title="Advance task status"
                    >
                      Advance
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => removeTask(task)}
                      aria-label={`Delete task "${task.title}"`}
                    >
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div style={{ marginTop: 28 }}>
            <h2 className="section-heading">Recent Workspace Activity</h2>
            {activity.length === 0 ? (
              <p className="field-hint">
                No recorded actions yet. Creating projects, completing tasks, or logging focus time
                appears here automatically.
              </p>
            ) : (
              <ul className="activity-list">
                {activity.slice(0, 10).map((item) => (
                  <li key={item.id} className="activity-item">
                    <span>{item.summary}</span>
                    <span className="activity-time">{item.created_at.slice(0, 16)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <aside aria-labelledby="timer-heading" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="panel">
            <h2 id="timer-heading" className="section-heading">
              Focus Timer
            </h2>
            <div className="timer-presets" role="group" aria-label="Timer presets">
              <button
                type="button"
                className={`btn btn-sm ${timerMode === 'countdown' && presetMinutes === 25 ? 'btn-primary' : ''}`}
                onClick={() => selectPreset(25)}
              >
                25m
              </button>
              <button
                type="button"
                className={`btn btn-sm ${timerMode === 'countdown' && presetMinutes === 50 ? 'btn-primary' : ''}`}
                onClick={() => selectPreset(50)}
              >
                50m
              </button>
              <button
                type="button"
                className={`btn btn-sm ${timerMode === 'stopwatch' ? 'btn-primary' : ''}`}
                onClick={selectStopwatch}
              >
                Stopwatch
              </button>
            </div>

            <div className="timer-display" aria-live="off">
              {timerMode === 'countdown' ? formatDuration(secondsLeft) : formatDuration(elapsedSeconds)}
            </div>

            <div className="field" style={{ marginBottom: 10 }}>
              <label htmlFor="focus-task-select">Link to task (optional)</label>
              <select
                id="focus-task-select"
                className="select"
                value={focusTaskId}
                onChange={(e) => setFocusTaskId(e.target.value)}
              >
                <option value="">Unlinked session</option>
                {queue.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="focus-label-input">Session note</label>
              <input
                id="focus-label-input"
                className="input"
                type="text"
                placeholder="What are you focusing on?"
                value={focusLabel}
                onChange={(e) => setFocusLabel(e.target.value)}
              />
            </div>

            <div className="timer-controls">
              <button type="button" className="btn btn-primary" onClick={toggleTimer}>
                {running ? 'Pause' : elapsedSeconds > 0 ? 'Resume' : 'Start'}
              </button>
              <button type="button" className="btn" onClick={resetTimer}>
                Reset
              </button>
              <button
                type="button"
                className="btn"
                onClick={saveFocusSession}
                disabled={savingLog}
              >
                {savingLog ? 'Saving...' : 'Log Session'}
              </button>
            </div>
          </div>

          <div className="panel">
            <h2 className="section-heading">Recent Focus Logs</h2>
            {logs.length === 0 ? (
              <p className="field-hint">
                No focus sessions logged yet. Start the timer and click Log Session when finished.
              </p>
            ) : (
              <ul className="activity-list">
                {logs.slice(0, 6).map((log) => (
                  <li key={log.id} className="activity-item" style={{ alignItems: 'center' }}>
                    <div>
                      <div>{log.label}</div>
                      <div className="field-hint mono">
                        {formatMinutesLabel(log.duration_seconds)}
                        {log.project_title ? ` / ${log.project_title}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      onClick={() => removeTimeLog(log.id)}
                      aria-label={`Remove focus log "${log.label}"`}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
