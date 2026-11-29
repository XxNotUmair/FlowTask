import React, { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  MoreVertical,
  Edit2,
  Trash2,
  Calendar,
  UserCheck,
  ListChecks,
  AlertCircle,
} from 'lucide-react';
import {
  TaskEntity,
  AndroidTaskPriority,
  WorkflowUser,
  STATUS_LABELS,
} from '../types/flowTask';
import { getTaskDateString, isTaskOverdue } from '../utils/taskCalculations';

interface TaskCardProps {
  task: TaskEntity;
  currentUserProfile?: WorkflowUser | null;
  onEdit: (task: TaskEntity) => void;
  onDelete: (task: TaskEntity) => void;
  onToggleStatus: (taskId: string) => void;
}

const getPriorityBadge = (priority: AndroidTaskPriority) => {
  switch (priority) {
    case 'HIGH':
      return {
        label: 'High',
        text: 'text-rose-700',
        dot: 'bg-rose-500',
      };
    case 'MEDIUM':
      return {
        label: 'Med',
        text: 'text-amber-700',
        dot: 'bg-amber-500',
      };
    default:
      return {
        label: 'Low',
        text: 'text-slate-600',
        dot: 'bg-slate-400',
      };
  }
};

export const TaskCard: React.FC<TaskCardProps> = ({
  task,
  currentUserProfile,
  onEdit,
  onDelete,
  onToggleStatus,
}) => {
  const [showMenu, setShowMenu] = useState(false);

  const isCompleted = task.status === 'COMPLETED';
  const overdue = isTaskOverdue(task);
  const priorityInfo = getPriorityBadge(task.priority);
  const dateString = getTaskDateString(task);
  const department = task.department || task.category;
  const assignee = task.assignedToName || task.assigneeName;

  const role = currentUserProfile?.role;
  const uid = currentUserProfile?.uid;
  const isCeo = !currentUserProfile || role === 'ceo';
  const isManagerInDept =
    role === 'manager' && task.department === currentUserProfile?.department;
  const isSelfAssignedOwner =
    uid && task.assignedBy === uid && task.assignedTo === uid;

  const canToggleStatus =
    isCeo || (!isCompleted && (isManagerInDept || task.assignedTo === uid));
  const canEdit =
    isCeo || (!isCompleted && (isManagerInDept || isSelfAssignedOwner));
  const canDelete = isCeo || isManagerInDept || isSelfAssignedOwner;

  const getInitials = (name?: string) => {
    if (!name) return 'FT';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  return (
    <div
      onClick={() => onEdit(task)}
      className={`relative rounded-2xl p-4 sm:p-5 border transition-all duration-200 hover:shadow-md cursor-pointer ${
        isCompleted
          ? 'opacity-75 bg-slate-50/90 border-slate-200'
          : 'border-slate-900/10 hover:border-slate-900/20 shadow-xs'
      }`}
      style={{
        backgroundColor:
          !isCompleted && task.cardColorHex ? task.cardColorHex : undefined,
      }}
    >
      {/* Top Header: Status Checkbox, Department / Priority & Menu */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <button
            type="button"
            disabled={!canToggleStatus}
            onClick={(e) => {
              e.stopPropagation();
              onToggleStatus(task.id);
            }}
            className="text-slate-600 hover:text-indigo-600 transition-colors focus:outline-none disabled:opacity-40 disabled:cursor-not-allowed"
            aria-label={isCompleted ? 'Mark incomplete' : 'Mark completed'}
            title={
              !canToggleStatus
                ? 'Completed tasks can only be reopened by CEO'
                : isCompleted
                ? 'Reopen task'
                : 'Complete task'
            }
          >
            {isCompleted ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 fill-emerald-100" />
            ) : (
              <Circle className="w-5 h-5 text-slate-500 hover:text-indigo-600" />
            )}
          </button>

          {department && (
            <span className="text-[11px] font-semibold text-slate-700 truncate">
              {department}
            </span>
          )}

          <span className="text-slate-400 text-[11px]">·</span>

          <span
            className={`inline-flex items-center gap-1 text-[11px] font-bold ${priorityInfo.text}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${priorityInfo.dot}`} />
            {priorityInfo.label}
          </span>

          {task.status === 'IN_REVIEW' && (
            <>
              <span className="text-slate-400 text-[11px]">·</span>
              <span className="text-[11px] font-semibold text-amber-800">
                {STATUS_LABELS.IN_REVIEW}
              </span>
            </>
          )}
        </div>

        {/* Action Menu */}
        {(canEdit || canDelete || task.assignedTo === uid) && (
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setShowMenu(!showMenu)}
              className="p-1 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-black/5 transition-colors"
              aria-label="Task options"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {showMenu && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowMenu(false)}
                />
                <div className="absolute right-0 mt-1 w-36 bg-white rounded-xl shadow-lg border border-slate-100 p-1 z-50">
                  <button
                    type="button"
                    onClick={() => {
                      setShowMenu(false);
                      onEdit(task);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-50 rounded-lg text-left font-medium"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Open Details</span>
                  </button>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMenu(false);
                        onDelete(task);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs text-rose-600 hover:bg-rose-50 rounded-lg text-left font-medium"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Title & Description */}
      <h3
        className={`font-semibold text-sm sm:text-base text-slate-900 leading-snug mb-1 ${
          isCompleted ? 'line-through text-slate-500' : ''
        }`}
      >
        {task.title}
      </h3>

      {task.description && (
        <p className="text-xs text-slate-600 line-clamp-2 mb-3 leading-relaxed">
          {task.description}
        </p>
      )}

      {/* Footer Info: Due date, Subtasks, Assigned By, and Assignee Avatar */}
      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-black/5 text-xs text-slate-600">
        <div className="flex items-center gap-2.5 flex-wrap min-w-0">
          {dateString && (
            <div
              className={`inline-flex items-center gap-1 text-[11px] font-medium tabular-nums ${
                overdue ? 'text-rose-700 font-semibold' : 'text-slate-700'
              }`}
            >
              {overdue ? (
                <AlertCircle className="w-3 h-3 text-rose-600" />
              ) : (
                <Calendar className="w-3 h-3 text-slate-500" />
              )}
              <span>{dateString}</span>
            </div>
          )}

          {task.checklistTotal > 0 && (
            <div className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-700 tabular-nums">
              <ListChecks className="w-3 h-3 text-slate-500" />
              <span>
                {task.checklistCompleted}/{task.checklistTotal}
              </span>
            </div>
          )}

          {task.assignedByName && (
            <div
              className="inline-flex items-center gap-1 text-[11px] text-slate-600 truncate max-w-[130px]"
              title={`Assigned by ${task.assignedByName}`}
            >
              <UserCheck className="w-3 h-3 text-slate-400 flex-shrink-0" />
              <span className="truncate">by {task.assignedByName}</span>
            </div>
          )}
        </div>

        {/* Assigned Avatar / Name */}
        <div
          className="flex items-center gap-1.5 flex-shrink-0"
          title={assignee ? `Assigned to ${assignee}` : 'Unassigned'}
        >
          {assignee && (
            <span className="text-[11px] font-medium text-slate-700 hidden sm:inline max-w-[90px] truncate">
              {assignee.split(' ')[0]}
            </span>
          )}
          <div
            className="w-7 h-7 rounded-full text-white font-bold text-[10px] flex items-center justify-center shadow-xs"
            style={{ backgroundColor: task.assigneeColorHex || '#8B5CF6' }}
          >
            {getInitials(assignee)}
          </div>
        </div>
      </div>
    </div>
  );
};
