import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createDatabase, makeUniqueSlug, recordActivity, safeJsonArray } from './db.js';
import { renderPortfolioHtml } from './portfolioExport.js';

const PROJECT_STATUSES = new Set(['planning', 'active', 'paused', 'completed', 'archived']);
const TASK_STATUSES = new Set(['todo', 'in_progress', 'review', 'done']);
const PRIORITIES = new Set(['low', 'medium', 'high']);

function formatProject(row) {
  if (!row) return null;
  return {
    ...row,
    tech_stack: safeJsonArray(row.tech_stack),
    featured: Boolean(row.featured),
    total_tasks: Number(row.total_tasks || 0),
    done_tasks: Number(row.done_tasks || 0),
    logged_minutes: Number(row.logged_minutes || 0),
  };
}

function formatNote(row) {
  if (!row) return null;
  return {
    ...row,
    tags: safeJsonArray(row.tags),
    pinned: Boolean(row.pinned),
  };
}

function formatProfile(row) {
  return {
    display_name: row?.display_name || '',
    headline: row?.headline || '',
    bio: row?.bio || '',
    location: row?.location || '',
    email: row?.email || '',
    github_url: row?.github_url || '',
    linkedin_url: row?.linkedin_url || '',
    skills: safeJsonArray(row?.skills),
    updated_at: row?.updated_at || null,
  };
}

