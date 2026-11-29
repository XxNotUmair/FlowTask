import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  X,
  CheckCircle2,
  Circle,
  Plus,
  Trash2,
  Send,
  Calendar,
  Building2,
  User,
  UserCheck,
  MessageSquare,
  History,
  RotateCcw,
  Check,
  AlertCircle,
  ListChecks,
  Paperclip,
  Download,
  FileText,
  LockKeyhole,
  Eye,
  Pencil,
} from 'lucide-react';
import {
  TaskEntity,
  WorkflowStatus,
  AndroidTaskPriority,
  ProjectEntity,
  WorkflowUser,
  TaskComment,
  TaskActivity,
  SubtaskItem,
  PresenceUser,
  TaskAttachment,
  STATUS_ORDER,
  STATUS_LABELS,
  PRIORITY_LABELS,
} from '../types/flowTask';
import { CreateTaskInput } from '../firebase/useFlowTaskData';
import { getTaskDateString, isTaskOverdue } from '../utils/taskCalculations';
import { useToast } from './ToastContext';
import { PresenceAvatars } from './PresenceAvatars';

interface TaskDetailDrawerProps {
  task: TaskEntity | null;
  tasks: TaskEntity[];
  isOpen: boolean;
  onClose: () => void;
  projects: ProjectEntity[];
  teamUsers: WorkflowUser[];
  currentUserProfile: WorkflowUser | null;
  onUpdateTask: (
    taskId: string,
    partial: Partial<CreateTaskInput>,
    options?: { revisionNote?: string; allowBlocked?: boolean }
  ) => Promise<void>;
  onDeleteRequest: (task: TaskEntity) => void;
  subscribeToTaskComments: (
    taskId: string,
    onData: (comments: TaskComment[]) => void,
    onError?: (msg: string) => void
  ) => () => void;
  onAddComment: (
    taskId: string,
    text: string,
    type?: 'comment' | 'activity' | 'revision'
  ) => Promise<void>;
  subscribeToTaskActivity: (
    taskId: string,
    onData: (activity: TaskActivity[]) => void,
    onError?: (msg: string) => void
  ) => () => void;
  presence: PresenceUser[];
  onUploadAttachment: (taskId: string, file: File) => Promise<TaskAttachment>;
  onDeleteAttachment: (taskId: string, attachment: TaskAttachment) => Promise<void>;
}

