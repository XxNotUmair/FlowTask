// Shared Workflow Manager + FlowTask Workspace Types

export type UserRole = 'ceo' | 'manager' | 'employee';

export type WorkflowStatus = 'PENDING' | 'IN_PROGRESS' | 'IN_REVIEW' | 'COMPLETED';
export type AndroidTaskStatus = WorkflowStatus;
export type AndroidTaskPriority = 'HIGH' | 'MEDIUM' | 'LOW';

export const STATUS_ORDER: WorkflowStatus[] = [
  'PENDING',
  'IN_PROGRESS',
  'IN_REVIEW',
  'COMPLETED',
];

export const STATUS_LABELS: Record<WorkflowStatus, string> = {
  PENDING: 'Pending',
  IN_PROGRESS: 'In Progress',
  IN_REVIEW: 'In Review',
  COMPLETED: 'Completed',
};

export const STATUS_FROM_LABEL: Record<string, WorkflowStatus> = {
  // Canonical labels
  'Pending': 'PENDING',
  'In Progress': 'IN_PROGRESS',
  'In Review': 'IN_REVIEW',
  'Completed': 'COMPLETED',
  // Enum variants
  'PENDING': 'PENDING',
  'IN_PROGRESS': 'IN_PROGRESS',
  'IN_REVIEW': 'IN_REVIEW',
  'COMPLETED': 'COMPLETED',
  // Legacy FlowTask / Android variants
  'NEW': 'PENDING',
  'SCHEDULED': 'PENDING',
  'ONGOING': 'IN_PROGRESS',
  'FINISHED': 'COMPLETED',
  'New task': 'PENDING',
  'Scheduled': 'PENDING',
  'In progress': 'IN_PROGRESS',
  // Lowercase / snake_case variants
  'new': 'PENDING',
  'pending': 'PENDING',
  'todo': 'PENDING',
  'scheduled': 'PENDING',
  'in_progress': 'IN_PROGRESS',
  'in-progress': 'IN_PROGRESS',
  'ongoing': 'IN_PROGRESS',
  'in_review': 'IN_REVIEW',
  'in-review': 'IN_REVIEW',
  'review': 'IN_REVIEW',
  'completed': 'COMPLETED',
  'done': 'COMPLETED',
  'finished': 'COMPLETED',
};

export const PRIORITY_LABELS: Record<AndroidTaskPriority, string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
};

export const PRIORITY_FROM_RAW: Record<string, AndroidTaskPriority> = {
  HIGH: 'HIGH',
  High: 'HIGH',
  high: 'HIGH',
  MEDIUM: 'MEDIUM',
  Medium: 'MEDIUM',
  medium: 'MEDIUM',
  LOW: 'LOW',
  Low: 'LOW',
  low: 'LOW',
};

export function normalizeTaskStatus(raw?: unknown): WorkflowStatus {
  if (typeof raw !== 'string') return 'PENDING';
  return STATUS_FROM_LABEL[raw] || STATUS_FROM_LABEL[raw.toLowerCase()] || 'PENDING';
}

export function normalizeTaskPriority(raw?: unknown): AndroidTaskPriority {
  if (typeof raw !== 'string') return 'MEDIUM';
  return PRIORITY_FROM_RAW[raw] || PRIORITY_FROM_RAW[raw.toLowerCase()] || 'MEDIUM';
}

export interface UserSettings {
  notifyNewAssignment: boolean;
  notifyOverdue: boolean;
  notifyReviewApproval: boolean;
  tableDensity: 'compact' | 'comfortable';
  defaultView: 'list' | 'kanban';
  theme?: 'light' | 'dark';
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  notifyNewAssignment: true,
  notifyOverdue: true,
  notifyReviewApproval: true,
  tableDensity: 'comfortable',
  defaultView: 'list',
  theme: 'light',
};

export interface WorkflowUser {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  companyId?: string | null;
  companyName?: string | null;
  jobTitle?: string;
  avatarColorHex?: string;
  isActive?: boolean;
  settings?: UserSettings;
  createdAt?: unknown;
  createdAtMillis?: number;
}

export interface CompanyEntity {
  id: string;
  name: string;
  tagline?: string;
  inviteCode: string;
  ownerId: string;
  createdAt?: unknown;
  createdAtMillis?: number;
}

