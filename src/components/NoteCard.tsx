import React, { useState } from 'react';
import {
  Pin,
  MoreVertical,
  Edit2,
  Trash2,
  Folder,
} from 'lucide-react';
import { NoteEntity } from '../types/flowTask';

interface NoteCardProps {
  note: NoteEntity;
  onEdit: (note: NoteEntity) => void;
  onDelete: (noteId: string) => void;
  onTogglePin: (noteId: string) => void;
}

export const NoteCard: React.FC<NoteCardProps> = ({
  note,
  onEdit,
  onDelete,
  onTogglePin,
}) => {
  const [showMenu, setShowMenu] = useState(false);

  return (
    <div
      className="relative rounded-2xl p-5 border border-slate-900/10 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between"
      style={{
        backgroundColor: note.colorHex || '#FEF3C7',
      }}
    >
      <div>
        {/* Header: Pin status, Project chip, Menu */}
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Pin Toggle Button */}
            <button
              type="button"
              onClick={() => onTogglePin(note.id)}
              className={`p-1 rounded-lg transition-colors ${
                note.isPinned
                  ? 'bg-amber-500 text-white shadow-2xs'
                  : 'text-slate-400 hover:text-slate-700 hover:bg-black/5'
              }`}
              title={note.isPinned ? 'Unpin note' : 'Pin to top'}
            >
              <Pin className={`w-3.5 h-3.5 ${note.isPinned ? 'rotate-45' : ''}`} />
            </button>

            {/* Project Chip */}
            {note.project && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white/80 text-slate-700 border border-slate-200/50 shadow-2xs">
                <Folder className="w-2.5 h-2.5 text-slate-400" />
                <span>{note.project}</span>
              </span>
            )}
          </div>

          {/* Action Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowMenu(!showMenu)}
              className="p-1 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-black/5 transition-colors"
              aria-label="Note options"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {showMenu && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowMenu(false)} />
                <div className="absolute right-0 mt-1 w-32 bg-white rounded-xl shadow-lg border border-slate-100 p-1 z-50">
                  <button
                    type="button"
                    onClick={() => {
                      setShowMenu(false);
                      onEdit(note);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-50 rounded-lg text-left font-medium"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMenu(false);
                      onDelete(note.id);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs text-rose-600 hover:bg-rose-50 rounded-lg text-left font-medium"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Note Title */}
        <h4
          onClick={() => onEdit(note)}
          className="font-bold text-base text-slate-900 leading-snug mb-2 cursor-pointer hover:text-indigo-900 transition-colors"
        >
          {note.title}
        </h4>

        {/* Note Content */}
        <p className="text-xs sm:text-sm text-slate-700 whitespace-pre-line leading-relaxed mb-4 line-clamp-6">
          {note.content}
        </p>
      </div>

      {/* Note Footer: Date */}
      <div>
        <div className="pt-2 border-t border-black/5 flex items-center justify-between text-[11px] text-slate-500">
          <span>{note.isPinned ? '📌 Pinned' : 'Note'}</span>
          <span>
            {note.updatedAtMillis
              ? new Date(note.updatedAtMillis).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                })
              : 'Recent'}
          </span>
        </div>
      </div>
    </div>
  );
};
