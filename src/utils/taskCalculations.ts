import {
  TaskEntity,
  NoteEntity,
  CalendarDay,
  WorkflowStatus,
  AndroidTaskPriority,
} from '../types/flowTask';

/**
 * Formats duration in minutes to human readable string (e.g. 45m, 1h 30m, 2h)
 */
export function formatDuration(minutes: number): string {
  if (!minutes || minutes <= 0) return '0m';
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs}h`;
  return `${mins}m`;
}

/**
 * Parses a Firestore Timestamp, Date, number millis, or string into epoch milliseconds
 */
export function toMillis(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string') {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return dateStringToMillis(value);
    }
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? null : parsed;
  }
  if (typeof value === 'object') {
    const obj = value as { toMillis?: () => number; seconds?: number };
    if (typeof obj.toMillis === 'function') {
      return obj.toMillis();
    }
    if (typeof obj.seconds === 'number') {
      return obj.seconds * 1000;
    }
  }
  return null;
}

/**
 * Converts epoch milliseconds (or Timestamp / YYYY-MM-DD string) to YYYY-MM-DD
 */
export function millisToDateString(millis?: number | string | null): string {
  if (!millis) return '';
  if (typeof millis === 'string') {
    if (/^\d{4}-\d{2}-\d{2}$/.test(millis)) return millis;
    const parsed = Date.parse(millis);
    if (Number.isNaN(parsed)) return '';
    const d = new Date(parsed);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
  const d = new Date(millis);
  if (isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Resolves a task's scheduled date string (YYYY-MM-DD) from dueDate or dueDateMillis
 */
export function getTaskDateString(task: Pick<TaskEntity, 'dueDate' | 'dueDateMillis'>): string {
  if (task.dueDate) {
    return millisToDateString(task.dueDate);
  }
  return millisToDateString(task.dueDateMillis);
}

/**
 * Converts YYYY-MM-DD to epoch milliseconds at midnight local time
 */
export function dateStringToMillis(dateStr?: string | null): number | null {
  if (!dateStr) return null;
  const d = new Date(dateStr + 'T00:00:00');
  if (isNaN(d.getTime())) return null;
  return d.getTime();
}

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isTaskOverdue(
  task: Pick<TaskEntity, 'dueDate' | 'dueDateMillis' | 'status'>,
  todayStr: string = getTodayDateString()
): boolean {
  if (task.status === 'COMPLETED') return false;
  const due = getTaskDateString(task);
  if (!due) return false;
  return due < todayStr;
}

export function isTaskDueToday(
  task: Pick<TaskEntity, 'dueDate' | 'dueDateMillis'>,
  todayStr: string = getTodayDateString()
): boolean {
  const due = getTaskDateString(task);
  return due === todayStr;
}

/**
 * Calculates total planned minutes for a given array of tasks on a specific date (YYYY-MM-DD)
 */
export function calculateDailyWorkload(tasks: TaskEntity[], targetDate: string): {
  totalMinutes: number;
  completedMinutes: number;
  taskCount: number;
  completedCount: number;
  progressPercent: number;
} {
  const dayTasks = tasks.filter((t) => getTaskDateString(t) === targetDate);
  const totalMinutes = dayTasks.reduce((sum, t) => sum + (Number(t.estimatedMinutes) || 0), 0);
  const completedTasks = dayTasks.filter((t) => t.status === 'COMPLETED');
  const completedMinutes = completedTasks.reduce((sum, t) => sum + (Number(t.estimatedMinutes) || 0), 0);
  const progressPercent = totalMinutes > 0 ? Math.round((completedMinutes / totalMinutes) * 100) : 0;

  return {
    totalMinutes,
    completedMinutes,
    taskCount: dayTasks.length,
    completedCount: completedTasks.length,
    progressPercent,
  };
}

/**
 * Generates an array of CalendarDay objects centered around a focal date
 */
export function generateCalendarStrip(
  selectedDate: string,
  daysCount: number = 7,
  tasks: TaskEntity[] = []
): CalendarDay[] {
  const days: CalendarDay[] = [];
  const base = new Date(selectedDate);
  if (isNaN(base.getTime())) {
    return days;
  }

  const offset = Math.floor(daysCount / 2);
  const todayStr = getTodayDateString();

  for (let i = -offset; i < daysCount - offset; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const dateString = d.toISOString().split('T')[0];
    const dayOfWeek = d.toLocaleDateString('en-US', { weekday: 'short' });
    const dayNumber = d.getDate();

    const dayTasks = tasks.filter((t) => getTaskDateString(t) === dateString);
    const totalMinutes = dayTasks.reduce((sum, t) => sum + (Number(t.estimatedMinutes) || 0), 0);

    days.push({
      dateString,
      dayOfWeek,
      dayNumber,
      isToday: dateString === todayStr,
      isSelected: dateString === selectedDate,
      taskCount: dayTasks.length,
      totalMinutes,
    });
  }

  return days;
}

/**
 * Filters tasks by search query, status, priority, department, dueToday, and overdue
 */
export function filterTasks(
  tasks: TaskEntity[],
  options: {
    status?: WorkflowStatus | 'all';
    priority?: AndroidTaskPriority | 'all';
    projectName?: string;
    searchQuery?: string;
    dueTodayOnly?: boolean;
    overdueOnly?: boolean;
    assignedToUid?: string;
    date?: string;
    todayStr?: string;
  }
): TaskEntity[] {
  const today = options.todayStr || getTodayDateString();

  return tasks.filter((task) => {
    if (options.status && options.status !== 'all' && task.status !== options.status) {
      return false;
    }
    if (options.priority && options.priority !== 'all' && task.priority !== options.priority) {
      return false;
    }
    const taskDept = task.department || task.category;
    if (options.projectName && options.projectName !== 'all' && taskDept !== options.projectName) {
      return false;
    }
    if (options.assignedToUid && task.assignedTo !== options.assignedToUid) {
      return false;
    }
    if (options.dueTodayOnly && !isTaskDueToday(task, today)) {
      return false;
    }
    if (options.overdueOnly && !isTaskOverdue(task, today)) {
      return false;
    }
    if (options.date && getTaskDateString(task) !== options.date) {
      return false;
    }
    if (options.searchQuery && options.searchQuery.trim() !== '') {
      const q = options.searchQuery.toLowerCase();
      const matchTitle = task.title?.toLowerCase().includes(q);
      const matchDesc = task.description?.toLowerCase().includes(q);
      const matchDept = taskDept?.toLowerCase().includes(q);
      const matchAssignee = (task.assignedToName || task.assigneeName)?.toLowerCase().includes(q);
      const matchAssigner = task.assignedByName?.toLowerCase().includes(q);
      if (!matchTitle && !matchDesc && !matchDept && !matchAssignee && !matchAssigner) {
        return false;
      }
    }
    return true;
  });
}

/**
 * Filters notes with search, project, and sorts pinned to top
 */
export function filterAndSortNotes(
  notes: NoteEntity[],
  options: {
    projectName?: string;
    searchQuery?: string;
  }
): NoteEntity[] {
  const filtered = notes.filter((note) => {
    if (options.projectName && options.projectName !== 'all' && note.project !== options.projectName) {
      return false;
    }
    if (options.searchQuery && options.searchQuery.trim() !== '') {
      const q = options.searchQuery.toLowerCase();
      const matchTitle = note.title?.toLowerCase().includes(q);
      const matchContent = note.content?.toLowerCase().includes(q);
      const matchProj = note.project?.toLowerCase().includes(q);
      if (!matchTitle && !matchContent && !matchProj) return false;
    }
    return true;
  });

  return filtered.sort((a, b) => {
    if (a.isPinned && !b.isPinned) return -1;
    if (!a.isPinned && b.isPinned) return 1;
    return (b.updatedAtMillis || b.createdAtMillis || 0) - (a.updatedAtMillis || a.createdAtMillis || 0);
  });
}
