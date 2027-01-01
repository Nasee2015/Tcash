import React, { useMemo, useState } from 'react';
import { Pin, Plus, Search, Trash2 } from 'lucide-react';
import { PastelAccent } from '../types';
import { useExpense } from '../store/ExpenseContext';
import { formatShortDate } from '../utils/format';
import { ModalSheet } from '../components/ModalSheet';

const TINTS: { id: PastelAccent; color: string }[] = [
  { id: 'lavender', color: '#ddd6fe' },
  { id: 'peach', color: '#fed7aa' },
  { id: 'sky', color: '#bae6fd' },
  { id: 'mint', color: '#bbf7d0' },
  { id: 'amber', color: '#fde68a' },
];

export function NotesView() {
  const { state, addNote, togglePinNote, deleteNote } = useExpense();
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tint, setTint] = useState<PastelAccent>('lavender');

  const notes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...state.notes]
      .filter((n) =>
        q
          ? n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)
          : true
      )
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [state.notes, query]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !content.trim()) return;
    addNote({
      title: title.trim() || 'Quick Note',
      content: content.trim(),
      pinned: false,
      tint,
    });
    setTitle('');
    setContent('');
    setModalOpen(false);
  };

  return (
    <div className="stack-md">
      <div className="section-head" style={{ marginBottom: 2 }}>
        <div>
          <h2 className="section-title" style={{ fontSize: '1.1rem' }}>
            Money Notes
          </h2>
          <span className="section-meta">
            Quick memos, shopping lists &amp; financial reminders
          </span>
        </div>
        <button
          type="button"
          className="btn-primary-glass"
          onClick={() => setModalOpen(true)}
        >
          <Plus size={16} />
          New Note
        </button>
      </div>

      <div style={{ position: 'relative' }}>
        <Search
          size={15}
          style={{
            position: 'absolute',
            left: 13,
            top: '50%',
            transform: 'translateY(-50%)',
            color: 'var(--ink-muted)',
          }}
        />
        <input
          className="glass-input"
          style={{ paddingLeft: 36 }}
          placeholder="Search notes..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {notes.length === 0 ? (
        <div className="glass-panel empty-state">
          No notes yet. Jot down budget ideas or shopping lists!
        </div>
      ) : (
        <div className="notes-grid">
          {notes.map((note) => (
            <article
              key={note.id}
              className={`glass-card tint-${note.tint}`}
              style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}
            >
              <div className="section-head" style={{ marginBottom: 0 }}>
                <h3 className="section-title" style={{ fontSize: '0.94rem' }}>
                  {note.title}
                </h3>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button
                    type="button"
                    className="btn-icon-soft"
                    style={{
                      width: 28,
                      height: 28,
                      color: note.pinned ? '#2563eb' : undefined,
                    }}
                    onClick={() => togglePinNote(note.id)}
                    aria-label={note.pinned ? 'Unpin note' : 'Pin note'}
                  >
                    <Pin size={13} />
                  </button>
                  <button
                    type="button"
                    className="btn-icon-soft danger"
                    style={{ width: 28, height: 28 }}
                    onClick={() => deleteNote(note.id)}
                    aria-label="Delete note"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              <p
                style={{
                  margin: 0,
                  fontSize: '0.84rem',
                  lineHeight: 1.5,
                  color: 'var(--ink-secondary)',
                  whiteSpace: 'pre-wrap',
                }}
              >
                {note.content}
              </p>

              <span className="section-meta" style={{ marginTop: 'auto', fontSize: '0.72rem' }}>
                {note.pinned ? 'Pinned · ' : ''}
                {formatShortDate(note.updatedAt)}
              </span>
            </article>
          ))}
        </div>
      )}

      <ModalSheet
        open={modalOpen}
        title="Add Quick Note"
        onClose={() => setModalOpen(false)}
      >
        <form className="form-stack" onSubmit={handleAdd}>
          <div className="field-group">
            <label className="field-label" htmlFor="note-title">
              Title
            </label>
            <input
              id="note-title"
              className="glass-input"
              placeholder="e.g. Weekend Grocery Plan"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="note-body">
              Note
            </label>
            <textarea
              id="note-body"
              className="glass-textarea"
              rows={4}
              placeholder="Write your financial note..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              required
            />
          </div>

          <div className="field-group">
            <span className="field-label">Pastel Glass Tint</span>
            <div className="accent-swatch-row">
              {TINTS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`accent-swatch ${tint === item.id ? 'active' : ''}`}
                  style={{ background: item.color }}
                  onClick={() => setTint(item.id)}
                  aria-label={`Select ${item.id} tint`}
                />
              ))}
            </div>
          </div>

          <button type="submit" className="btn-primary-glass" style={{ padding: '12px 18px' }}>
            Save Note
          </button>
        </form>
      </ModalSheet>
    </div>
  );
}
