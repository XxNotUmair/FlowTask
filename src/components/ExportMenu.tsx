import React, { useState } from 'react';
import { ChevronDown, Download, Printer } from 'lucide-react';
import { TaskEntity, WorkflowUser, STATUS_LABELS } from '../types/flowTask';

interface ExportMenuProps {
  tasks: TaskEntity[];
  teamUsers: WorkflowUser[];
}

function csvCell(value: unknown): string {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function downloadCSV(tasks: TaskEntity[], users: WorkflowUser[]) {
  const rows: unknown[][] = [
    ['Task ID', 'Title', 'Department', 'Status', 'Priority', 'Assignee', 'Due date', 'Checklist'],
    ...tasks.map((task) => [
      task.id,
      task.title,
      task.department,
      STATUS_LABELS[task.status],
      task.priority,
      task.assignedToName,
      task.dueDate || '',
      `${task.checklistCompleted}/${task.checklistTotal}`,
    ]),
    [],
    ['Team workload summary'],
    ['Team member', 'Department', 'Open tasks', 'Completed tasks'],
    ...users.map((user) => {
      const assigned = tasks.filter((task) => task.assignedTo === user.uid);
      return [
        user.name,
        user.department,
        assigned.filter((task) => task.status !== 'COMPLETED').length,
        assigned.filter((task) => task.status === 'COMPLETED').length,
      ];
    }),
  ];
  const content = `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}`;
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `flowtask-report-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export const ExportMenu: React.FC<ExportMenuProps> = ({ tasks, teamUsers }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative print:hidden">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
      >
        <Download className="h-3.5 w-3.5" />
        Export
        <ChevronDown className="h-3.5 w-3.5" />
      </button>
      {open && (
        <>
          <button type="button" className="fixed inset-0 z-30 cursor-default" aria-label="Close export menu" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-40 mt-2 w-52 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
            <button
              type="button"
              onClick={() => {
                downloadCSV(tasks, teamUsers);
                setOpen(false);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-4 w-4" />
              Download CSV report
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                window.print();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-4 w-4" />
              Print / save as PDF
            </button>
          </div>
        </>
      )}
    </div>
  );
};
