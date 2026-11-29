import React from 'react';
import { X } from 'lucide-react';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  ['N', 'Create a new task'],
  ['/', 'Focus global search'],
  ['1', 'Switch to List'],
  ['2', 'Switch to Kanban'],
  ['3', 'Switch to Team Workload'],
  ['4', 'Switch to Analytics'],
  ['Esc', 'Close the active dialog or panel'],
  ['?', 'Show this shortcut reference'],
];

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="shortcuts-title">
      <button type="button" className="absolute inset-0 bg-slate-950/40" onClick={onClose} aria-label="Close shortcut reference" />
      <section className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <header className="mb-4 flex items-center justify-between">
          <h2 id="shortcuts-title" className="text-base font-bold text-slate-900">Keyboard shortcuts</h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </header>
        <dl className="space-y-2">
          {SHORTCUTS.map(([key, description]) => (
            <div key={key} className="flex items-center justify-between gap-4 rounded-lg bg-slate-50 px-3 py-2">
              <dt className="text-sm text-slate-700">{description}</dt>
              <dd><kbd className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700">{key}</kbd></dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
};