export function createApp({ dbPath, staticDir } = {}) {
  const db = createDatabase(dbPath);
  const app = express();

  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  app.get('/api/overview', (_req, res) => {
    const projectCounts = db
      .prepare(
        `SELECT
          COUNT(*) AS total,
          SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active,
          SUM(CASE WHEN featured = 1 THEN 1 ELSE 0 END) AS featured
        FROM projects`
      )
      .get();

    const taskCounts = db
      .prepare(
        `SELECT
          COUNT(*) AS total,
          SUM(CASE WHEN status != 'done' THEN 1 ELSE 0 END) AS open,
          SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END) AS done
        FROM tasks`
      )
      .get();

    const todayDate = new Date().toISOString().slice(0, 10);
    const todayFocus = db
      .prepare(
        `SELECT COALESCE(SUM(duration_seconds), 0) AS seconds
         FROM time_logs
         WHERE substr(started_at, 1, 10) = ?`
      )
      .get(todayDate);

    const focusQueue = db
      .prepare(
        `SELECT t.*, p.title AS project_title
         FROM tasks t
         LEFT JOIN projects p ON p.id = t.project_id
         WHERE t.status != 'done'
         ORDER BY
           CASE t.priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END,
           CASE WHEN t.due_date = '' THEN 1 ELSE 0 END,
           t.due_date ASC,
           t.updated_at DESC
         LIMIT 25`
      )
      .all();

    const recentActivity = db
      .prepare('SELECT * FROM activity_log ORDER BY id DESC LIMIT 20')
      .all();

    const recentLogs = db
      .prepare(
        `SELECT tl.*, t.title AS task_title, p.title AS project_title
         FROM time_logs tl
         LEFT JOIN tasks t ON t.id = tl.task_id
         LEFT JOIN projects p ON p.id = tl.project_id
         ORDER BY tl.id DESC
         LIMIT 15`
      )
      .all();

    res.json({
      counts: {
        projects_total: Number(projectCounts.total || 0),
        projects_active: Number(projectCounts.active || 0),
        projects_featured: Number(projectCounts.featured || 0),
        tasks_total: Number(taskCounts.total || 0),
        tasks_open: Number(taskCounts.open || 0),
        tasks_done: Number(taskCounts.done || 0),
        today_focus_seconds: Number(todayFocus.seconds || 0),
      },
      focus_queue: focusQueue,
      recent_activity: recentActivity,
      recent_logs: recentLogs,
    });
  });

  // --- Projects ---
  app.get('/api/projects', (req, res) => {
    const { status, category, q, featured } = req.query;
    const where = [];
    const params = [];

    if (status && PROJECT_STATUSES.has(String(status))) {
      where.push('p.status = ?');
      params.push(String(status));
    }
    if (category && String(category).trim()) {
      where.push('p.category = ?');
      params.push(String(category).trim());
    }
    if (featured === '1' || featured === 'true') {
      where.push('p.featured = 1');
    }
    if (q && String(q).trim()) {
      where.push('(p.title LIKE ? OR p.summary LIKE ? OR p.tech_stack LIKE ?)');
      const term = `%${String(q).trim()}%`;
      params.push(term, term, term);
    }

    const sql = `
      SELECT
        p.*,
        COUNT(t.id) AS total_tasks,
        SUM(CASE WHEN t.status = 'done' THEN 1 ELSE 0 END) AS done_tasks,
        COALESCE(SUM(t.logged_minutes), 0) AS logged_minutes
      FROM projects p
      LEFT JOIN tasks t ON t.project_id = p.id
      ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      GROUP BY p.id
      ORDER BY p.featured DESC, p.updated_at DESC, p.id DESC
    `;

    const rows = db.prepare(sql).all(...params);
    res.json(rows.map(formatProject));
  });

  app.get('/api/projects/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid project ID.' });
    }
    const row = db
      .prepare(
        `SELECT
          p.*,
          COUNT(t.id) AS total_tasks,
          SUM(CASE WHEN t.status = 'done' THEN 1 ELSE 0 END) AS done_tasks,
          COALESCE(SUM(t.logged_minutes), 0) AS logged_minutes
        FROM projects p
        LEFT JOIN tasks t ON t.project_id = p.id
        WHERE p.id = ?
        GROUP BY p.id`
      )
      .get(id);

    if (!row) {
      return res.status(404).json({ error: 'Project not found.' });
    }
    res.json(formatProject(row));
  });

  app.post('/api/projects', (req, res) => {
    const title = String(req.body?.title || '').trim();
    if (!title) {
      return res.status(400).json({ error: 'Project title is required.' });
    }

    const status = PROJECT_STATUSES.has(req.body?.status) ? req.body.status : 'active';
    const priority = PRIORITIES.has(req.body?.priority) ? req.body.priority : 'medium';
    const category = String(req.body?.category || 'General').trim() || 'General';
    const summary = String(req.body?.summary || '').trim();
    const repoUrl = String(req.body?.repo_url || '').trim();
    const liveUrl = String(req.body?.live_url || '').trim();
    const startDate = String(req.body?.start_date || '').trim();
    const dueDate = String(req.body?.due_date || '').trim();
    const featured = req.body?.featured ? 1 : 0;
    const techStack = JSON.stringify(safeJsonArray(req.body?.tech_stack));
    const slug = makeUniqueSlug(db, title);

    const result = db
      .prepare(
        `INSERT INTO projects
          (title, slug, summary, category, status, priority, repo_url, live_url, tech_stack, featured, start_date, due_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        title,
        slug,
        summary,
        category,
        status,
        priority,
        repoUrl,
        liveUrl,
        techStack,
        featured,
        startDate,
        dueDate
      );

    const id = Number(result.lastInsertRowid);
    recordActivity(db, {
      action: 'created_project',
      entityType: 'project',
      entityId: id,
      summary: `Created project "${title}"`,
    });

    const created = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
    res.status(201).json(formatProject(created));
  });

  app.patch('/api/projects/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid project ID.' });
    }
    const existing = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Project not found.' });
    }

    const title = req.body?.title !== undefined ? String(req.body.title).trim() : existing.title;
    if (!title) {
      return res.status(400).json({ error: 'Project title cannot be empty.' });
    }

    const slug = title !== existing.title ? makeUniqueSlug(db, title, id) : existing.slug;
    const summary =
      req.body?.summary !== undefined ? String(req.body.summary).trim() : existing.summary;
    const category =
      req.body?.category !== undefined
        ? String(req.body.category).trim() || 'General'
        : existing.category;
    const status =
      req.body?.status !== undefined && PROJECT_STATUSES.has(req.body.status)
        ? req.body.status
        : existing.status;
    const priority =
      req.body?.priority !== undefined && PRIORITIES.has(req.body.priority)
        ? req.body.priority
        : existing.priority;
    const repoUrl =
      req.body?.repo_url !== undefined ? String(req.body.repo_url).trim() : existing.repo_url;
    const liveUrl =
      req.body?.live_url !== undefined ? String(req.body.live_url).trim() : existing.live_url;
    const startDate =
      req.body?.start_date !== undefined ? String(req.body.start_date).trim() : existing.start_date;
    const dueDate =
      req.body?.due_date !== undefined ? String(req.body.due_date).trim() : existing.due_date;
    const featured =
      req.body?.featured !== undefined ? (req.body.featured ? 1 : 0) : existing.featured;
    const techStack =
      req.body?.tech_stack !== undefined
        ? JSON.stringify(safeJsonArray(req.body.tech_stack))
        : existing.tech_stack;

    db.prepare(
      `UPDATE projects
       SET title = ?, slug = ?, summary = ?, category = ?, status = ?, priority = ?,
           repo_url = ?, live_url = ?, tech_stack = ?, featured = ?, start_date = ?, due_date = ?,
           updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      title,
      slug,
      summary,
      category,
      status,
      priority,
      repoUrl,
      liveUrl,
      techStack,
      featured,
      startDate,
      dueDate,
      id
    );

    recordActivity(db, {
      action: 'updated_project',
      entityType: 'project',
      entityId: id,
      summary: `Updated project "${title}"`,
    });

    const updated = db
      .prepare(
        `SELECT p.*,
          COUNT(t.id) AS total_tasks,
          SUM(CASE WHEN t.status = 'done' THEN 1 ELSE 0 END) AS done_tasks,
          COALESCE(SUM(t.logged_minutes), 0) AS logged_minutes
         FROM projects p
         LEFT JOIN tasks t ON t.project_id = p.id
         WHERE p.id = ?
         GROUP BY p.id`
      )
      .get(id);
    res.json(formatProject(updated));
  });

  app.delete('/api/projects/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid project ID.' });
    }
    const existing = db.prepare('SELECT id, title FROM projects WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Project not found.' });
    }
    db.prepare('DELETE FROM projects WHERE id = ?').run(id);
    recordActivity(db, {
      action: 'deleted_project',
      entityType: 'project',
      entityId: id,
      summary: `Deleted project "${existing.title}"`,
    });
    res.json({ deleted: true, id });
  });

  // --- Tasks ---
  app.get('/api/tasks', (req, res) => {
    const { project_id, status, priority, q } = req.query;
    const where = [];
    const params = [];

    if (project_id !== undefined && project_id !== '') {
      if (project_id === 'inbox') {
        where.push('t.project_id IS NULL');
      } else {
        const pid = Number(project_id);
        if (Number.isInteger(pid)) {
          where.push('t.project_id = ?');
          params.push(pid);
        }
      }
    }
    if (status && TASK_STATUSES.has(String(status))) {
      where.push('t.status = ?');
      params.push(String(status));
    }
    if (priority && PRIORITIES.has(String(priority))) {
      where.push('t.priority = ?');
      params.push(String(priority));
    }
    if (q && String(q).trim()) {
      where.push('(t.title LIKE ? OR t.description LIKE ?)');
      const term = `%${String(q).trim()}%`;
      params.push(term, term);
    }

    const sql = `
      SELECT t.*, p.title AS project_title
      FROM tasks t
      LEFT JOIN projects p ON p.id = t.project_id
      ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY
        CASE t.status WHEN 'in_progress' THEN 0 WHEN 'todo' THEN 1 WHEN 'review' THEN 2 ELSE 3 END,
        CASE t.priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END,
        t.id DESC
    `;

    res.json(db.prepare(sql).all(...params));
  });

  app.post('/api/tasks', (req, res) => {
    const title = String(req.body?.title || '').trim();
    if (!title) {
      return res.status(400).json({ error: 'Task title is required.' });
    }

    let projectId = null;
    if (req.body?.project_id !== undefined && req.body.project_id !== null && req.body.project_id !== '') {
      const pid = Number(req.body.project_id);
      if (!Number.isInteger(pid)) {
        return res.status(400).json({ error: 'Invalid project_id.' });
      }
      const proj = db.prepare('SELECT id FROM projects WHERE id = ?').get(pid);
      if (!proj) {
        return res.status(404).json({ error: 'Linked project not found.' });
      }
      projectId = pid;
    }

    const status = TASK_STATUSES.has(req.body?.status) ? req.body.status : 'todo';
    const priority = PRIORITIES.has(req.body?.priority) ? req.body.priority : 'medium';
    const description = String(req.body?.description || '').trim();
    const dueDate = String(req.body?.due_date || '').trim();
    const estimateMinutes = Math.max(0, Number.parseInt(req.body?.estimate_minutes ?? 0, 10) || 0);

    const result = db
      .prepare(
        `INSERT INTO tasks (project_id, title, description, status, priority, due_date, estimate_minutes)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(projectId, title, description, status, priority, dueDate, estimateMinutes);

    const id = Number(result.lastInsertRowid);
    recordActivity(db, {
      action: 'created_task',
      entityType: 'task',
      entityId: id,
      summary: `Added task "${title}"`,
    });

    const created = db
      .prepare(
        `SELECT t.*, p.title AS project_title
         FROM tasks t
         LEFT JOIN projects p ON p.id = t.project_id
         WHERE t.id = ?`
      )
      .get(id);
    res.status(201).json(created);
  });

  app.patch('/api/tasks/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid task ID.' });
    }
    const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Task not found.' });
    }

    const title = req.body?.title !== undefined ? String(req.body.title).trim() : existing.title;
    if (!title) {
      return res.status(400).json({ error: 'Task title cannot be empty.' });
    }

    let projectId = existing.project_id;
    if (req.body?.project_id !== undefined) {
      if (req.body.project_id === null || req.body.project_id === '') {
        projectId = null;
      } else {
        const pid = Number(req.body.project_id);
        if (!Number.isInteger(pid) || !db.prepare('SELECT id FROM projects WHERE id = ?').get(pid)) {
          return res.status(400).json({ error: 'Linked project not found.' });
        }
        projectId = pid;
      }
    }

    const description =
      req.body?.description !== undefined ? String(req.body.description).trim() : existing.description;
    const status =
      req.body?.status !== undefined && TASK_STATUSES.has(req.body.status)
        ? req.body.status
        : existing.status;
    const priority =
      req.body?.priority !== undefined && PRIORITIES.has(req.body.priority)
        ? req.body.priority
        : existing.priority;
    const dueDate =
      req.body?.due_date !== undefined ? String(req.body.due_date).trim() : existing.due_date;
    const estimateMinutes =
      req.body?.estimate_minutes !== undefined
        ? Math.max(0, Number.parseInt(req.body.estimate_minutes, 10) || 0)
        : existing.estimate_minutes;

    db.prepare(
      `UPDATE tasks
       SET project_id = ?, title = ?, description = ?, status = ?, priority = ?, due_date = ?,
           estimate_minutes = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(projectId, title, description, status, priority, dueDate, estimateMinutes, id);

    if (status === 'done' && existing.status !== 'done') {
      recordActivity(db, {
        action: 'completed_task',
        entityType: 'task',
        entityId: id,
        summary: `Completed task "${title}"`,
      });
    } else if (status !== existing.status) {
      recordActivity(db, {
        action: 'moved_task',
        entityType: 'task',
        entityId: id,
        summary: `Moved "${title}" to ${status.replace('_', ' ')}`,
      });
    }

    const updated = db
      .prepare(
        `SELECT t.*, p.title AS project_title
         FROM tasks t
         LEFT JOIN projects p ON p.id = t.project_id
         WHERE t.id = ?`
      )
      .get(id);
    res.json(updated);
  });

  app.delete('/api/tasks/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid task ID.' });
    }
    const existing = db.prepare('SELECT id, title FROM tasks WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Task not found.' });
    }
    db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
    recordActivity(db, {
      action: 'deleted_task',
      entityType: 'task',
      entityId: id,
      summary: `Deleted task "${existing.title}"`,
    });
    res.json({ deleted: true, id });
  });

  // --- Notes ---
  app.get('/api/notes', (req, res) => {
    const { project_id, tag, q } = req.query;
    const where = [];
    const params = [];

    if (project_id !== undefined && project_id !== '') {
      const pid = Number(project_id);
      if (Number.isInteger(pid)) {
        where.push('n.project_id = ?');
        params.push(pid);
      }
    }
    if (tag && String(tag).trim()) {
      where.push('n.tags LIKE ?');
      params.push(`%"${String(tag).trim()}"%`);
    }
    if (q && String(q).trim()) {
      where.push('(n.title LIKE ? OR n.content LIKE ? OR n.tags LIKE ?)');
      const term = `%${String(q).trim()}%`;
      params.push(term, term, term);
    }

    const rows = db
      .prepare(
        `SELECT n.*, p.title AS project_title
         FROM notes n
         LEFT JOIN projects p ON p.id = n.project_id
         ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
         ORDER BY n.pinned DESC, n.updated_at DESC, n.id DESC`
      )
      .all(...params);
    res.json(rows.map(formatNote));
  });

  app.post('/api/notes', (req, res) => {
    const title = String(req.body?.title || '').trim();
    if (!title) {
      return res.status(400).json({ error: 'Note title is required.' });
    }

    let projectId = null;
    if (req.body?.project_id !== undefined && req.body.project_id !== null && req.body.project_id !== '') {
      const pid = Number(req.body.project_id);
      if (Number.isInteger(pid) && db.prepare('SELECT id FROM projects WHERE id = ?').get(pid)) {
        projectId = pid;
      }
    }

    const content = String(req.body?.content || '');
    const tags = JSON.stringify(safeJsonArray(req.body?.tags));
    const pinned = req.body?.pinned ? 1 : 0;

    const result = db
      .prepare('INSERT INTO notes (project_id, title, content, tags, pinned) VALUES (?, ?, ?, ?, ?)')
      .run(projectId, title, content, tags, pinned);

    const id = Number(result.lastInsertRowid);
    recordActivity(db, {
      action: 'created_note',
      entityType: 'note',
      entityId: id,
      summary: `Created note "${title}"`,
    });

    const created = db
      .prepare(
        `SELECT n.*, p.title AS project_title
         FROM notes n
         LEFT JOIN projects p ON p.id = n.project_id
         WHERE n.id = ?`
      )
      .get(id);
    res.status(201).json(formatNote(created));
  });

  app.patch('/api/notes/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid note ID.' });
    }
    const existing = db.prepare('SELECT * FROM notes WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Note not found.' });
    }

    const title = req.body?.title !== undefined ? String(req.body.title).trim() : existing.title;
    if (!title) {
      return res.status(400).json({ error: 'Note title cannot be empty.' });
    }

    let projectId = existing.project_id;
    if (req.body?.project_id !== undefined) {
      if (req.body.project_id === null || req.body.project_id === '') {
        projectId = null;
      } else {
        const pid = Number(req.body.project_id);
        if (Number.isInteger(pid) && db.prepare('SELECT id FROM projects WHERE id = ?').get(pid)) {
          projectId = pid;
        }
      }
    }

    const content = req.body?.content !== undefined ? String(req.body.content) : existing.content;
    const tags =
      req.body?.tags !== undefined ? JSON.stringify(safeJsonArray(req.body.tags)) : existing.tags;
    const pinned = req.body?.pinned !== undefined ? (req.body.pinned ? 1 : 0) : existing.pinned;

    db.prepare(
      `UPDATE notes
       SET project_id = ?, title = ?, content = ?, tags = ?, pinned = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(projectId, title, content, tags, pinned, id);

    const updated = db
      .prepare(
        `SELECT n.*, p.title AS project_title
         FROM notes n
         LEFT JOIN projects p ON p.id = n.project_id
         WHERE n.id = ?`
      )
      .get(id);
    res.json(formatNote(updated));
  });

  app.delete('/api/notes/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid note ID.' });
    }
    const existing = db.prepare('SELECT id, title FROM notes WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Note not found.' });
    }
    db.prepare('DELETE FROM notes WHERE id = ?').run(id);
    recordActivity(db, {
      action: 'deleted_note',
      entityType: 'note',
      entityId: id,
      summary: `Deleted note "${existing.title}"`,
    });
    res.json({ deleted: true, id });
  });

  // --- Time Logs ---
  app.get('/api/time-logs', (_req, res) => {
    const rows = db
      .prepare(
        `SELECT tl.*, t.title AS task_title, p.title AS project_title
         FROM time_logs tl
         LEFT JOIN tasks t ON t.id = tl.task_id
         LEFT JOIN projects p ON p.id = tl.project_id
         ORDER BY tl.id DESC
         LIMIT 50`
      )
      .all();
    res.json(rows);
  });

  app.post('/api/time-logs', (req, res) => {
    const durationSeconds = Number.parseInt(req.body?.duration_seconds, 10);
    if (!Number.isInteger(durationSeconds) || durationSeconds <= 0) {
      return res.status(400).json({ error: 'duration_seconds must be a positive integer.' });
    }

    let taskId = null;
    let projectId = null;

    if (req.body?.task_id !== undefined && req.body.task_id !== null && req.body.task_id !== '') {
      const tid = Number(req.body.task_id);
      const task = Number.isInteger(tid)
        ? db.prepare('SELECT id, project_id, title FROM tasks WHERE id = ?').get(tid)
        : null;
      if (task) {
        taskId = task.id;
        projectId = task.project_id;
      }
    }

    if (projectId === null && req.body?.project_id !== undefined && req.body.project_id !== null && req.body.project_id !== '') {
      const pid = Number(req.body.project_id);
      if (Number.isInteger(pid) && db.prepare('SELECT id FROM projects WHERE id = ?').get(pid)) {
        projectId = pid;
      }
    }

    const label = String(req.body?.label || 'Focus session').trim() || 'Focus session';
    const endedAt = req.body?.ended_at ? String(req.body.ended_at) : new Date().toISOString();
    const startedAt = req.body?.started_at
      ? String(req.body.started_at)
      : new Date(Date.now() - durationSeconds * 1000).toISOString();

    const result = db
      .prepare(
        'INSERT INTO time_logs (task_id, project_id, label, duration_seconds, started_at, ended_at) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(taskId, projectId, label, durationSeconds, startedAt, endedAt);

    if (taskId) {
      const addMinutes = Math.max(1, Math.round(durationSeconds / 60));
      db.prepare("UPDATE tasks SET logged_minutes = logged_minutes + ?, updated_at = datetime('now') WHERE id = ?").run(
        addMinutes,
        taskId
      );
    }

    const mins = Math.max(1, Math.round(durationSeconds / 60));
    recordActivity(db, {
      action: 'logged_focus',
      entityType: 'time_log',
      entityId: Number(result.lastInsertRowid),
      summary: `Logged ${mins} min on "${label}"`,
    });

    const created = db.prepare('SELECT * FROM time_logs WHERE id = ?').get(Number(result.lastInsertRowid));
    res.status(201).json(created);
  });

  app.delete('/api/time-logs/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid time log ID.' });
    }
    const existing = db.prepare('SELECT * FROM time_logs WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Time log not found.' });
    }
    db.prepare('DELETE FROM time_logs WHERE id = ?').run(id);
    res.json({ deleted: true, id });
  });

  // --- Profile & Portfolio ---
  app.get('/api/profile', (_req, res) => {
    const row = db.prepare('SELECT * FROM profile WHERE id = 1').get();
    res.json(formatProfile(row));
  });

  app.put('/api/profile', (req, res) => {
    const displayName = String(req.body?.display_name || '').trim();
    const headline = String(req.body?.headline || '').trim();
    const bio = String(req.body?.bio || '').trim();
    const location = String(req.body?.location || '').trim();
    const email = String(req.body?.email || '').trim();
    const githubUrl = String(req.body?.github_url || '').trim();
    const linkedinUrl = String(req.body?.linkedin_url || '').trim();
    const skills = JSON.stringify(safeJsonArray(req.body?.skills));

    db.prepare(
      `UPDATE profile
       SET display_name = ?, headline = ?, bio = ?, location = ?, email = ?,
           github_url = ?, linkedin_url = ?, skills = ?, updated_at = datetime('now')
       WHERE id = 1`
    ).run(displayName, headline, bio, location, email, githubUrl, linkedinUrl, skills);

    recordActivity(db, {
      action: 'updated_profile',
      entityType: 'profile',
      entityId: 1,
      summary: 'Updated portfolio profile details',
    });

    const updated = db.prepare('SELECT * FROM profile WHERE id = 1').get();
    res.json(formatProfile(updated));
  });

  app.get('/api/portfolio/export-html', (_req, res) => {
    const profile = formatProfile(db.prepare('SELECT * FROM profile WHERE id = 1').get());
    const featuredProjects = db
      .prepare('SELECT * FROM projects WHERE featured = 1 ORDER BY updated_at DESC, id DESC')
      .all()
      .map(formatProject);

    const html = renderPortfolioHtml({ profile, featuredProjects });
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="portfolio.html"');
    res.send(html);
  });

  // --- Backup & Restore ---
  app.get('/api/backup', (_req, res) => {
    const payload = {
      schema_version: 1,
      exported_at: new Date().toISOString(),
      profile: formatProfile(db.prepare('SELECT * FROM profile WHERE id = 1').get()),
      projects: db.prepare('SELECT * FROM projects ORDER BY id ASC').all().map(formatProject),
      tasks: db.prepare('SELECT * FROM tasks ORDER BY id ASC').all(),
      notes: db.prepare('SELECT * FROM notes ORDER BY id ASC').all().map(formatNote),
      time_logs: db.prepare('SELECT * FROM time_logs ORDER BY id ASC').all(),
    };
    res.setHeader('Content-Disposition', 'attachment; filename="workdesk-backup.json"');
    res.json(payload);
  });

  app.post('/api/backup/import', (req, res) => {
    const body = req.body;
    if (!body || typeof body !== 'object' || !Array.isArray(body.projects) || !Array.isArray(body.tasks)) {
      return res.status(400).json({ error: 'Backup JSON must include projects and tasks arrays.' });
    }

    try {
      db.exec('BEGIN');
      db.exec('DELETE FROM time_logs; DELETE FROM notes; DELETE FROM tasks; DELETE FROM projects; DELETE FROM activity_log;');

      if (body.profile && typeof body.profile === 'object') {
        db.prepare(
          `UPDATE profile
           SET display_name = ?, headline = ?, bio = ?, location = ?, email = ?,
               github_url = ?, linkedin_url = ?, skills = ?, updated_at = datetime('now')
           WHERE id = 1`
        ).run(
          String(body.profile.display_name || ''),
          String(body.profile.headline || ''),
          String(body.profile.bio || ''),
          String(body.profile.location || ''),
          String(body.profile.email || ''),
          String(body.profile.github_url || ''),
          String(body.profile.linkedin_url || ''),
          JSON.stringify(safeJsonArray(body.profile.skills))
        );
      }

      const projectIdMap = new Map();
      const insertProject = db.prepare(
        `INSERT INTO projects
          (title, slug, summary, category, status, priority, repo_url, live_url, tech_stack, featured, start_date, due_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );

      for (const proj of body.projects) {
        const title = String(proj?.title || '').trim();
        if (!title) continue;
        const slug = makeUniqueSlug(db, title);
        const r = insertProject.run(
          title,
          slug,
          String(proj?.summary || ''),
          String(proj?.category || 'General'),
          PROJECT_STATUSES.has(proj?.status) ? proj.status : 'active',
          PRIORITIES.has(proj?.priority) ? proj.priority : 'medium',
          String(proj?.repo_url || ''),
          String(proj?.live_url || ''),
          JSON.stringify(safeJsonArray(proj?.tech_stack)),
          proj?.featured ? 1 : 0,
          String(proj?.start_date || ''),
          String(proj?.due_date || '')
        );
        if (proj?.id !== undefined) {
          projectIdMap.set(Number(proj.id), Number(r.lastInsertRowid));
        }
      }

      const taskIdMap = new Map();
      const insertTask = db.prepare(
        `INSERT INTO tasks
          (project_id, title, description, status, priority, due_date, estimate_minutes, logged_minutes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      );

      for (const task of body.tasks) {
        const title = String(task?.title || '').trim();
        if (!title) continue;
        const mappedProjectId =
          task?.project_id != null ? projectIdMap.get(Number(task.project_id)) ?? null : null;
        const r = insertTask.run(
          mappedProjectId,
          title,
          String(task?.description || ''),
          TASK_STATUSES.has(task?.status) ? task.status : 'todo',
          PRIORITIES.has(task?.priority) ? task.priority : 'medium',
          String(task?.due_date || ''),
          Math.max(0, Number.parseInt(task?.estimate_minutes ?? 0, 10) || 0),
          Math.max(0, Number.parseInt(task?.logged_minutes ?? 0, 10) || 0)
        );
        if (task?.id !== undefined) {
          taskIdMap.set(Number(task.id), Number(r.lastInsertRowid));
        }
      }

      if (Array.isArray(body.notes)) {
        const insertNote = db.prepare(
          'INSERT INTO notes (project_id, title, content, tags, pinned) VALUES (?, ?, ?, ?, ?)'
        );
        for (const note of body.notes) {
          const title = String(note?.title || '').trim();
          if (!title) continue;
          const mappedProjectId =
            note?.project_id != null ? projectIdMap.get(Number(note.project_id)) ?? null : null;
          insertNote.run(
            mappedProjectId,
            title,
            String(note?.content || ''),
            JSON.stringify(safeJsonArray(note?.tags)),
            note?.pinned ? 1 : 0
          );
        }
      }

      if (Array.isArray(body.time_logs)) {
        const insertLog = db.prepare(
          'INSERT INTO time_logs (task_id, project_id, label, duration_seconds, started_at, ended_at) VALUES (?, ?, ?, ?, ?, ?)'
        );
        for (const log of body.time_logs) {
          const duration = Number.parseInt(log?.duration_seconds, 10);
          if (!Number.isInteger(duration) || duration <= 0) continue;
          const mappedTaskId = log?.task_id != null ? taskIdMap.get(Number(log.task_id)) ?? null : null;
          const mappedProjectId =
            log?.project_id != null ? projectIdMap.get(Number(log.project_id)) ?? null : null;
          insertLog.run(
            mappedTaskId,
            mappedProjectId,
            String(log?.label || 'Focus session'),
            duration,
            String(log?.started_at || new Date().toISOString()),
            String(log?.ended_at || new Date().toISOString())
          );
        }
      }

      recordActivity(db, {
        action: 'imported_backup',
        entityType: 'workspace',
        summary: `Restored backup (${projectIdMap.size} projects, ${taskIdMap.size} tasks)`,
      });

      db.exec('COMMIT');
      res.json({
        imported: true,
        projects: projectIdMap.size,
        tasks: taskIdMap.size,
      });
    } catch (error) {
      db.exec('ROLLBACK');
      res.status(500).json({ error: error.message || 'Failed to import backup.' });
    }
  });

  // Serve built frontend if present
  const resolvedStatic = staticDir || path.resolve(process.cwd(), 'dist');
  if (fs.existsSync(resolvedStatic)) {
    app.use(express.static(resolvedStatic));
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.sendFile(path.join(resolvedStatic, 'index.html'));
    });
  }

  return { app, db };
}
