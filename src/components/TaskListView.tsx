import React, { useState, useMemo, memo } from 'react';
import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  Circle,
  Trash2,
  AlertCircle,
  ListChecks,
  ChevronDown,
  ChevronRight,
  LockKeyhole,
} from 'lucide-react';
import {
  TaskEntity,
  WorkflowUser,
  WorkflowStatus,
  AndroidTaskPriority,
  STATUS_LABELS,
  PRIORITY_LABELS,
  getDepartmentColor,
} from '../types/flowTask';
import { CreateTaskInput } from '../firebase/useFlowTaskData';
import { getTaskDateString, isTaskOverdue } from '../utils/taskCalculations';

type SortField = 'dueDate' | 'priority' | 'status' | 'assignee';
type SortDirection = 'asc' | 'desc';

interface TaskListViewProps {
  tasks: TaskEntity[];
  allTasks: TaskEntity[];
  teamUsers: WorkflowUser[];
  currentUserProfile: WorkflowUser | null;
  density: 'compact' | 'comfortable';
  onSelectTask: (task: TaskEntity) => void;
  onToggleStatus: (taskId: string) => void;
  onUpdateTask: (taskId: string, partial: Partial<CreateTaskInput>) => Promise<void>;
  onDeleteRequest: (task: TaskEntity) => void;
}

