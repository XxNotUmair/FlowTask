import React, { useEffect, useState } from 'react';
import { DragDropContext, Draggable, Droppable, DropResult } from '@hello-pangea/dnd';
import {
  ChevronLeft,
  ChevronRight,
  Calendar,
  ListChecks,
  Trash2,
  AlertCircle,
  CheckCircle2,
  Circle,
  LockKeyhole,
} from 'lucide-react';
import {
  TaskEntity,
  WorkflowUser,
  WorkflowStatus,
  STATUS_ORDER,
  STATUS_LABELS,
  PRIORITY_LABELS,
  getDepartmentColor,
} from '../types/flowTask';
import { CreateTaskInput } from '../firebase/useFlowTaskData';
import { getTaskDateString, isTaskOverdue } from '../utils/taskCalculations';

interface KanbanBoardViewProps {
  tasks: TaskEntity[];
  allTasks: TaskEntity[];
  currentUserProfile: WorkflowUser | null;
  onSelectTask: (task: TaskEntity) => void;
  onUpdateTask: (taskId: string, partial: Partial<CreateTaskInput>) => Promise<void>;
  onToggleStatus: (taskId: string) => void;
  onDeleteRequest: (task: TaskEntity) => void;
}

const COLUMN_DOT: Record<WorkflowStatus, string> = {
  PENDING: 'bg-slate-400',
  IN_PROGRESS: 'bg-indigo-600',
  IN_REVIEW: 'bg-amber-500',
  COMPLETED: 'bg-emerald-500',
};

