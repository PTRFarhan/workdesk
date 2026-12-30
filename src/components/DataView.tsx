import { useRef, useState } from 'react';
import { api } from '../api';
import type { OverviewResponse } from '../types';

interface DataViewProps {
  overview: OverviewResponse | null;
  notesCount: number;
  onRefresh: () => Promise<void>;
  onNotify: (message: string) => void;
}

export function DataView({ overview, notesCount, onRefresh, onNotify }: DataViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importing, setImporting] = useState(false);

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!window.confirm('Importing a backup will replace all current local workspace data. Continue?')) {
      e.target.value = '';
      return;
    }

    setImporting(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await api.importBackup(parsed);
      await onRefresh();
      onNotify(`Restored ${res.projects} projects and ${res.tasks} tasks from backup.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Invalid backup JSON file.');
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  }

  const counts = overview?.counts;

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Backup &amp; Local Data</h1>
          <p className="page-subtitle">
            All records are stored locally in SQLite (<code className="mono">data/workdesk.db</code>).
            Export JSON snapshots or restore them anytime.
          </p>
        </div>
      </header>

      <div className="summary-strip">
        <div className="summary-item">
          <span className="summary-label">Projects</span>
          <span className="summary-value">{counts?.projects_total ?? 0}</span>
        </div>
        <div className="summary-item">
          <span className="summary-label">Tasks</span>
          <span className="summary-value">{counts?.tasks_total ?? 0}</span>
        </div>
        <div className="summary-item">
          <span className="summary-label">Notes</span>
          <span className="summary-value">{notesCount}</span>
        </div>
        <div className="summary-item">
          <span className="summary-label">Featured on Portfolio</span>
          <span className="summary-value">{counts?.projects_featured ?? 0}</span>
        </div>
      </div>

      <div className="form-grid">
        <section className="panel">
          <h2 className="section-heading">Export Workspace Backup</h2>
          <p className="page-subtitle" style={{ marginBottom: 16 }}>
            Downloads a complete JSON archive of your profile, projects, tasks, notes, and focus
            time logs.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => api.downloadBackupJson()}
          >
            Download Backup JSON
          </button>
        </section>

        <section className="panel">
          <h2 className="section-heading">Restore From Backup</h2>
          <p className="page-subtitle" style={{ marginBottom: 16 }}>
            Upload a previously exported <code className="mono">workdesk-backup.json</code> file.
            This replaces existing local records inside a single SQLite transaction.
          </p>
          <input
            ref={fileInputRef}
            id="backup-file-input"
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={handleImportFile}
          />
          <button
            type="button"
            className="btn"
            disabled={importing}
            onClick={() => fileInputRef.current?.click()}
          >
            {importing ? 'Restoring...' : 'Select Backup JSON'}
          </button>
        </section>
      </div>
    </div>
  );
}