const PRIORITY_RANK: Record<AndroidTaskPriority, number> = {
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

const STATUS_RANK: Record<WorkflowStatus, number> = {
  PENDING: 1,
  IN_PROGRESS: 2,
  IN_REVIEW: 3,
  COMPLETED: 4,
};

function getInitials(name?: string): string {
  if (!name) return 'FT';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

interface TaskRowProps {
  task: TaskEntity;
  allTasks: TaskEntity[];
  teamUsers: WorkflowUser[];
  cellPad: string;
  isCeo: boolean;
  isManager: boolean;
  currentUserUid?: string;
  currentUserDept?: string;
  assigneeOptions: React.ReactNode;
  deptAssigneeOptions: React.ReactNode;
  onSelectTask: (task: TaskEntity) => void;
  onToggleStatus: (taskId: string) => void;
  onUpdateTask: (taskId: string, partial: Partial<CreateTaskInput>) => Promise<void>;
  onDeleteRequest: (task: TaskEntity) => void;
}

const TaskRow = memo<TaskRowProps>(({
  task,
  allTasks,
  teamUsers,
  cellPad,
  isCeo,
  isManager,
  currentUserUid,
  currentUserDept,
  assigneeOptions,
  deptAssigneeOptions,
  onSelectTask,
  onToggleStatus,
  onUpdateTask,
  onDeleteRequest,
}) => {
  const [expanded, setExpanded] = useState(false);
  const isCompleted = task.status === 'COMPLETED';
  const overdue = isTaskOverdue(task);
  const dueStr = getTaskDateString(task);
  const isManagerInDept = isManager && task.department === currentUserDept;
  const canToggle =
    isCeo || (!isCompleted && (isManagerInDept || task.assignedTo === currentUserUid));
  const canReassign = isCeo || (!isCompleted && isManagerInDept);
  const canDelete = isCeo;
  const blocked = (task.blockedBy || []).some((id) => {
    const dependency = allTasks.find((candidate) => candidate.id === id);
    return !dependency || dependency.status !== 'COMPLETED';
  });

  // Sync assignee initials badge & color directly with the controlled assigneeId
  const matchedMember = teamUsers.find((u) => u.uid === task.assignedTo);
  const resolvedAssigneeName = matchedMember?.name || task.assignedToName;
  const resolvedAssigneeColor = matchedMember?.avatarColorHex || task.assigneeColorHex;
  const optionsToRender = isManager ? deptAssigneeOptions : assigneeOptions;

  return (
    <React.Fragment>
    <tr
      onClick={() => onSelectTask(task)}
      className={`cursor-pointer transition-colors hover:bg-indigo-50/35 ${
        isCompleted ? 'bg-slate-50/50' : ''
      }`}
    >
      <td
        className={cellPad}
        onClick={(e) => {
          e.stopPropagation();
        }}
      >
        <button
          type="button"
          disabled={!canToggle}
          onClick={(e) => {
            e.stopPropagation();
            onToggleStatus(task.id);
          }}
          className="text-slate-400 hover:text-indigo-600 disabled:opacity-40 transition-colors"
          title={isCompleted ? 'Reopen task' : 'Mark completed'}
          aria-label={
            isCompleted
              ? `Reopen "${task.title}"`
              : `Mark "${task.title}" as completed`
          }
        >
          {isCompleted ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          ) : (
            <Circle className="w-5 h-5" />
          )}
        </button>
      </td>

      <td className={`${cellPad} max-w-xs sm:max-w-md`}>
        <div className="flex items-center gap-2">
          {task.subtasks.length > 0 && (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                setExpanded((value) => !value);
              }}
              aria-expanded={expanded}
              aria-label={`${expanded ? 'Collapse' : 'Expand'} checklist for ${task.title}`}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
            >
              {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            </button>
          )}
          <span
            className="w-2 h-2 rounded-full flex-shrink-0"
            style={{ backgroundColor: getDepartmentColor(task.department) }}
          />
          <span
            className={`font-semibold truncate ${
              isCompleted ? 'line-through text-slate-400' : 'text-slate-900'
            }`}
          >
            {task.title}
          </span>
        </div>
        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-500">
          <span>{task.department}</span>
          {blocked && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700" title="Waiting on unfinished prerequisites">
              <LockKeyhole className="h-3 w-3" /> Blocked
            </span>
          )}
          {task.checklistTotal > 0 && (
            <>
              <span className="text-slate-300">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <ListChecks className="w-3 h-3" />
                {task.checklistCompleted}/{task.checklistTotal}
              </span>
            </>
          )}
        </div>
        {task.checklistTotal > 0 && (
          <div className="mt-1 h-1 w-32 overflow-hidden rounded-full bg-slate-100" aria-label={`${task.checklistCompleted} of ${task.checklistTotal} subtasks complete`}>
            <div className="h-full rounded-full bg-indigo-500" style={{ width: `${Math.round((task.checklistCompleted / task.checklistTotal) * 100)}%` }} />
          </div>
        )}
      </td>

      <td className={cellPad}>
        <span
          className={`inline-flex items-center text-xs font-semibold ${
            task.status === 'COMPLETED'
              ? 'text-emerald-700'
              : task.status === 'IN_REVIEW'
              ? 'text-amber-700'
              : task.status === 'IN_PROGRESS'
              ? 'text-indigo-700'
              : 'text-slate-600'
          }`}
        >
          {STATUS_LABELS[task.status]}
        </span>
      </td>

      <td className={cellPad}>
        <span
          className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
            task.priority === 'HIGH'
              ? 'text-rose-700'
              : task.priority === 'MEDIUM'
              ? 'text-amber-700'
              : 'text-slate-600'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              task.priority === 'HIGH'
                ? 'bg-rose-500'
                : task.priority === 'MEDIUM'
                ? 'bg-amber-500'
                : 'bg-slate-400'
            }`}
          />
          {PRIORITY_LABELS[task.priority]}
        </span>
      </td>

      <td
        className={cellPad}
        onClick={(e) => {
          if (canReassign) e.stopPropagation();
        }}
      >
        {canReassign && teamUsers.length > 0 ? (
          <div className="flex items-center gap-2">
            <div
              className="w-6 h-6 rounded-full text-white text-[10px] font-bold flex items-center justify-center flex-shrink-0"
              style={{ backgroundColor: resolvedAssigneeColor }}
              aria-hidden="true"
            >
              {getInitials(resolvedAssigneeName)}
            </div>
            <select
              value={task.assignedTo}
              onChange={(e) => {
                const nextUid = e.target.value;
                const matched = teamUsers.find((u) => u.uid === nextUid);
                onUpdateTask(task.id, {
                  assignedTo: nextUid,
                  assignedToName: matched?.name || task.assignedToName,
                });
              }}
              className="bg-transparent border border-transparent hover:border-slate-200 focus:border-indigo-500 rounded-lg px-1.5 py-1 text-base sm:text-xs font-medium text-slate-700 focus:bg-white focus:outline-none max-w-[150px]"
              aria-label={`Reassign "${task.title}"`}
            >
              {!matchedMember && task.assignedTo && (
                <option value={task.assignedTo}>{task.assignedToName}</option>
              )}
              {optionsToRender}
            </select>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <div
              className="w-6 h-6 rounded-full text-white text-[10px] font-bold flex items-center justify-center flex-shrink-0"
              style={{ backgroundColor: resolvedAssigneeColor }}
              aria-hidden="true"
            >
              {getInitials(resolvedAssigneeName)}
            </div>
            <span className="text-xs text-slate-700 truncate max-w-[120px]">
              {resolvedAssigneeName}
            </span>
          </div>
        )}
      </td>

      <td className={`${cellPad} tabular-nums text-xs`}>
        {dueStr ? (
          <span
            className={`inline-flex items-center gap-1 font-medium ${
              overdue ? 'text-rose-600 font-semibold' : 'text-slate-600'
            }`}
          >
            {overdue && <AlertCircle className="w-3.5 h-3.5" />}
            {dueStr}
          </span>
        ) : (
          <span className="text-slate-400">No date</span>
        )}
      </td>

      <td
        className={`${cellPad} text-right`}
        onClick={(e) => e.stopPropagation()}
      >
        {canDelete && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDeleteRequest(task);
            }}
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
            title="Delete task"
            aria-label={`Delete "${task.title}"`}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </td>
    </tr>
    {expanded && task.subtasks.length > 0 && (
      <tr className="bg-slate-50/60">
        <td colSpan={7} className="px-14 py-3" onClick={(event) => event.stopPropagation()}>
          <div className="max-w-2xl space-y-1">
            {task.subtasks.map((subtask) => (
              <button
                key={subtask.id}
                type="button"
                disabled={!canToggle || isCompleted}
                onClick={() =>
                  onUpdateTask(task.id, {
                    subtasks: task.subtasks.map((item) =>
                      item.id === subtask.id ? { ...item, completed: !item.completed } : item
                    ),
                  })
                }
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-slate-700 hover:bg-white disabled:opacity-60"
              >
                {subtask.completed ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" /> : <Circle className="h-4 w-4 shrink-0 text-slate-400" />}
                <span className={subtask.completed ? 'line-through text-slate-400' : ''}>{subtask.title}</span>
              </button>
            ))}
          </div>
        </td>
      </tr>
    )}
    </React.Fragment>
  );
});

TaskRow.displayName = 'TaskRow';

export const TaskListView: React.FC<TaskListViewProps> = ({
  tasks,
  allTasks,
  teamUsers,
  currentUserProfile,
  density,
  onSelectTask,
  onToggleStatus,
  onUpdateTask,
  onDeleteRequest,
}) => {
  const [sortField, setSortField] = useState<SortField>('dueDate');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');

  const role = currentUserProfile?.role;
  const uid = currentUserProfile?.uid;
  const isCeo = !currentUserProfile || role === 'ceo';
  const isManager = role === 'manager';

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'priority' ? 'desc' : 'asc');
    }
  };

  const sortedTasks = useMemo(() => {
    const copy = [...tasks];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'dueDate') {
        const da = getTaskDateString(a) || '9999-12-31';
        const db = getTaskDateString(b) || '9999-12-31';
        cmp = da.localeCompare(db);
      } else if (sortField === 'priority') {
        cmp = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      } else if (sortField === 'status') {
        cmp = STATUS_RANK[a.status] - STATUS_RANK[b.status];
      } else if (sortField === 'assignee') {
        cmp = (a.assignedToName || '').localeCompare(b.assignedToName || '');
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [tasks, sortField, sortDir]);

  // Memoize team member <option> lists
  const assigneeOptions = useMemo(
    () =>
      teamUsers.map((member) => (
        <option key={member.uid} value={member.uid}>
          {member.name}
        </option>
      )),
    [teamUsers]
  );

  const deptAssigneeOptions = useMemo(() => {
    const dept = currentUserProfile?.department;
    return teamUsers
      .filter((u) => !dept || u.department === dept)
      .map((member) => (
        <option key={member.uid} value={member.uid}>
          {member.name}
        </option>
      ));
  }, [teamUsers, currentUserProfile?.department]);

  const cellPad = density === 'compact' ? 'py-2.5 px-3' : 'py-3.5 px-4';

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-indigo-600" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-indigo-600" />
    );
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[760px]">
          <thead>
            <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <th className="py-3 px-4 w-10">Done</th>
              <th className="py-3 px-4">Task</th>
              <th className="py-3 px-4">
                <button
                  type="button"
                  onClick={() => handleSort('status')}
                  className="inline-flex items-center gap-1.5 hover:text-slate-900 transition-colors"
                >
                  <span>Status</span>
                  <SortIcon field="status" />
                </button>
              </th>
              <th className="py-3 px-4">
                <button
                  type="button"
                  onClick={() => handleSort('priority')}
                  className="inline-flex items-center gap-1.5 hover:text-slate-900 transition-colors"
                >
                  <span>Priority</span>
                  <SortIcon field="priority" />
                </button>
              </th>
              <th className="py-3 px-4">
                <button
                  type="button"
                  onClick={() => handleSort('assignee')}
                  className="inline-flex items-center gap-1.5 hover:text-slate-900 transition-colors"
                >
                  <span>Assignee</span>
                  <SortIcon field="assignee" />
                </button>
              </th>
              <th className="py-3 px-4">
                <button
                  type="button"
                  onClick={() => handleSort('dueDate')}
                  className="inline-flex items-center gap-1.5 hover:text-slate-900 transition-colors"
                >
                  <span>Due Date</span>
                  <SortIcon field="dueDate" />
                </button>
              </th>
              <th className="py-3 px-4 text-right w-16">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
            {sortedTasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                allTasks={allTasks}
                teamUsers={teamUsers}
                cellPad={cellPad}
                isCeo={isCeo}
                isManager={isManager}
                currentUserUid={uid}
                currentUserDept={currentUserProfile?.department}
                assigneeOptions={assigneeOptions}
                deptAssigneeOptions={deptAssigneeOptions}
                onSelectTask={onSelectTask}
                onToggleStatus={onToggleStatus}
                onUpdateTask={onUpdateTask}
                onDeleteRequest={onDeleteRequest}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