function formatCommentTime(millis: number): string {
  if (!millis) return 'Just now';
  const d = new Date(millis);
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatRelativeTime(millis: number): string {
  const seconds = Math.max(0, Math.floor((Date.now() - millis) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function formatFileSize(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function dependencyWouldCreateCycle(taskId: string, dependencyId: string, tasks: TaskEntity[]): boolean {
  const pending = [dependencyId];
  const visited = new Set<string>();
  while (pending.length > 0) {
    const currentId = pending.pop()!;
    if (currentId === taskId) return true;
    if (visited.has(currentId)) continue;
    visited.add(currentId);
    const current = tasks.find((candidate) => candidate.id === currentId);
    pending.push(...(current?.blockedBy || []));
  }
  return false;
}

export const TaskDetailDrawer: React.FC<TaskDetailDrawerProps> = ({
  task,
  tasks,
  isOpen,
  onClose,
  projects,
  teamUsers,
  currentUserProfile,
  onUpdateTask,
  onDeleteRequest,
  subscribeToTaskComments,
  onAddComment,
  subscribeToTaskActivity,
  presence,
  onUploadAttachment,
  onDeleteAttachment,
}) => {
  const { showToast } = useToast();

  // Inline editable fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<AndroidTaskPriority>('MEDIUM');
  const [dueDate, setDueDate] = useState('');
  const [department, setDepartment] = useState('');
  const [assignedTo, setAssignedTo] = useState('');

  // Subtasks
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [savingField, setSavingField] = useState(false);

  // Revision composer
  const [showRevisionInput, setShowRevisionInput] = useState(false);
  const [revisionNote, setRevisionNote] = useState('');

  // Comments & activity log
  const [comments, setComments] = useState<TaskComment[]>([]);
  const [activity, setActivity] = useState<TaskActivity[]>([]);
  const [detailTab, setDetailTab] = useState<'comments' | 'activity'>('comments');
  const [commentText, setCommentText] = useState('');
  const [sendingComment, setSendingComment] = useState(false);
  const [descriptionMode, setDescriptionMode] = useState<'edit' | 'preview'>('edit');
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!task) return;
    setTitle(task.title || '');
    setDescription(task.description || '');
    setPriority(task.priority || 'MEDIUM');
    setDueDate(getTaskDateString(task));
    setDepartment(task.department || 'Engineering');
    setAssignedTo(task.assignedTo || '');
    setShowRevisionInput(false);
    setRevisionNote('');
    setNewSubtaskTitle('');
    setDescriptionMode('edit');
    setDetailTab('comments');
  }, [task]);

  useEffect(() => {
    if (!isOpen || !task) {
      setComments([]);
      return;
    }
    const unsub = subscribeToTaskComments(task.id, setComments);
    return () => unsub();
  }, [isOpen, task?.id, subscribeToTaskComments]);

  useEffect(() => {
    if (!isOpen || !task) {
      setActivity([]);
      return;
    }
    return subscribeToTaskActivity(task.id, setActivity);
  }, [isOpen, task?.id, subscribeToTaskActivity]);

  if (!isOpen || !task) return null;

  const role = currentUserProfile?.role;
  const uid = currentUserProfile?.uid;
  const isCeo = !currentUserProfile || role === 'ceo';
  const isManager = role === 'manager';
  const isCompleted = task.status === 'COMPLETED';
  const isManagerInDept = Boolean(
    isManager && currentUserProfile?.department === task.department
  );

  // Permission rules matching firestore.rules
  const canEditCoreFields = isCeo || (!isCompleted && isManagerInDept);
  const canChangeDepartment = isCeo;
  const canReassign = isCeo || (!isCompleted && isManagerInDept);
  const canProgressStatus =
    isCeo || (!isCompleted && (isManagerInDept || task.assignedTo === uid));
  const canApproveOrReject = isCeo || (!isCompleted && isManagerInDept);
  const canEditSubtasks =
    isCeo || (!isCompleted && (isManagerInDept || task.assignedTo === uid));
  const canEditDependencies = isCeo || (!isCompleted && isManagerInDept);
  const canDelete = isCeo;
  const unresolvedDependencies = (task.blockedBy || []).filter((id) => {
    const dependency = tasks.find((candidate) => candidate.id === id);
    return !dependency || dependency.status !== 'COMPLETED';
  });
  const isBlocked = unresolvedDependencies.length > 0;

  const overdue = isTaskOverdue(task);
  const subtasks = task.subtasks || [];
  const completedSubtasks = subtasks.filter((s) => s.completed).length;
  const subtaskPercent =
    subtasks.length > 0 ? Math.round((completedSubtasks / subtasks.length) * 100) : 0;

  const availableAssignees = isManager && currentUserProfile
    ? teamUsers.filter((u) => u.department === currentUserProfile.department)
    : teamUsers;

  const handleUpload = async (files: FileList | File[]) => {
    const selectedFiles = Array.from(files);
    if (!selectedFiles.length) return;
    setUploadingFiles(true);
    try {
      for (const file of selectedFiles) {
        await onUploadAttachment(task.id, file);
      }
      showToast({ title: selectedFiles.length === 1 ? 'Attachment uploaded' : 'Attachments uploaded' });
    } catch (err) {
      showToast({
        title: 'Unable to upload attachment',
        description: err instanceof Error ? err.message : undefined,
        type: 'error',
      });
    } finally {
      setUploadingFiles(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSaveTitle = async () => {
    const clean = title.trim();
    if (!clean || clean === task.title || !canEditCoreFields) {
      setTitle(task.title);
      return;
    }
    setSavingField(true);
    try {
      await onUpdateTask(task.id, { title: clean });
      showToast({ title: 'Task title updated' });
    } catch (err) {
      showToast({
        title: 'Failed to update title',
        description: err instanceof Error ? err.message : undefined,
        type: 'error',
      });
    } finally {
      setSavingField(false);
    }
  };

  const handleSaveDescription = async () => {
    const clean = description.trim();
    if (clean === (task.description || '').trim() || !canEditCoreFields) return;
    setSavingField(true);
    try {
      await onUpdateTask(task.id, { description: clean });
      showToast({ title: 'Description saved' });
    } catch (err) {
      showToast({
        title: 'Failed to update description',
        description: err instanceof Error ? err.message : undefined,
        type: 'error',
      });
    } finally {
      setSavingField(false);
    }
  };

  const handleFieldChange = async (partial: Partial<CreateTaskInput>, label: string) => {
    setSavingField(true);
    try {
      await onUpdateTask(task.id, partial);
      showToast({ title: `${label} updated` });
    } catch (err) {
      showToast({
        title: `Could not update ${label.toLowerCase()}`,
        description: err instanceof Error ? err.message : undefined,
        type: 'error',
      });
    } finally {
      setSavingField(false);
    }
  };

  const handleStatusChange = async (nextStatus: WorkflowStatus) => {
    if (nextStatus === task.status || !canProgressStatus) return;
    if (isCompleted && !isCeo) return;
    const allowBlocked =
      isBlocked &&
      (nextStatus === 'IN_PROGRESS' || nextStatus === 'COMPLETED') &&
      window.confirm('This task is blocked by unfinished prerequisites. Move it anyway?');
    if (
      isBlocked &&
      (nextStatus === 'IN_PROGRESS' || nextStatus === 'COMPLETED') &&
      !allowBlocked
    ) return;
    setSavingField(true);
    try {
      await onUpdateTask(task.id, { status: nextStatus }, { allowBlocked });
      showToast({
        title: `Moved to ${STATUS_LABELS[nextStatus]}`,
        description: task.title,
      });
    } catch (err) {
      showToast({
        title: 'Status update failed',
        description: err instanceof Error ? err.message : undefined,
        type: 'error',
      });
    } finally {
      setSavingField(false);
    }
  };

  const handleSendBackForRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revisionNote.trim()) return;
    const allowBlocked =
      isBlocked &&
      window.confirm('This task is blocked by unfinished prerequisites. Send it back to In Progress anyway?');
    if (isBlocked && !allowBlocked) return;
    setSavingField(true);
    try {
      await onUpdateTask(
        task.id,
        { status: 'IN_PROGRESS' },
        { revisionNote: revisionNote.trim(), allowBlocked }
      );
      setRevisionNote('');
      setShowRevisionInput(false);
      showToast({
        title: 'Sent back for revision',
        description: 'Revision note logged to task activity.',
        type: 'info',
      });
    } catch (err) {
      showToast({
        title: 'Failed to send back for revision',
        description: err instanceof Error ? err.message : undefined,
        type: 'error',
      });
    } finally {
      setSavingField(false);
    }
  };

  const handleAddSubtask = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newSubtaskTitle.trim();
    if (!clean || !canEditSubtasks) return;
    const nextItem: SubtaskItem = {
      id: 'sub_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      title: clean.slice(0, 200),
      completed: false,
    };
    setNewSubtaskTitle('');
    try {
      await onUpdateTask(task.id, { subtasks: [...subtasks, nextItem] });
      showToast({ title: 'Checklist item added' });
    } catch (err) {
      showToast({
        title: 'Could not add checklist item',
        description: err instanceof Error ? err.message : undefined,
        type: 'error',
      });
    }
  };

  const handleToggleSubtask = async (subId: string) => {
    if (!canEditSubtasks) return;
    const next = subtasks.map((s) =>
      s.id === subId ? { ...s, completed: !s.completed } : s
    );
    try {
      await onUpdateTask(task.id, { subtasks: next });
    } catch (err) {
      showToast({
        title: 'Could not update checklist item',
        description: err instanceof Error ? err.message : undefined,
        type: 'error',
      });
    }
  };

  const handleRemoveSubtask = async (subId: string) => {
    if (!canEditSubtasks) return;
    const next = subtasks.filter((s) => s.id !== subId);
    try {
      await onUpdateTask(task.id, { subtasks: next });
    } catch (err) {
      showToast({
        title: 'Could not remove checklist item',
        description: err instanceof Error ? err.message : undefined,
        type: 'error',
      });
    }
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = commentText.trim();
    if (!clean) return;
    setSendingComment(true);
    try {
      await onAddComment(task.id, clean, 'comment');
      setCommentText('');
      showToast({ title: 'Comment posted' });
    } catch (err) {
      showToast({
        title: 'Failed to post comment',
        description: err instanceof Error ? err.message : undefined,
        type: 'error',
      });
    } finally {
      setSendingComment(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px] transition-opacity"
        onClick={onClose}
      />

      {/* Slide-over panel */}
      <aside
        className="relative z-10 w-full max-w-2xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col animate-in slide-in-from-right duration-200"
        aria-label="Task Details"
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-xs font-mono text-slate-500 uppercase tracking-wider">
              {task.department}
            </span>
            <span className="text-slate-300">/</span>
            <span
              className={`text-xs font-semibold ${
                isCompleted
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
            {overdue && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 ml-1">
                <AlertCircle className="w-3.5 h-3.5" />
                Overdue
              </span>
            )}
            {isBlocked && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-800">
                <LockKeyhole className="h-3.5 w-3.5" /> Blocked
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <PresenceAvatars users={presence} currentUid={uid} taskId={task.id} />
            {canDelete && (
              <button
                type="button"
                onClick={() => onDeleteRequest(task)}
                className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                title="Delete Task"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              aria-label="Close task drawer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Inline Editable Title */}
          <div>
            <input
              type="text"
              value={title}
              disabled={!canEditCoreFields || savingField}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={handleSaveTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.currentTarget.blur();
                }
              }}
              className="w-full text-lg sm:text-xl font-bold text-slate-900 bg-transparent border border-transparent hover:border-slate-200 focus:border-indigo-500 focus:bg-slate-50/60 rounded-xl px-2.5 py-1.5 -mx-2.5 focus:outline-none transition-colors disabled:opacity-80"
              placeholder="Task title"
            />
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                Assigned by <strong className="text-slate-700 font-medium">{task.assignedByName}</strong>
              </span>
              <span className="text-slate-300">·</span>
              <span className="tabular-nums">
                Created {formatCommentTime(task.createdAtMillis)}
              </span>
            </div>
          </div>

          {/* Workflow Status Progression */}
          <div className="bg-slate-50/80 rounded-2xl p-4 border border-slate-200/70 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Workflow Stage
              </span>
              {isCompleted && !isCeo && (
                <span className="text-[11px] text-slate-500">
                  Completed tasks can only be reopened by CEO
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {STATUS_ORDER.map((st, idx) => {
                const isActive = task.status === st;
                const isDisabled = !canProgressStatus || (isCompleted && !isCeo);
                return (
                  <button
                    key={st}
                    type="button"
                    disabled={isDisabled || savingField}
                    onClick={() => handleStatusChange(st)}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-all disabled:opacity-50 ${
                      isActive
                        ? st === 'COMPLETED'
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                          : st === 'IN_REVIEW'
                          ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                          : st === 'IN_PROGRESS'
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                          : 'bg-slate-800 text-white border-slate-800 shadow-xs'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300 hover:text-indigo-700'
                    }`}
                  >
                    <span className="tabular-nums text-[10px] opacity-75">
                      {idx + 1}.
                    </span>
                    <span>{STATUS_LABELS[st]}</span>
                  </button>
                );
              })}
            </div>

            {/* Manager / CEO Review Controls */}
            {task.status === 'IN_REVIEW' && canApproveOrReject && (
              <div className="pt-2 border-t border-slate-200/80 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-amber-800">
                    Waiting for Manager/CEO approval
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowRevisionInput(!showRevisionInput)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-amber-300 bg-white text-amber-800 hover:bg-amber-50 transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Send Back</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStatusChange('COMPLETED')}
                      disabled={savingField}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Approve & Complete</span>
                    </button>
                  </div>
                </div>

                {showRevisionInput && (
                  <form onSubmit={handleSendBackForRevision} className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={revisionNote}
                      onChange={(e) => setRevisionNote(e.target.value)}
                      placeholder="Explain what needs revision..."
                      className="flex-1 px-3 py-1.5 text-xs bg-white border border-amber-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                    />
                    <button
                      type="submit"
                      disabled={savingField || !revisionNote.trim()}
                      className="px-3 py-1.5 text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white rounded-xl disabled:opacity-50"
                    >
                      Post Revision
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>

          {/* Inline Metadata Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Priority
              </label>
              <select
                value={priority}
                disabled={!canEditCoreFields || savingField}
                onChange={(e) => {
                  const val = e.target.value as AndroidTaskPriority;
                  setPriority(val);
                  handleFieldChange({ priority: val }, 'Priority');
                }}
                className="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-indigo-500 text-slate-800 disabled:opacity-60"
              >
                <option value="LOW">{PRIORITY_LABELS.LOW}</option>
                <option value="MEDIUM">{PRIORITY_LABELS.MEDIUM}</option>
                <option value="HIGH">{PRIORITY_LABELS.HIGH}</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Due Date
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="date"
                  value={dueDate}
                  disabled={!canEditCoreFields || savingField}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDueDate(val);
                    handleFieldChange({ dueDate: val || null }, 'Due date');
                  }}
                  className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-indigo-500 text-slate-800 tabular-nums disabled:opacity-60"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Department
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  value={department}
                  disabled={!canChangeDepartment || savingField}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDepartment(val);
                    handleFieldChange({ department: val }, 'Department');
                  }}
                  className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-indigo-500 text-slate-800 disabled:opacity-60"
                >
                  {Array.from(
                    new Set([...projects.map((p) => p.name), department])
                  ).map((deptName) => (
                    <option key={deptName} value={deptName}>
                      {deptName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Assignee
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  value={assignedTo}
                  disabled={!canReassign || savingField}
                  onChange={(e) => {
                    const nextUid = e.target.value;
                    const matched = teamUsers.find((u) => u.uid === nextUid);
                    setAssignedTo(nextUid);
                    handleFieldChange(
                      {
                        assignedTo: nextUid,
                        assignedToName: matched?.name || task.assignedToName,
                      },
                      'Assignee'
                    );
                  }}
                  className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-indigo-500 text-slate-800 disabled:opacity-60"
                >
                  {availableAssignees.length === 0 ? (
                    <option value={assignedTo}>{task.assignedToName}</option>
                  ) : (
                    availableAssignees.map((member) => (
                      <option key={member.uid} value={member.uid}>
                        {member.name} ({member.department})
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>
          </div>

          {/* Description */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Description · Markdown
              </label>
              <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                <button type="button" onClick={() => setDescriptionMode('edit')} className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold ${descriptionMode === 'edit' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500'}`}>
                  <Pencil className="h-3 w-3" /> Edit
                </button>
                <button type="button" onClick={() => setDescriptionMode('preview')} className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold ${descriptionMode === 'preview' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500'}`}>
                  <Eye className="h-3 w-3" /> Preview
                </button>
              </div>
            </div>
            {descriptionMode === 'edit' ? (
              <textarea
                rows={5}
                value={description}
                disabled={!canEditCoreFields || savingField}
                onChange={(e) => setDescription(e.target.value)}
                onBlur={handleSaveDescription}
                placeholder={'Add assignment scope, deliverables, or instructions...\n\n# Heading  **bold**  - [ ] checklist'}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm leading-relaxed text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none disabled:opacity-70"
              />
            ) : (
              <div className="markdown-preview min-h-24 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
                {description.trim() ? (
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{description}</ReactMarkdown>
                ) : <p className="text-slate-400">No description yet.</p>}
              </div>
            )}
          </div>

          {/* Subtasks / Checklist */}
          <div className="bg-slate-50/70 rounded-2xl p-4 border border-slate-200/70 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ListChecks className="w-4 h-4 text-indigo-600" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Subtasks Checklist
                </h4>
              </div>
              <span className="text-xs font-semibold text-slate-600 tabular-nums">
                {completedSubtasks}/{subtasks.length} ({subtaskPercent}%)
              </span>
            </div>

            {subtasks.length > 0 && (
              <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-600 rounded-full transition-all duration-300"
                  style={{ width: `${subtaskPercent}%` }}
                />
              </div>
            )}

            <div className="space-y-1.5">
              {subtasks.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-xl border border-slate-200/70 group"
                >
                  <button
                    type="button"
                    disabled={!canEditSubtasks}
                    onClick={() => handleToggleSubtask(item.id)}
                    className="flex items-center gap-2.5 flex-1 text-left min-w-0 disabled:opacity-60"
                  >
                    {item.completed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-400 flex-shrink-0" />
                    )}
                    <span
                      className={`text-xs sm:text-sm truncate ${
                        item.completed
                          ? 'line-through text-slate-400'
                          : 'text-slate-800 font-medium'
                      }`}
                    >
                      {item.title}
                    </span>
                  </button>
                  {canEditSubtasks && (
                    <button
                      type="button"
                      onClick={() => handleRemoveSubtask(item.id)}
                      className="p-1 rounded-lg text-slate-300 hover:text-rose-600 hover:bg-rose-50 transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100"
                      aria-label="Remove subtask"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {canEditSubtasks && (
              <form onSubmit={handleAddSubtask} className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={newSubtaskTitle}
                  onChange={(e) => setNewSubtaskTitle(e.target.value)}
                  placeholder="Add a step or checklist item..."
                  className="flex-1 px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500 text-slate-800"
                />
                <button
                  type="submit"
                  disabled={!newSubtaskTitle.trim()}
                  className="inline-flex items-center gap-1 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl disabled:opacity-40 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </form>
            )}
          </div>

          {/* Dependencies */}
          <section className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
            <div className="mb-2 flex items-center justify-between">
              <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                <LockKeyhole className="h-4 w-4 text-amber-600" /> Dependencies
              </h4>
              <span className="text-[11px] text-slate-500">{(task.blockedBy || []).length} prerequisite(s)</span>
            </div>
            {isBlocked && <p className="mb-2 text-xs font-medium text-amber-800">This task is waiting for {unresolvedDependencies.length} unfinished prerequisite(s).</p>}
            <div className="max-h-36 space-y-1 overflow-y-auto">
              {tasks.filter((candidate) => candidate.id !== task.id).map((candidate) => (
                <label key={candidate.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-slate-700 hover:bg-white/70">
                  <input
                    type="checkbox"
                    checked={(task.blockedBy || []).includes(candidate.id)}
                    disabled={!canEditDependencies || savingField}
                    onChange={(event) => {
                      const dependencies = new Set(task.blockedBy || []);
                      if (event.target.checked) {
                        if (dependencyWouldCreateCycle(task.id, candidate.id, tasks)) {
                          showToast({ title: 'Dependency cycle detected', description: 'Choose a prerequisite that does not depend on this task.', type: 'error' });
                          return;
                        }
                        dependencies.add(candidate.id);
                      }
                      else dependencies.delete(candidate.id);
                      void handleFieldChange({ blockedBy: Array.from(dependencies) }, 'Dependencies');
                    }}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="min-w-0 flex-1 truncate">{candidate.title}</span>
                  <span className={candidate.status === 'COMPLETED' ? 'text-emerald-700' : 'text-amber-700'}>{STATUS_LABELS[candidate.status]}</span>
                </label>
              ))}
              {tasks.filter((candidate) => candidate.id !== task.id).length === 0 && <p className="px-2 py-2 text-xs text-slate-500">No other tasks are available to link.</p>}
            </div>
          </section>

          {/* File attachments */}
          <section
            className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              if (canEditSubtasks) void handleUpload(event.dataTransfer.files);
            }}
          >
            <div className="mb-3 flex items-center justify-between">
              <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                <Paperclip className="h-4 w-4 text-indigo-600" /> Attachments
              </h4>
              {canEditSubtasks && (
                <button type="button" disabled={uploadingFiles} onClick={() => fileInputRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
                  <Plus className="h-3 w-3" /> {uploadingFiles ? 'Uploading…' : 'Upload'}
                </button>
              )}
              <input ref={fileInputRef} type="file" multiple className="hidden" onChange={(event) => event.target.files && void handleUpload(event.target.files)} />
            </div>
            {(task.attachments || []).length ? (
              <div className="space-y-2">
                {(task.attachments || []).map((attachment) => (
                  <div key={attachment.id} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
                    <FileText className="h-4 w-4 shrink-0 text-slate-400" />
                    <div className="min-w-0 flex-1">
                      <a href={attachment.downloadURL} target="_blank" rel="noreferrer" className="block truncate text-xs font-semibold text-indigo-700 hover:underline">{attachment.name}</a>
                      <span className="text-[10px] text-slate-500">{formatFileSize(attachment.size)}</span>
                    </div>
                    <a href={attachment.downloadURL} target="_blank" rel="noreferrer" download={attachment.name} aria-label={`Download ${attachment.name}`} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
                      <Download className="h-3.5 w-3.5" />
                    </a>
                    {(isCeo || attachment.uploadedBy === uid) && (
                      <button type="button" onClick={async () => {
                        try {
                          await onDeleteAttachment(task.id, attachment);
                          showToast({ title: 'Attachment removed' });
                        } catch (error) {
                          showToast({ title: 'Could not remove attachment', description: error instanceof Error ? error.message : undefined, type: 'error' });
                        }
                      }} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label={`Delete ${attachment.name}`}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : <p className="text-xs text-slate-500">Drop files here or upload design assets and specs.</p>}
          </section>

          {/* Comments and mutation changelog */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1" role="tablist" aria-label="Task updates">
                <button type="button" role="tab" aria-selected={detailTab === 'comments'} onClick={() => setDetailTab('comments')} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${detailTab === 'comments' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500'}`}>
                  <MessageSquare className="h-3.5 w-3.5" /> Comments
                </button>
                <button type="button" role="tab" aria-selected={detailTab === 'activity'} onClick={() => setDetailTab('activity')} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${detailTab === 'activity' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500'}`}>
                  <History className="h-3.5 w-3.5" /> Activity
                </button>
              </div>
              <span className="text-xs text-slate-500 tabular-nums">
                {detailTab === 'comments' ? comments.length : activity.length} {detailTab === 'comments' ? 'comment(s)' : 'change(s)'}
              </span>
            </div>

            {detailTab === 'comments' ? (
            <>
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {comments.length === 0 ? (
                <div className="text-center py-6 bg-slate-50/70 rounded-2xl border border-dashed border-slate-200 text-xs text-slate-500">
                  No updates yet. Post a comment or update task status to log activity.
                </div>
              ) : (
                comments.map((entry) => {
                  const isActivity = entry.type === 'activity';
                  const isRevision = entry.type === 'revision';
                  return (
                    <div
                      key={entry.id}
                      className={`rounded-2xl p-3 border text-xs ${
                        isRevision
                          ? 'bg-amber-50/80 border-amber-200 text-amber-950'
                          : isActivity
                          ? 'bg-slate-50 border-slate-200/60 text-slate-600'
                          : 'bg-white border-slate-200 text-slate-800 shadow-2xs'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {isActivity && (
                            <History className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                          )}
                          {isRevision && (
                            <RotateCcw className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                          )}
                          <span className="font-semibold text-slate-900 truncate">
                            {entry.authorName}
                          </span>
                          <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                            {entry.authorRole}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400 tabular-nums flex-shrink-0">
                          {formatCommentTime(entry.createdAtMillis)}
                        </span>
                      </div>
                      <p className="leading-relaxed whitespace-pre-wrap break-words">
                        {entry.text}
                      </p>
                    </div>
                  );
                })
              )}
            </div>

            {/* New comment composer */}
            <form onSubmit={handleSubmitComment} className="flex gap-2 pt-1">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Write an update, blocker, or comment..."
                className="flex-1 px-3.5 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-indigo-500 text-slate-800"
              />
              <button
                type="submit"
                disabled={sendingComment || !commentText.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-xs disabled:opacity-40 transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{sendingComment ? 'Sending...' : 'Post'}</span>
              </button>
            </form>
            </>
            ) : (
              <div className="max-h-80 space-y-2 overflow-y-auto pr-1" role="tabpanel">
                {activity.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 py-6 text-center text-xs text-slate-500">
                    No task changes recorded yet.
                  </div>
                ) : activity.map((entry) => (
                  <article key={entry.id} className="flex gap-2.5 rounded-xl border border-slate-200 bg-white p-3">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white" style={{ backgroundColor: entry.actorAvatar || '#6366f1' }}>
                      {entry.actorName.split(/\s+/).slice(0, 2).map((part) => part[0] || '').join('').toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs leading-relaxed text-slate-700">
                        <strong className="font-semibold text-slate-900">{entry.actorName}</strong>{' '}
                        {entry.message.replace(`${entry.actorName} `, '')}
                      </p>
                      <p className="mt-1 text-[10px] text-slate-400" title={formatCommentTime(entry.createdAtMillis)}>
                        {formatRelativeTime(entry.createdAtMillis)}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
};
