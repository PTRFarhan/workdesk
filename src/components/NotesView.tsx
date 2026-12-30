import { useEffect, useMemo, useState } from 'react';
import { marked } from 'marked';
import { api } from '../api';
import type { Note, Project } from '../types';

interface NotesViewProps {
  notes: Note[];
  projects: Project[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (message: string) => void;
}

function sanitizeHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/on\w+="[^"]*"/gi, '')
    .replace(/on\w+='[^']*'/gi, '')
    .replace(/javascript:/gi, '');
}

export function NotesView({ notes, projects, loading, onRefresh, onNotify }: NotesViewProps) {
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [projectId, setProjectId] = useState('');
  const [pinned, setPinned] = useState(false);
  const [saving, setSaving] = useState(false);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter((n) => {
      const hay = `${n.title} ${n.content} ${n.tags.join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [notes, search]);

  const selectedNote = notes.find((n) => n.id === selectedId) || null;

  useEffect(() => {
    if (selectedNote) {
      setTitle(selectedNote.title);
      setContent(selectedNote.content);
      setTagsInput(selectedNote.tags.join(', '));
      setProjectId(selectedNote.project_id ? String(selectedNote.project_id) : '');
      setPinned(selectedNote.pinned);
    }
  }, [selectedNote?.id]);

  const renderedPreview = useMemo(() => {
    const raw = marked.parse(content || '*Start typing Markdown to see the live preview.*');
    return sanitizeHtml(typeof raw === 'string' ? raw : '');
  }, [content]);

  async function createNewNote() {
    try {
      const created = await api.createNote({
        title: 'Untitled Note',
        content: '# Notes\n\nWrite technical logs, design decisions, or checklists here.',
        tags: [],
        pinned: false,
      });
      await onRefresh();
      setSelectedId(created.id);
      onNotify('Created new note.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create note.');
    }
  }

  async function saveCurrentNote(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedNote || !title.trim()) return;
    setSaving(true);
    try {
      await api.updateNote(selectedNote.id, {
        title: title.trim(),
        content,
        project_id: projectId ? Number(projectId) : null,
        tags: tagsInput
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        pinned,
      });
      await onRefresh();
      onNotify('Note saved to SQLite.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save note.');
    } finally {
      setSaving(false);
    }
  }

  async function deleteCurrentNote() {
    if (!selectedNote) return;
    if (!window.confirm(`Delete note "${selectedNote.title}"?`)) return;
    try {
      await api.deleteNote(selectedNote.id);
      setSelectedId(null);
      await onRefresh();
      onNotify('Note deleted.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete note.');
    }
  }

  function downloadMarkdown() {
    if (!selectedNote) return;
    const blob = new Blob([`# ${title}\n\n${content}\n`], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'note'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Notes &amp; Logbook</h1>
          <p className="page-subtitle">
            Write Markdown documentation, link notes to projects, and export `.md` files locally.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={createNewNote}>
          New Note
        </button>
      </header>

      <div className="notes-layout">
        <aside>
          <div className="field" style={{ marginBottom: 12 }}>
            <label htmlFor="notes-search" className="sr-only">
              Search notes
            </label>
            <input
              id="notes-search"
              className="input"
              type="search"
              placeholder="Search notes or tags..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {loading && notes.length === 0 ? (
            <div className="panel">Loading notes...</div>
          ) : filteredNotes.length === 0 ? (
            <div className="empty-state">
              <h3>{notes.length === 0 ? 'No notes yet' : 'No matching notes'}</h3>
              <p>Create a note to capture architecture decisions, test logs, or drafts.</p>
            </div>
          ) : (
            <ul className="notes-list">
              {filteredNotes.map((note) => (
                <li key={note.id}>
                  <button
                    type="button"
                    className={`note-list-btn ${selectedId === note.id ? 'is-selected' : ''}`}
                    onClick={() => setSelectedId(note.id)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <strong>{note.title}</strong>
                      {note.pinned && <span className="status-tag is-active">Pinned</span>}
                    </div>
                    <span className="field-hint">
                      {note.project_title ? `${note.project_title} / ` : ''}
                      {note.updated_at.slice(0, 10)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        <section>
          {!selectedNote ? (
            <div className="empty-state">
              <h3>Select a note or start a new one</h3>
              <p>
                Notes support Markdown with live preview and can be exported directly as standalone
                `.md` files.
              </p>
              <button type="button" className="btn btn-primary" onClick={createNewNote}>
                Create Note
              </button>
            </div>
          ) : (
            <form className="panel" onSubmit={saveCurrentNote}>
              <div className="form-grid" style={{ marginBottom: 14 }}>
                <div className="field full">
                  <label htmlFor="note-title">Title</label>
                  <input
                    id="note-title"
                    className="input"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </div>

                <div className="field">
                  <label htmlFor="note-project">Linked Project</label>
                  <select
                    id="note-project"
                    className="select"
                    value={projectId}
                    onChange={(e) => setProjectId(e.target.value)}
                  >
                    <option value="">None</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="note-tags">Tags (comma-separated)</label>
                  <input
                    id="note-tags"
                    className="input"
                    type="text"
                    placeholder="design, power-systems, draft"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                  />
                </div>
              </div>

              <div className="markdown-split">
                <div className="field">
                  <label htmlFor="note-markdown">Markdown Source</label>
                  <textarea
                    id="note-markdown"
                    className="textarea mono"
                    style={{ minHeight: 300 }}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Live Preview</label>
                  <div
                    className="markdown-preview"
                    dangerouslySetInnerHTML={{ __html: renderedPreview }}
                  />
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  marginTop: 16,
                  paddingTop: 14,
                  borderTop: '1px solid var(--border)',
                }}
              >
                <label
                  htmlFor="note-pinned"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}
                >
                  <input
                    id="note-pinned"
                    type="checkbox"
                    checked={pinned}
                    onChange={(e) => setPinned(e.target.checked)}
                  />
                  Pin to top of list
                </label>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button type="button" className="btn" onClick={downloadMarkdown}>
                    Export .md
                  </button>
                  <button type="button" className="btn btn-danger" onClick={deleteCurrentNote}>
                    Delete
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? 'Saving...' : 'Save Note'}
                  </button>
                </div>
              </div>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
