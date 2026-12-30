import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/app.js';

describe('Workdesk REST API & SQLite integration', () => {
  let server;
  let baseUrl;
  let db;

  before(async () => {
    const created = createApp({ dbPath: ':memory:' });
    db = created.db;
    server = created.app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
  });

  async function api(path, options = {}) {
    const res = await fetch(`${baseUrl}${path}`, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    });
    const contentType = res.headers.get('content-type') || '';
    const body = contentType.includes('application/json') ? await res.json() : await res.text();
    return { status: res.status, body };
  }

  it('returns health and empty initial overview', async () => {
    const health = await api('/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.body.ok, true);

    const overview = await api('/api/overview');
    assert.equal(overview.status, 200);
    assert.equal(overview.body.counts.projects_total, 0);
    assert.equal(overview.body.counts.tasks_total, 0);
    assert.deepEqual(overview.body.focus_queue, []);
  });

  it('supports project CRUD, task board lifecycle, and time log aggregation', async () => {
    const createProj = await api('/api/projects', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Power Panel Monitor',
        category: 'Electrical',
        summary: 'ESP32 current and voltage logger with local dashboard.',
        tech_stack: ['ESP32', 'SQLite', 'TypeScript'],
        featured: true,
      }),
    });
    assert.equal(createProj.status, 201);
    assert.equal(createProj.body.slug, 'power-panel-monitor');
    assert.equal(createProj.body.featured, true);
    const projectId = createProj.body.id;

    const createTask = await api('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({
        project_id: projectId,
        title: 'Calibrate CT sensor burden resistor',
        priority: 'high',
      }),
    });
    assert.equal(createTask.status, 201);
    const taskId = createTask.body.id;

    const logRes = await api('/api/time-logs', {
      method: 'POST',
      body: JSON.stringify({
        task_id: taskId,
        label: 'Bench calibration',
        duration_seconds: 1500,
      }),
    });
    assert.equal(logRes.status, 201);

    const patchTask = await api(`/api/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'done' }),
    });
    assert.equal(patchTask.status, 200);
    assert.equal(patchTask.body.status, 'done');
    assert.equal(patchTask.body.logged_minutes, 25);

    const projDetail = await api(`/api/projects/${projectId}`);
    assert.equal(projDetail.status, 200);
    assert.equal(projDetail.body.total_tasks, 1);
    assert.equal(projDetail.body.done_tasks, 1);
    assert.equal(projDetail.body.logged_minutes, 25);
  });

  it('supports notes CRUD and search', async () => {
    const created = await api('/api/notes', {
      method: 'POST',
      body: JSON.stringify({
        title: 'PCB Grounding Checklist',
        content: '## Rules\n- Keep analog return paths isolated.',
        tags: ['pcb', 'emc'],
        pinned: true,
      }),
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.pinned, true);

    const search = await api('/api/notes?q=grounding');
    assert.equal(search.status, 200);
    assert.equal(search.body.length, 1);
  });

  it('updates profile, exports escaped portfolio HTML, and round-trips JSON backup', async () => {
    const profRes = await api('/api/profile', {
      method: 'PUT',
      body: JSON.stringify({
        display_name: 'Alex <Engineer>',
        headline: 'Electrical & Software Builder',
        bio: 'Building practical local tools.',
        skills: ['Power Systems', 'TypeScript'],
      }),
    });
    assert.equal(profRes.status, 200);
    assert.equal(profRes.body.display_name, 'Alex <Engineer>');

    const htmlRes = await api('/api/portfolio/export-html');
    assert.equal(htmlRes.status, 200);
    assert.match(htmlRes.body, /Alex &lt;Engineer&gt;/);
    assert.match(htmlRes.body, /Power Panel Monitor/);

    const backup = await api('/api/backup');
    assert.equal(backup.status, 200);
    assert.equal(backup.body.projects.length, 1);
    assert.equal(backup.body.tasks.length, 1);

    const restore = await api('/api/backup/import', {
      method: 'POST',
      body: JSON.stringify(backup.body),
    });
    assert.equal(restore.status, 200);
    assert.equal(restore.body.imported, true);
    assert.equal(restore.body.projects, 1);
    assert.equal(restore.body.tasks, 1);
  });
});