function getInitials(name?: string): string {
  if (!name) return 'FT';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export const KanbanBoardView: React.FC<KanbanBoardViewProps> = ({
  tasks,
  allTasks,
  currentUserProfile,
  onSelectTask,
  onUpdateTask,
  onToggleStatus,
  onDeleteRequest,
}) => {
  const [optimisticStatuses, setOptimisticStatuses] = useState<Record<string, WorkflowStatus>>({});

  useEffect(() => {
    setOptimisticStatuses((current) => {
      const next = { ...current };
      for (const [taskId, status] of Object.entries(current)) {
        if (tasks.some((task) => task.id === taskId && task.status === status)) delete next[taskId];
      }
      return next;
    });
  }, [tasks]);

  const role = currentUserProfile?.role;
  const uid = currentUserProfile?.uid;
  const isCeo = !currentUserProfile || role === 'ceo';
  const isManager = role === 'manager';

  const canMoveTask = (task: TaskEntity, targetStatus: WorkflowStatus) => {
    if (task.status === targetStatus) return false;
    if (task.status === 'COMPLETED' && !isCeo) return false;
    const isManagerInDept =
      isManager && task.department === currentUserProfile?.department;
    return isCeo || isManagerInDept || task.assignedTo === uid;
  };

  const canDragTask = (task: TaskEntity) => {
    const isManagerInDept = isManager && task.department === currentUserProfile?.department;
    return isCeo || (task.status !== 'COMPLETED' && (isManagerInDept || task.assignedTo === uid));
  };

  const handleDragEnd = async (result: DropResult) => {
    if (!result.destination) return;
    const task = tasks.find((candidate) => candidate.id === result.draggableId);
    const nextStatus = result.destination.droppableId as WorkflowStatus;
    if (!task || !STATUS_ORDER.includes(nextStatus) || !canMoveTask(task, nextStatus)) return;
    setOptimisticStatuses((current) => ({ ...current, [task.id]: nextStatus }));
    try {
      await onUpdateTask(task.id, { status: nextStatus });
    } catch (error) {
      setOptimisticStatuses((current) => {
        const next = { ...current };
        delete next[task.id];
        return next;
      });
      console.error('Unable to move task to the selected workflow stage:', error);
    }
  };

  return (
    <DragDropContext onDragEnd={handleDragEnd}>
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
      {STATUS_ORDER.map((colStatus, colIndex) => {
        const colTasks = tasks
          .map((task) => optimisticStatuses[task.id] ? { ...task, status: optimisticStatuses[task.id] } : task)
          .filter((t) => t.status === colStatus);

        return (
          <Droppable key={colStatus} droppableId={colStatus}>
            {(dropProvided, snapshot) => (
            <div
              ref={dropProvided.innerRef}
              {...dropProvided.droppableProps}
              className={`rounded-2xl p-3 border flex flex-col min-h-[460px] transition-colors ${
                snapshot.isDraggingOver
                  ? 'bg-indigo-50/70 border-indigo-300'
                  : 'bg-slate-200/50 border-slate-200/80'
              }`}
            >
            {/* Column Header */}
            <div className="flex items-center justify-between px-1.5 py-2 mb-2">
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${COLUMN_DOT[colStatus]}`} />
                <h3 className="font-bold text-xs uppercase tracking-wider text-slate-700">
                  {STATUS_LABELS[colStatus]}
                </h3>
              </div>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-white text-slate-700 shadow-2xs tabular-nums">
                {colTasks.length}
              </span>
            </div>

            {/* Cards */}
            <div className="space-y-3 flex-1">
              {colTasks.map((task, taskIndex) => (
                <Draggable
                  key={task.id}
                  draggableId={task.id}
                  index={taskIndex}
                  isDragDisabled={!canDragTask(task)}
                >
                  {(dragProvided, dragSnapshot) => {
                const isCompleted = task.status === 'COMPLETED';
                const overdue = isTaskOverdue(task);
                const dueStr = getTaskDateString(task);
                const isManagerInDept =
                  isManager && task.department === currentUserProfile?.department;
                const isSelfAssignedOwner =
                  uid && task.assignedBy === uid && task.assignedTo === uid;
                const canToggle =
                  isCeo ||
                  (!isCompleted && (isManagerInDept || task.assignedTo === uid));
                const canDelete = isCeo;
                const isBlocked = (task.blockedBy || []).some((id) => {
                  const blocker = allTasks.find((candidate) => candidate.id === id);
                  return !blocker || blocker.status !== 'COMPLETED';
                });

                const prevStatus = colIndex > 0 ? STATUS_ORDER[colIndex - 1] : null;
                const nextStatus =
                  colIndex < STATUS_ORDER.length - 1
                    ? STATUS_ORDER[colIndex + 1]
                    : null;

                return (
                  <div
                    ref={dragProvided.innerRef}
                    {...dragProvided.draggableProps}
                    {...dragProvided.dragHandleProps}
                    onClick={() => onSelectTask(task)}
                    className={`rounded-2xl p-3.5 border bg-white shadow-2xs hover:shadow-md transition-all cursor-pointer ${
                      dragSnapshot.isDragging
                        ? 'opacity-50 border-indigo-400'
                        : isCompleted
                        ? 'opacity-80 border-slate-200'
                        : 'border-slate-200/90 hover:border-indigo-300'
                    }`}
                  >
                    {/* Card top row */}
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <button
                          type="button"
                          disabled={!canToggle}
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleStatus(task.id);
                          }}
                          className="text-slate-400 hover:text-indigo-600 disabled:opacity-40 flex-shrink-0"
                          title={isCompleted ? 'Reopen task' : 'Complete task'}
                        >
                          {isCompleted ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <Circle className="w-4 h-4" />
                          )}
                        </button>
                        <span
                          className="w-2 h-2 rounded-full flex-shrink-0"
                          style={{ backgroundColor: getDepartmentColor(task.department) }}
                        />
                        <span className="text-[11px] font-medium text-slate-500 truncate">
                          {task.department}
                        </span>
                        {isBlocked && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-1.5 py-0.5 text-[9px] font-semibold text-amber-700" title="Waiting on unfinished prerequisites">
                            <LockKeyhole className="h-3 w-3" /> Blocked
                          </span>
                        )}
                      </div>

                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider flex-shrink-0 ${
                          task.priority === 'HIGH'
                            ? 'text-rose-600'
                            : task.priority === 'MEDIUM'
                            ? 'text-amber-600'
                            : 'text-slate-500'
                        }`}
                      >
                        {PRIORITY_LABELS[task.priority]}
                      </span>
                    </div>

                    {/* Title */}
                    <h4
                      className={`font-semibold text-sm leading-snug mb-1.5 ${
                        isCompleted ? 'line-through text-slate-400' : 'text-slate-900'
                      }`}
                    >
                      {task.title}
                    </h4>

                    {/* Metadata */}
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 mb-2.5">
                      <div className="flex items-center gap-2 min-w-0">
                        {dueStr && (
                          <span
                            className={`inline-flex items-center gap-1 tabular-nums ${
                              overdue ? 'text-rose-600 font-semibold' : ''
                            }`}
                          >
                            {overdue ? (
                              <AlertCircle className="w-3 h-3" />
                            ) : (
                              <Calendar className="w-3 h-3" />
                            )}
                            {dueStr}
                          </span>
                        )}
                        {task.checklistTotal > 0 && (
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <ListChecks className="w-3 h-3" />
                            {task.checklistCompleted}/{task.checklistTotal}
                          </span>
                        )}
                      </div>

                      {task.subtasks.length > 0 && (
                        <div className="mb-2 space-y-1" onClick={(event) => event.stopPropagation()}>
                          {task.subtasks.slice(0, 3).map((subtask) => (
                            <button
                              key={subtask.id}
                              type="button"
                              disabled={!canToggle || isCompleted}
                              onClick={() => onUpdateTask(task.id, {
                                subtasks: task.subtasks.map((item) =>
                                  item.id === subtask.id ? { ...item, completed: !item.completed } : item
                                ),
                              })}
                              className="flex w-full items-center gap-1.5 truncate text-left text-[11px] text-slate-600 disabled:opacity-60"
                            >
                              {subtask.completed ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" /> : <Circle className="h-3.5 w-3.5 shrink-0 text-slate-400" />}
                              <span className={subtask.completed ? 'truncate line-through text-slate-400' : 'truncate'}>{subtask.title}</span>
                            </button>
                          ))}
                          {task.subtasks.length > 3 && <span className="pl-5 text-[10px] text-slate-400">+{task.subtasks.length - 3} more</span>}
                        </div>
                      )}

                      <div
                        className="w-6 h-6 rounded-full text-white text-[10px] font-bold flex items-center justify-center flex-shrink-0"
                        style={{ backgroundColor: task.assigneeColorHex }}
                        title={task.assignedToName}
                      >
                        {getInitials(task.assignedToName)}
                      </div>
                    </div>

                    {/* One-click stage move & delete footer */}
                    <div
                      className="flex items-center justify-between pt-2 border-t border-slate-100"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center gap-1">
                        {prevStatus && canMoveTask(task, prevStatus) && (
                          <button
                            type="button"
                            onClick={() => onUpdateTask(task.id, { status: prevStatus })}
                            className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg text-[11px] font-medium text-slate-600 hover:bg-slate-100 transition-colors"
                            title={`Move back to ${STATUS_LABELS[prevStatus]}`}
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                            <span>{STATUS_LABELS[prevStatus]}</span>
                          </button>
                        )}
                        {nextStatus && canMoveTask(task, nextStatus) && (
                          <button
                            type="button"
                            onClick={() => onUpdateTask(task.id, { status: nextStatus })}
                            className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg text-[11px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 transition-colors"
                            title={`Move to ${STATUS_LABELS[nextStatus]}`}
                          >
                            <span>{STATUS_LABELS[nextStatus]}</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => onDeleteRequest(task)}
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          title="Delete task"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
                  }}
                </Draggable>
              ))}

              {colTasks.length === 0 && (
                <div className="h-28 rounded-2xl border border-dashed border-slate-300 flex items-center justify-center text-xs text-slate-400">
                  Drop tasks here
                </div>
              )}
              {dropProvided.placeholder}
            </div>
            </div>
            )}
          </Droppable>
        );
      })}
    </div>
    </DragDropContext>
  );
};
