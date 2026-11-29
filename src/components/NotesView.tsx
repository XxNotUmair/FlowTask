import React, { useState, useMemo } from 'react';
import { NoteEntity, ProjectEntity } from '../types/flowTask';
import { NoteCard } from './NoteCard';
import { filterAndSortNotes } from '../utils/taskCalculations';
import {
  FileText,
  Pin,
  Plus,
  Filter,
} from 'lucide-react';

interface NotesViewProps {
  notes: NoteEntity[];
  projects: ProjectEntity[];
  searchQuery: string;
  onOpenAddNoteModal: () => void;
  onEditNote: (note: NoteEntity) => void;
  onDeleteNote: (noteId: string) => void;
  onTogglePin: (noteId: string) => void;
}

export const NotesView: React.FC<NotesViewProps> = ({
  notes,
  projects,
  searchQuery,
  onOpenAddNoteModal,
  onEditNote,
  onDeleteNote,
  onTogglePin,
}) => {
  const [selectedProjectName, setSelectedProjectName] = useState<string>('all');

  const filteredNotes = useMemo(() => {
    return filterAndSortNotes(notes, {
      projectName: selectedProjectName === 'all' ? undefined : selectedProjectName,
      searchQuery,
    });
  }, [notes, selectedProjectName, searchQuery]);

  const pinnedNotes = useMemo(
    () => filteredNotes.filter((n) => n.isPinned),
    [filteredNotes]
  );
  const otherNotes = useMemo(
    () => filteredNotes.filter((n) => !n.isPinned),
    [filteredNotes]
  );

  return (
    <div className="space-y-6">
      {/* Top Filter and Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-3xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-2 flex-wrap">
          {/* Project filter */}
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs text-slate-700">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={selectedProjectName}
              onChange={(e) => setSelectedProjectName(e.target.value)}
              className="bg-transparent text-xs font-semibold focus:outline-none cursor-pointer text-slate-800"
            >
              <option value="all">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <span className="text-xs text-slate-500 hidden md:inline ml-2">
            {filteredNotes.length} {filteredNotes.length === 1 ? 'note' : 'notes'}
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenAddNoteModal}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-xs transition-colors self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>New Note</span>
        </button>
      </div>

      {/* Pinned Notes Section */}
      {pinnedNotes.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="p-1 rounded-lg bg-amber-50 text-amber-600">
              <Pin className="w-4 h-4 rotate-45" />
            </div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-600">
              Pinned Notes ({pinnedNotes.length})
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {pinnedNotes.map((note) => (
              <NoteCard
                key={note.id}
                note={note}
                onEdit={onEditNote}
                onDelete={onDeleteNote}
                onTogglePin={onTogglePin}
              />
            ))}
          </div>
        </div>
      )}

      {/* Other Notes Section */}
      <div className="space-y-3">
        {pinnedNotes.length > 0 && (
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">
            Other Notes ({otherNotes.length})
          </h3>
        )}

        {otherNotes.length === 0 && pinnedNotes.length === 0 ? (
          <div className="bg-white rounded-3xl p-8 sm:p-12 text-center border border-dashed border-slate-200">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-3">
              <FileText className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-bold text-slate-900 mb-1">No notes found</h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
              Capture meeting items, specs, or quick ideas synced with your Android device.
            </p>
            <button
              type="button"
              onClick={onOpenAddNoteModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-semibold hover:bg-indigo-700 transition-colors shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create First Note</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {otherNotes.map((note) => (
              <NoteCard
                key={note.id}
                note={note}
                onEdit={onEditNote}
                onDelete={onDeleteNote}
                onTogglePin={onTogglePin}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
