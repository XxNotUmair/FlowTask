import React, { useState, useEffect } from 'react';
import {
  X,
  CheckSquare,
  Calendar,
  Building2,
  User,
  UserCheck,
  Plus,
  ListChecks,
} from 'lucide-react';
import {
  TaskEntity,
  AndroidTaskPriority,
  WorkflowStatus,
  ProjectEntity,
  WorkflowUser,
  SubtaskItem,
  STATUS_ORDER,
  STATUS_LABELS,
} from '../types/flowTask';
import { CreateTaskInput } from '../firebase/useFlowTaskData';
import { getTaskDateString, getTodayDateString } from '../utils/taskCalculations';

interface TaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  taskToEdit?: TaskEntity | null;
  projects: ProjectEntity[];
  teamUsers: WorkflowUser[];
  currentUserProfile: WorkflowUser | null;
  defaultDate?: string;
  defaultProjectName?: string;
  onSaveTask: (taskData: CreateTaskInput, editingId?: string) => Promise<void>;
}

export const TaskModal: React.FC<TaskModalProps> = ({
  isOpen,
  onClose,
  taskToEdit,
  projects,
  teamUsers,
  currentUserProfile,
  defaultDate,
  defaultProjectName,
  onSaveTask,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<WorkflowStatus>('PENDING');
  const [department, setDepartment] = useState('Engineering');
  const [priority, setPriority] = useState<AndroidTaskPriority>('MEDIUM');
  const [assignedTo, setAssignedTo] = useState('');
  const [assignedToName, setAssignedToName] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [subtasks, setSubtasks] = useState<SubtaskItem[]>([]);
  const [newSubtask, setNewSubtask] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const role = currentUserProfile?.role;
  const isCeo = !currentUserProfile || role === 'ceo';
  const isManager = role === 'manager';
  const isEmployee = role === 'employee';
  const isEditing = Boolean(taskToEdit);
  const isEmployeeEditingOthersTask =
    isEditing &&
    isEmployee &&
    taskToEdit?.assignedBy !== currentUserProfile?.uid;

  useEffect(() => {
    if (taskToEdit) {
      setTitle(taskToEdit.title || '');
      setDescription(taskToEdit.description || '');
      setStatus(taskToEdit.status || 'PENDING');
      setDepartment(taskToEdit.department || taskToEdit.category || 'Engineering');
      setPriority(taskToEdit.priority || 'MEDIUM');
      setAssignedTo(taskToEdit.assignedTo || currentUserProfile?.uid || '');
      setAssignedToName(
        taskToEdit.assignedToName || taskToEdit.assigneeName || ''
      );
      setDueDate(getTaskDateString(taskToEdit));
      setSubtasks(taskToEdit.subtasks || []);
    } else {
      const initialDept =
        !isCeo && currentUserProfile?.department
          ? currentUserProfile.department
          : defaultProjectName &&
            defaultProjectName !== 'all' &&
            defaultProjectName !== 'today' &&
            defaultProjectName !== 'overdue' &&
            defaultProjectName !== 'mine'
          ? defaultProjectName
          : currentUserProfile?.department || projects[0]?.name || 'Engineering';

      const defaultAssignee =
        teamUsers.find((u) => u.uid === currentUserProfile?.uid) ||
        teamUsers.find((u) => u.department === initialDept) ||
        teamUsers[0];

      setTitle('');
      setDescription('');
      setStatus('PENDING');
      setDepartment(initialDept);
      setPriority('MEDIUM');
      setAssignedTo(
        isEmployee && currentUserProfile
          ? currentUserProfile.uid
          : defaultAssignee?.uid || currentUserProfile?.uid || ''
      );
      setAssignedToName(
        isEmployee && currentUserProfile
          ? currentUserProfile.name
          : defaultAssignee?.name || currentUserProfile?.name || ''
      );
      setDueDate(defaultDate || getTodayDateString());
      setSubtasks([]);
    }
    setNewSubtask('');
    setError(null);
  }, [
    taskToEdit,
    isOpen,
    defaultDate,
    defaultProjectName,
    projects,
    teamUsers,
    currentUserProfile,
    isCeo,
    isEmployee,
  ]);

  if (!isOpen) return null;

  const availableAssignees =
    isEmployee && currentUserProfile
      ? [currentUserProfile]
      : isManager && currentUserProfile
      ? teamUsers.filter((u) => u.department === currentUserProfile.department)
      : teamUsers;

  const handleAssigneeChange = (uid: string) => {
    setAssignedTo(uid);
    const matched = teamUsers.find((u) => u.uid === uid);
    setAssignedToName(matched?.name || '');
  };

  const handleAddSubtaskItem = () => {
    const clean = newSubtask.trim();
    if (!clean) return;
    setSubtasks((prev) => [
      ...prev,
      {
        id: 'sub_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        title: clean.slice(0, 200),
        completed: false,
      },
    ]);
    setNewSubtask('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please provide a task title');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      await onSaveTask(
        {
          title: title.trim(),
          description: description.trim(),
          assignedTo: assignedTo || currentUserProfile?.uid || '',
          assignedToName:
            assignedToName.trim() || currentUserProfile?.name || 'Unassigned',
          department: department.trim() || 'Engineering',
          priority,
          status,
          dueDate: dueDate || null,
          subtasks,
        },
        taskToEdit?.id
      );
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save task');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <CheckSquare className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {taskToEdit ? 'Edit Workflow Task' : 'Create Workflow Task'}
              </h2>
              <p className="text-xs text-slate-500">
                Synced directly in real time across web and mobile
              </p>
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

        {/* Modal Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5 flex-1">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium break-words">
              {error}
            </div>
          )}

          {taskToEdit?.assignedByName && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-600">
              <UserCheck className="w-4 h-4 text-indigo-500" />
              <span>
                Assigned by{' '}
                <strong className="text-slate-900">{taskToEdit.assignedByName}</strong>
              </span>
            </div>
          )}

          {/* Title */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Task Title *
            </label>
            <input
              type="text"
              required
              disabled={isEmployeeEditingOthersTask}
              placeholder="e.g. Finalize Q4 product roadmap"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 text-slate-900 transition-all font-medium disabled:opacity-60"
            />
          </div>

          {/* Status & Priority */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as WorkflowStatus)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-indigo-600 text-slate-800"
              >
                {STATUS_ORDER.map((st) => (
                  <option key={st} value={st}>
                    {STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Priority
              </label>
              <select
                value={priority}
                disabled={isEmployeeEditingOthersTask}
                onChange={(e) => setPriority(e.target.value as AndroidTaskPriority)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-indigo-600 text-slate-800 disabled:opacity-60"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
              </select>
            </div>
          </div>

          {/* Department & Assignee */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Department
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <select
                  value={department}
                  disabled={!isCeo || isEmployeeEditingOthersTask}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-indigo-600 text-slate-800 disabled:opacity-60"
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
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Assign To
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <select
                  value={assignedTo}
                  disabled={isEmployee || isEmployeeEditingOthersTask}
                  onChange={(e) => handleAssigneeChange(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-indigo-600 text-slate-800 disabled:opacity-60"
                >
                  {availableAssignees.length === 0 ? (
                    <option value={assignedTo}>{assignedToName || 'Current User'}</option>
                  ) : (
                    availableAssignees.map((member) => (
                      <option key={member.uid} value={member.uid}>
                        {member.name} ({member.department} · {member.role.toUpperCase()})
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>
          </div>

          {/* Due Date */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Due Date
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="date"
                disabled={isEmployeeEditingOthersTask}
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-indigo-600 text-slate-800 disabled:opacity-60"
              />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Description
            </label>
            <textarea
              rows={3}
              disabled={isEmployeeEditingOthersTask}
              placeholder="Additional task details..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-indigo-600 text-slate-800 leading-relaxed disabled:opacity-60"
            />
          </div>

          {/* Optional Subtasks Checklist */}
          {!isEmployeeEditingOthersTask && (
            <div className="space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase tracking-wider">
                <ListChecks className="w-3.5 h-3.5 text-indigo-500" />
                <span>Subtasks Checklist ({subtasks.length})</span>
              </label>
              {subtasks.length > 0 && (
                <div className="space-y-1.5">
                  {subtasks.map((st) => (
                    <div
                      key={st.id}
                      className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs text-slate-700"
                    >
                      <span className="truncate">{st.title}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setSubtasks((prev) => prev.filter((item) => item.id !== st.id))
                        }
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newSubtask}
                  onChange={(e) => setNewSubtask(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSubtaskItem();
                    }
                  }}
                  placeholder="Add checklist step..."
                  className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-indigo-600"
                />
                <button
                  type="button"
                  onClick={handleAddSubtaskItem}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>
            </div>
          )}
        </form>

        {/* Modal Footer */}
        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-100 bg-slate-50/50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="px-5 py-2 text-xs sm:text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-xs transition-colors disabled:opacity-50"
          >
            {isSubmitting ? 'Saving...' : taskToEdit ? 'Save Changes' : 'Create Task'}
          </button>
        </div>
      </div>
    </div>
  );
};