export interface CompanyInvite {
  code: string;
  companyId: string;
  companyName: string;
  role: 'manager' | 'employee';
  department?: string | null;
  createdBy: string;
  isActive: boolean;
  createdAt?: unknown;
}

export interface SubtaskItem {
  id: string;
  title: string;
  completed: boolean;
}

export interface TaskComment {
  id: string;
  taskId: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  text: string;
  type: 'comment' | 'activity' | 'revision';
  createdAt?: unknown;
  createdAtMillis: number;
}

export interface TaskEntity {
  id: string;
  title: string;
  description: string;
  assignedTo: string;
  assignedToName: string;
  assignedBy: string;
  assignedByName: string;
  department: string;
  priority: AndroidTaskPriority;
  status: WorkflowStatus;
  dueDate?: string | null;
  subtasks: SubtaskItem[];
  blockedBy?: string[];
  attachments?: TaskAttachment[];
  createdAt?: unknown;
  completedAt?: unknown | null;

  // Derived UI fields
  category: string;
  tag?: string | null;
  checklistTotal: number;
  checklistCompleted: number;
  assigneeName: string;
  assigneeColorHex: string;
  cardColorHex: string;
  estimatedMinutes: number;
  isWaitingList: boolean;
  dueDateMillis?: number | null;
  createdAtMillis: number;
  completedAtMillis?: number | null;
}

export interface TaskAttachment {
  id: string;
  name: string;
  size: number;
  contentType: string;
  storagePath: string;
  downloadURL: string;
  uploadedBy: string;
  createdAtMillis: number;
}

export interface TaskActivity {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  actorAvatar?: string;
  field: string;
  before: string;
  after: string;
  message: string;
  createdAt?: unknown;
  createdAtMillis: number;
}

export interface PresenceUser {
  uid: string;
  name: string;
  avatarColorHex: string;
  context: 'board' | 'task';
  taskId?: string;
  lastSeenMillis: number;
}

export interface ProjectEntity {
  id: string;
  name: string;
  colorHex: string;
  createdAt: number;
  isManaged?: boolean;
}

export interface NoteEntity {
  id: string;
  title: string;
  content: string;
  project: string;
  isPinned: boolean;
  colorHex: string;
  createdAtMillis: number;
  updatedAtMillis: number;
}

export type ViewTab = 'tasks' | 'schedule' | 'notes' | 'settings' | 'analytics';
export type WorkspaceLayout = 'list' | 'kanban' | 'workload';

export interface CalendarDay {
  dateString: string;
  dayOfWeek: string;
  dayNumber: number;
  isToday: boolean;
  isSelected: boolean;
  taskCount: number;
  totalMinutes: number;
}

export const DEFAULT_DEPARTMENTS = [
  'Engineering',
  'Design',
  'Product',
  'Marketing',
  'Operations',
  'Sales',
  'IT',
  'Executive',
];

export const DEPARTMENT_COLORS: Record<string, string> = {
  Engineering: '#0284C7',
  Design: '#8B5CF6',
  Product: '#3B82F6',
  Marketing: '#EC4899',
  Operations: '#10B981',
  Sales: '#F59E0B',
  IT: '#0EA5E9',
  Executive: '#6366F1',
};

const PASTEL_PALETTE = [
  '#D4EDFE',
  '#FEF3C7',
  '#DCFCE7',
  '#F3E8FF',
  '#FFEDD5',
  '#FCE7F3',
  '#FFE4E6',
  '#F1F5F9',
];

export const AVATAR_PALETTE = [
  '#4F46E5',
  '#8B5CF6',
  '#EC4899',
  '#0284C7',
  '#10B981',
  '#F59E0B',
  '#EF4444',
];

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function getDepartmentColor(department?: string): string {
  if (!department) return '#0284C7';
  if (DEPARTMENT_COLORS[department]) return DEPARTMENT_COLORS[department];
  return AVATAR_PALETTE[hashString(department) % AVATAR_PALETTE.length];
}

export function getPastelForDepartment(department?: string): string {
  if (!department) return PASTEL_PALETTE[0];
  return PASTEL_PALETTE[hashString(department) % PASTEL_PALETTE.length];
}

export function getAvatarColorForUser(identifier?: string): string {
  if (!identifier) return '#4F46E5';
  return AVATAR_PALETTE[hashString(identifier) % AVATAR_PALETTE.length];
}
