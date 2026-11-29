import React, { useState, useEffect } from 'react';
import {
  X,
  Pin,
  FileText,
} from 'lucide-react';
import { NoteEntity, ProjectEntity } from '../types/flowTask';

interface NoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  noteToEdit?: NoteEntity | null;
  projects: ProjectEntity[];
  defaultProjectName?: string;
  onSaveNote: (
    noteData: Omit<NoteEntity, 'id' | 'createdAtMillis' | 'updatedAtMillis'>,
    editingId?: string
  ) => Promise<void>;
}

const PASTEL_NOTE_COLORS = [
  { name: 'Amber Glow', hex: '#FEF3C7' },
  { name: 'Pastel Rose', hex: '#FCE7F3' },
  { name: 'Sky Blue', hex: '#D4EDFE' },
  { name: 'Mint Green', hex: '#DCFCE7' },
  { name: 'Lavender', hex: '#F3E8FF' },
  { name: 'Soft Peach', hex: '#FFEDD5' },
];

export const NoteModal: React.FC<NoteModalProps> = ({
  isOpen,
  onClose,
  noteToEdit,
  projects,
  defaultProjectName,
  onSaveNote,
}) => {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [project, setProject] = useState('Website Development');
  const [colorHex, setColorHex] = useState('#FEF3C7');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (noteToEdit) {
      setTitle(noteToEdit.title || '');
      setContent(noteToEdit.content || '');
      setIsPinned(Boolean(noteToEdit.isPinned));
      setProject(noteToEdit.project || 'Website Development');
      setColorHex(noteToEdit.colorHex || '#FEF3C7');
    } else {
      setTitle('');
      setContent('');
      setIsPinned(false);
      setProject(
        defaultProjectName && defaultProjectName !== 'all' && defaultProjectName !== 'today'
          ? defaultProjectName
          : projects[0]?.name || 'Website Development'
      );
      setColorHex('#FEF3C7');
    }
    setError(null);
  }, [noteToEdit, isOpen, defaultProjectName, projects]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please provide a note title');
      return;
    }
    if (!content.trim()) {
      setError('Please provide note content');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      await onSaveNote(
        {
          title: title.trim(),
          content: content.trim(),
          isPinned,
          project: project.trim(),
          colorHex,
        },
        noteToEdit?.id
      );
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save note');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white w-full max-w-xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-xs">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {noteToEdit ? 'Edit Note' : 'Create Note'}
              </h2>
              <p className="text-xs text-slate-500">Live sync with Android NoteEntity</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {error}
            </div>
          )}

          {/* Title & Pin Checkbox */}
          <div className="flex items-start gap-3">
            <div className="flex-1">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Note Title *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Architecture decisions for Android client"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 text-slate-900 transition-all font-medium"
              />
            </div>

            <button
              type="button"
              onClick={() => setIsPinned(!isPinned)}
              className={`mt-6 flex items-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-semibold transition-colors ${
                isPinned
                  ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Pin className={`w-3.5 h-3.5 ${isPinned ? 'rotate-45' : ''}`} />
              <span>{isPinned ? 'Pinned' : 'Pin'}</span>
            </button>
          </div>

          {/* Project selection */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Associated Project
            </label>
            <input
              type="text"
              list="note-projects"
              placeholder="e.g. Website Development"
              value={project}
              onChange={(e) => setProject(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-indigo-600 text-slate-800"
            />
            <datalist id="note-projects">
              {projects.map((p) => (
                <option key={p.id} value={p.name} />
              ))}
            </datalist>
          </div>

          {/* Note Content */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Content *
            </label>
            <textarea
              required
              rows={5}
              placeholder="Write thoughts, snippets, or bullet points here..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-indigo-600 text-slate-800 leading-relaxed font-normal"
            />
          </div>

          {/* Color theme selection */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Pastel Note Color
            </label>
            <div className="flex flex-wrap gap-2.5">
              {PASTEL_NOTE_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setColorHex(c.hex)}
                  className={`w-8 h-8 rounded-xl border flex items-center justify-center transition-all ${
                    colorHex === c.hex
                      ? 'ring-2 ring-indigo-600 ring-offset-2 scale-110 shadow-xs'
                      : 'hover:scale-105 border-slate-200'
                  }`}
                  style={{ backgroundColor: c.hex }}
                  title={c.name}
                >
                  {colorHex === c.hex && <div className="w-2 h-2 rounded-full bg-slate-800" />}
                </button>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 text-xs sm:text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-xs transition-colors disabled:opacity-50"
            >
              {isSubmitting ? 'Saving...' : noteToEdit ? 'Save Changes' : 'Create Note'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
