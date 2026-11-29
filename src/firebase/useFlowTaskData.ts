import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  serverTimestamp,
  arrayUnion,
  arrayRemove,
  writeBatch,
  DocumentData,
} from 'firebase/firestore';
import {
  ref as storageRef,
  uploadBytes,
  getDownloadURL,
  deleteObject,
} from 'firebase/storage';
import {
  db,
  storage,
  buildFirestoreErrorInfo,
  handleFirestoreError,
  OperationType,
} from './config';
import { useAuth } from './authContext';
import {
  TaskEntity,
  ProjectEntity,
  NoteEntity,
  WorkflowUser,
  UserRole,
  WorkflowStatus,
  SubtaskItem,
  TaskComment,
  TaskActivity,
  TaskAttachment,
  PresenceUser,
  STATUS_LABELS,
  DEFAULT_DEPARTMENTS,
  DEFAULT_USER_SETTINGS,
  normalizeTaskStatus,
  normalizeTaskPriority,
  getDepartmentColor,
  getPastelForDepartment,
  getAvatarColorForUser,
} from '../types/flowTask';
import {
  toMillis,
  millisToDateString,
  dateStringToMillis,
  getTodayDateString,
} from '../utils/taskCalculations';

const todayStr = getTodayDateString();
const todayMidnight = dateStringToMillis(todayStr) || Date.now();

const DEMO_USERS: WorkflowUser[] = [
  {
    uid: 'demo-ceo',
    name: 'Alex Rivera',
    email: 'alex@flowtask.app',
    role: 'ceo',
    department: 'Executive',
    jobTitle: 'Chief Executive Officer',
    avatarColorHex: '#4F46E5',
    isActive: true,
    settings: DEFAULT_USER_SETTINGS,
    createdAtMillis: Date.now() - 86400000 * 10,
  },
  {
    uid: 'demo-mgr-eng',
    name: 'Marcus Vance',
    email: 'marcus@flowtask.app',
    role: 'manager',
    department: 'Engineering',
    jobTitle: 'Engineering Lead',
    avatarColorHex: '#0284C7',
    isActive: true,
    settings: DEFAULT_USER_SETTINGS,
    createdAtMillis: Date.now() - 86400000 * 8,
  },
  {
    uid: 'demo-emp-des',
    name: 'Sarah Chen',
    email: 'sarah@flowtask.app',
    role: 'employee',
    department: 'Design',
    jobTitle: 'Senior Product Designer',
    avatarColorHex: '#8B5CF6',
    isActive: true,
    settings: DEFAULT_USER_SETTINGS,
    createdAtMillis: Date.now() - 86400000 * 5,
  },
];

function makeDemoTask(
  partial: Partial<TaskEntity> & { id: string; title: string; department: string }
): TaskEntity {
  const status = partial.status || 'PENDING';
  const priority = partial.priority || 'MEDIUM';
  const assignedToName = partial.assignedToName || 'Alex Rivera';
  const assignedTo = partial.assignedTo || 'demo-ceo';
  const dueDate = partial.dueDate ?? todayStr;
  const subtasks = partial.subtasks || [];
  return {
    id: partial.id,
    title: partial.title,
    description: partial.description || '',
    assignedTo,
    assignedToName,
    assignedBy: partial.assignedBy || 'demo-ceo',
    assignedByName: partial.assignedByName || 'Alex Rivera',
    department: partial.department,
    priority,
    status,
    dueDate,
    subtasks,
    createdAtMillis: partial.createdAtMillis || Date.now() - 3600000,
    completedAtMillis: status === 'COMPLETED' ? Date.now() : null,
    category: partial.department,
    tag: priority === 'HIGH' ? 'Urgent' : null,
    checklistTotal: subtasks.length,
    checklistCompleted: subtasks.filter((s) => s.completed).length,
    assigneeName: assignedToName,
    assigneeColorHex: getAvatarColorForUser(assignedTo),
    cardColorHex: getPastelForDepartment(partial.department),
    estimatedMinutes: priority === 'HIGH' ? 90 : priority === 'MEDIUM' ? 60 : 30,
    isWaitingList: false,
    dueDateMillis: dueDate ? dateStringToMillis(dueDate) : todayMidnight,
  };
}

const DEMO_TASKS: TaskEntity[] = [
  makeDemoTask({
    id: 'demo-task-1',
    title: 'Sync shared workflow Firestore schema in real time',
    description: 'Uses shared users & tasks collections with role-based onSnapshot listeners and serverTimestamp().',
    department: 'Engineering',
    priority: 'HIGH',
    status: 'IN_PROGRESS',
    assignedTo: 'demo-mgr-eng',
    assignedToName: 'Marcus Vance',
    dueDate: todayStr,
    subtasks: [
      { id: 'st-1', title: 'Verify role-filtered task queries', completed: true },
      { id: 'st-2', title: 'Test real-time comment subcollection sync', completed: false },
    ],
  }),
  makeDemoTask({
    id: 'demo-task-2',
    title: 'Review workspace Kanban & workload metrics',
    description: 'Ensure smooth visual hierarchy across desktop and mobile browsers.',
    department: 'Design',
    priority: 'HIGH',
    status: 'IN_REVIEW',
    assignedTo: 'demo-emp-des',
    assignedToName: 'Sarah Chen',
    dueDate: todayStr,
    subtasks: [
      { id: 'st-3', title: 'Audit column spacing & contrast', completed: true },
      { id: 'st-4', title: 'Approve drawer interaction states', completed: true },
    ],
  }),
  makeDemoTask({
    id: 'demo-task-3',
    title: 'Prepare weekly executive KPI & department velocity digest',
    description: 'Compile planned vs completed task metrics across all active departments.',
    department: 'Executive',
    priority: 'MEDIUM',
    status: 'PENDING',
    assignedTo: 'demo-ceo',
    assignedToName: 'Alex Rivera',
    dueDate: todayStr,
  }),
  makeDemoTask({
    id: 'demo-task-4',
    title: 'Verify browserLocalPersistence across session refresh',
    description: 'GoogleAuthProvider & EmailAuthProvider sessions stay signed in across reloads.',
    department: 'Engineering',
    priority: 'HIGH',
    status: 'COMPLETED',
    assignedTo: 'demo-mgr-eng',
    assignedToName: 'Marcus Vance',
    dueDate: todayStr,
  }),
];

const DEMO_NOTES: NoteEntity[] = [
  {
    id: 'note-1',
    title: 'Role-Based Sync Architecture',
    content:
      'CEO listens to all tasks & users. Managers listen to tasks where department == user.department. Employees listen to tasks where assignedTo == user.uid.',
    project: 'Engineering',
    isPinned: true,
    colorHex: '#FEF3C7',
    createdAtMillis: Date.now() - 86400000,
    updatedAtMillis: Date.now(),
  },
];

function sanitizeSubtasks(raw: unknown): SubtaskItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item && typeof item === 'object')
    .slice(0, 50)
    .map((item, idx) => {
      const obj = item as Record<string, unknown>;
      return {
        id: String(obj.id || `sub_${idx}_${Date.now()}`).slice(0, 128),
        title: String(obj.title || '').trim().slice(0, 200),
        completed: Boolean(obj.completed),
      };
    })
    .filter((item) => item.title.length > 0);
}

function mapDocToTask(id: string, data: DocumentData): TaskEntity {
  const status = normalizeTaskStatus(data.status);
  const priority = normalizeTaskPriority(data.priority);
  const department = String(data.department || data.category || 'Engineering');
  const assignedTo = String(data.assignedTo || '');
  const assignedToName = String(data.assignedToName || data.assigneeName || 'Unassigned');
  const assignedBy = String(data.assignedBy || '');
  const assignedByName = String(data.assignedByName || 'Workflow Admin');
  const subtasks = sanitizeSubtasks(data.subtasks);
  const blockedBy = Array.isArray(data.blockedBy)
    ? data.blockedBy.filter((id: unknown): id is string => typeof id === 'string').slice(0, 100)
    : [];
  const attachments: TaskAttachment[] = Array.isArray(data.attachments)
    ? data.attachments.filter((item: unknown): item is TaskAttachment => {
        if (!item || typeof item !== 'object') return false;
        const attachment = item as Record<string, unknown>;
        return (
          typeof attachment.id === 'string' &&
          typeof attachment.name === 'string' &&
          typeof attachment.storagePath === 'string' &&
          typeof attachment.downloadURL === 'string'
        );
      })
    : [];

  const dueDateMillis =
    toMillis(data.dueDate) ?? toMillis(data.dueDateMillis) ?? null;
  const dueDateStr =
    typeof data.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.dueDate)
      ? data.dueDate
      : dueDateMillis
      ? millisToDateString(dueDateMillis)
      : null;

  const createdAtMillis =
    toMillis(data.createdAt) ?? toMillis(data.createdAtMillis) ?? Date.now();
  const completedAtMillis =
    toMillis(data.completedAt) ?? toMillis(data.completedAtMillis) ?? null;

  return {
    id: String(data.id || id),
    title: String(data.title || ''),
    description: String(data.description || ''),
    assignedTo,
    assignedToName,
    assignedBy,
    assignedByName,
    department,
    priority,
    status,
    dueDate: dueDateStr,
    subtasks,
    blockedBy,
    attachments,
    createdAt: data.createdAt,
    completedAt: data.completedAt ?? null,

    category: department,
    tag: data.tag || null,
    checklistTotal: subtasks.length || Number(data.checklistTotal) || 0,
    checklistCompleted:
      subtasks.length > 0
        ? subtasks.filter((s) => s.completed).length
        : Number(data.checklistCompleted) || 0,
    assigneeName: assignedToName,
    assigneeColorHex: getAvatarColorForUser(assignedTo || assignedToName),
    cardColorHex: data.cardColorHex || getPastelForDepartment(department),
    estimatedMinutes:
      Number(data.estimatedMinutes) ||
      (priority === 'HIGH' ? 90 : priority === 'MEDIUM' ? 60 : 30),
    isWaitingList: Boolean(data.isWaitingList),
    dueDateMillis,
    createdAtMillis,
    completedAtMillis,
  };
}

function mapDocToUser(id: string, data: DocumentData): WorkflowUser {
  const role: UserRole =
    data.role === 'ceo' || data.role === 'manager' || data.role === 'employee'
      ? data.role
      : 'employee';
  const uid = String(data.uid || id);
  return {
    uid,
    name: String(data.name || data.email?.split('@')[0] || 'Team Member'),
    email: String(data.email || ''),
    role,
    department: String(data.department || 'Engineering'),
    jobTitle: typeof data.jobTitle === 'string' ? data.jobTitle : '',
    avatarColorHex:
      typeof data.avatarColorHex === 'string' && data.avatarColorHex
        ? data.avatarColorHex
        : getAvatarColorForUser(uid),
    isActive: data.isActive !== false,
    createdAt: data.createdAt,
    createdAtMillis: toMillis(data.createdAt) ?? Date.now(),
  };
}

export interface CreateTaskInput {
  title: string;
  description: string;
  assignedTo: string;
  assignedToName: string;
  department: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  status: WorkflowStatus;
  dueDate?: string | null;
  subtasks?: SubtaskItem[];
  blockedBy?: string[];
  attachments?: TaskAttachment[];
}

export function useFlowTaskData() {
  const { user, currentUserProfile } = useAuth();

  const [tasks, setTasks] = useState<TaskEntity[]>([]);
  const [teamUsers, setTeamUsers] = useState<WorkflowUser[]>([]);
  const [managedDepartments, setManagedDepartments] = useState<ProjectEntity[]>([]);
  const [localDemoDepartments, setLocalDemoDepartments] = useState<ProjectEntity[]>([]);
  const [localDemoComments, setLocalDemoComments] = useState<Record<string, TaskComment[]>>({});
  const [localDemoActivity, setLocalDemoActivity] = useState<Record<string, TaskActivity[]>>({});
  const [presence, setPresence] = useState<PresenceUser[]>([]);
  const [presenceTarget, setPresenceTarget] = useState<{ context: 'board' | 'task'; taskId?: string }>({
    context: 'board',
  });
  const [notes, setNotes] = useState<NoteEntity[]>([]);
  const [isSyncing, setIsSyncing] = useState<boolean>(true);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Role-filtered real-time onSnapshot subscriptions
  useEffect(() => {
    if (!user) {
      setTasks(DEMO_TASKS);
      setTeamUsers(DEMO_USERS);
      setNotes(DEMO_NOTES);
      setPresence([]);
      setManagedDepartments([]);
      setSyncError(null);
      setIsSyncing(false);
      return;
    }

    if (!currentUserProfile || !currentUserProfile.companyId) {
      setTasks([]);
      setTeamUsers([]);
      setManagedDepartments([]);
      setIsSyncing(false);
      return;
    }

    setIsSyncing(true);
    setSyncError(null);

    const companyId = currentUserProfile.companyId;
    const role = currentUserProfile.role;
    const dept = currentUserProfile.department;
    const uid = currentUserProfile.uid;

    // 1. Role-filtered tasks listener under companies/{companyId}/tasks
    const tasksCollection = collection(db, 'companies', companyId, 'tasks');
    const tasksQuery =
      role === 'ceo'
        ? tasksCollection
        : query(tasksCollection, where('department', '==', dept));

    const unsubTasks = onSnapshot(
      tasksQuery,
      (snap) => {
        const list: TaskEntity[] = [];
        snap.forEach((d) => {
          list.push(mapDocToTask(d.id, d.data()));
        });
        list.sort((a, b) => (b.createdAtMillis || 0) - (a.createdAtMillis || 0));
        setTasks(list);
        setSyncError(null);
        setIsSyncing(false);
      },
      (err) => {
        const errInfo = buildFirestoreErrorInfo(
          err,
          OperationType.LIST,
          `companies/${companyId}/tasks`
        );
        console.error('Tasks onSnapshot error:', JSON.stringify(errInfo));
        setSyncError(err.message);
        setIsSyncing(false);
      }
    );

    // 2. Role-filtered members listener under companies/{companyId}/members
    let unsubUsers = () => {};
    if (role === 'ceo') {
      unsubUsers = onSnapshot(
        collection(db, 'companies', companyId, 'members'),
        (snap) => {
          const list: WorkflowUser[] = [];
          snap.forEach((d) => {
            list.push(mapDocToUser(d.id, d.data()));
          });
          list.sort((a, b) => a.name.localeCompare(b.name));
          setTeamUsers(list);
        },
        (err) => {
          const errInfo = buildFirestoreErrorInfo(
            err,
            OperationType.LIST,
            `companies/${companyId}/members`
          );
          console.error('Members onSnapshot error:', JSON.stringify(errInfo));
          setSyncError(err.message);
        }
      );
    } else if (role === 'manager') {
      const deptUsersQuery = query(
        collection(db, 'companies', companyId, 'members'),
        where('department', '==', dept)
      );
      unsubUsers = onSnapshot(
        deptUsersQuery,
        (snap) => {
          const list: WorkflowUser[] = [];
          snap.forEach((d) => {
            list.push(mapDocToUser(d.id, d.data()));
          });
          list.sort((a, b) => a.name.localeCompare(b.name));
          setTeamUsers(list);
        },
        (err) => {
          const errInfo = buildFirestoreErrorInfo(
            err,
            OperationType.LIST,
            `companies/${companyId}/members`
          );
          console.error('Department members onSnapshot error:', JSON.stringify(errInfo));
        }
      );
    } else {
      setTeamUsers([currentUserProfile]);
    }

    // 3. Company departments listener (companies/{companyId}/departments)
    const unsubDepartments = onSnapshot(
      collection(db, 'companies', companyId, 'departments'),
      (snap) => {
        const list: ProjectEntity[] = [];
        snap.forEach((d) => {
          const data = d.data();
          const name = String(data.name || '').trim();
          if (name) {
            list.push({
              id: String(data.id || d.id),
              name,
              colorHex: String(data.colorHex || getDepartmentColor(name)),
              createdAt: toMillis(data.createdAt) ?? 0,
              isManaged: true,
            });
          }
        });
        list.sort((a, b) => a.name.localeCompare(b.name));
        setManagedDepartments(list);
      },
      (err) => {
        const errInfo = buildFirestoreErrorInfo(
          err,
          OperationType.LIST,
          `companies/${companyId}/departments`
        );
        console.error('Departments onSnapshot error:', JSON.stringify(errInfo));
      }
    );

    // 4. Personal notes listener (companies/{companyId}/notes scoped by authorId)
    const notesPath = `companies/${companyId}/notes`;
    const notesQuery = query(
      collection(db, 'companies', companyId, 'notes'),
      where('authorId', '==', uid)
    );
    const unsubNotes = onSnapshot(
      notesQuery,
      (snap) => {
        const list: NoteEntity[] = [];
        snap.forEach((d) => {
          const data = d.data();
          list.push({
            id: d.id,
            title: String(data.title || ''),
            content: String(data.content || ''),
            project: String(data.project || ''),
            isPinned: Boolean(data.isPinned),
            colorHex: String(data.colorHex || '#FEF3C7'),
            createdAtMillis: Number(data.createdAtMillis) || Date.now(),
            updatedAtMillis: Number(data.updatedAtMillis) || Date.now(),
          });
        });
        setNotes(list);
      },
      (err) => {
        const errInfo = buildFirestoreErrorInfo(err, OperationType.LIST, notesPath);
        console.error('Notes onSnapshot error:', JSON.stringify(errInfo));
      }
    );

    const presencePath = `companies/${companyId}/presence`;
    const unsubPresence = onSnapshot(
      collection(db, 'companies', companyId, 'presence'),
      (snap) => {
        const now = Date.now();
        const active: PresenceUser[] = [];
        snap.forEach((d) => {
          const data = d.data();
          const lastSeenMillis = toMillis(data.lastSeen) ?? now;
          if (now - lastSeenMillis <= 90_000) {
            active.push({
              uid: d.id,
              name: String(data.name || 'Team Member'),
              avatarColorHex: String(data.avatarColorHex || getAvatarColorForUser(d.id)),
              context: data.context === 'task' ? 'task' : 'board',
              taskId: typeof data.taskId === 'string' ? data.taskId : undefined,
              lastSeenMillis,
            });
          }
        });
        setPresence(active);
      },
      (err) => {
        const info = buildFirestoreErrorInfo(err, OperationType.LIST, presencePath);
        console.error('Presence onSnapshot error:', JSON.stringify(info));
      }
    );

    return () => {
      unsubTasks();
      unsubUsers();
      unsubDepartments();
      unsubNotes();
      unsubPresence();
    };
  }, [user, currentUserProfile]);

  useEffect(() => {
    if (!user || !currentUserProfile?.companyId || currentUserProfile.isActive === false) return;
    const companyId = currentUserProfile.companyId;
    const presenceRef = doc(db, 'companies', companyId, 'presence', currentUserProfile.uid);
    const publishPresence = async () => {
      try {
        await setDoc(
          presenceRef,
          {
            uid: currentUserProfile.uid,
            name: currentUserProfile.name.slice(0, 120),
            avatarColorHex: currentUserProfile.avatarColorHex || getAvatarColorForUser(currentUserProfile.uid),
            context: presenceTarget.context,
            taskId: presenceTarget.context === 'task' ? presenceTarget.taskId || null : null,
            lastSeen: serverTimestamp(),
          },
          { merge: true }
        );
      } catch (err) {
        const info = buildFirestoreErrorInfo(
          err,
          OperationType.WRITE,
          `companies/${companyId}/presence/${currentUserProfile.uid}`
        );
        console.error('Presence heartbeat failed:', JSON.stringify(info));
        setSyncError(err instanceof Error ? err.message : String(err));
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') void publishPresence();
    };
    void publishPresence();
    const heartbeat = window.setInterval(() => {
      if (document.visibilityState === 'visible') void publishPresence();
    }, 30_000);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.clearInterval(heartbeat);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [user, currentUserProfile, presenceTarget]);

  // Derive Department list merging managed Firestore departments + active tasks/users
  const projects: ProjectEntity[] = useMemo(() => {
    const byName = new Map<string, ProjectEntity>();

    const sourceManaged = user ? managedDepartments : localDemoDepartments;
    sourceManaged.forEach((dept) => {
      byName.set(dept.name, dept);
    });

    const addIfMissing = (name?: string) => {
      const clean = name?.trim();
      if (!clean || byName.has(clean)) return;
      byName.set(clean, {
        id: 'dept_' + clean.toLowerCase().replace(/[^a-z0-9]/g, '_'),
        name: clean,
        colorHex: getDepartmentColor(clean),
        createdAt: 0,
        isManaged: false,
      });
    };

    if (currentUserProfile?.department) {
      addIfMissing(currentUserProfile.department);
    }
    if (!user || (currentUserProfile?.role === 'ceo' && managedDepartments.length === 0)) {
      DEFAULT_DEPARTMENTS.forEach((d) => addIfMissing(d));
    }
    teamUsers.forEach((u) => addIfMissing(u.department));
    tasks.forEach((t) => addIfMissing(t.department));

    return Array.from(byName.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [user, currentUserProfile, teamUsers, tasks, managedDepartments, localDemoDepartments]);

  // Add comment / activity entry helper
  const addTaskComment = useCallback(
    async (
      taskId: string,
      text: string,
      type: 'comment' | 'activity' | 'revision' = 'comment'
    ) => {
      const cleanText = text.trim().slice(0, 2000);
      if (!cleanText) return;
      const commentId =
        'cmt_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);

      if (user && currentUserProfile?.companyId) {
        const companyId = currentUserProfile.companyId;
        const path = `companies/${companyId}/tasks/${taskId}/comments/${commentId}`;
        try {
          await setDoc(
            doc(db, 'companies', companyId, 'tasks', taskId, 'comments', commentId),
            {
              id: commentId,
              taskId,
              authorId: currentUserProfile.uid,
              authorName: currentUserProfile.name.slice(0, 120),
              authorRole: currentUserProfile.role,
              text: cleanText,
              type,
              createdAt: serverTimestamp(),
            }
          );
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      } else {
        const demoCmt: TaskComment = {
          id: commentId,
          taskId,
          authorId: 'demo-ceo',
          authorName: 'Alex Rivera',
          authorRole: 'ceo',
          text: cleanText,
          type,
          createdAtMillis: Date.now(),
        };
        setLocalDemoComments((prev) => ({
          ...prev,
          [taskId]: [...(prev[taskId] || []), demoCmt],
        }));
      }
    },
    [user, currentUserProfile]
  );

  // Real-time comments listener for TaskDetailDrawer
  const subscribeToTaskComments = useCallback(
    (
      taskId: string,
      onData: (comments: TaskComment[]) => void,
      onError?: (msg: string) => void
    ) => {
      if (!user || !currentUserProfile?.companyId) {
        onData(localDemoComments[taskId] || []);
        return () => {};
      }
      const companyId = currentUserProfile.companyId;
      const commentsRef = collection(
        db,
        'companies',
        companyId,
        'tasks',
        taskId,
        'comments'
      );
      const commentsQuery = query(commentsRef, orderBy('createdAt', 'asc'));
      return onSnapshot(
        commentsQuery,
        (snap) => {
          const list: TaskComment[] = [];
          snap.forEach((d) => {
            const data = d.data();
            const authorRole: UserRole =
              data.authorRole === 'ceo' ||
              data.authorRole === 'manager' ||
              data.authorRole === 'employee'
                ? data.authorRole
                : 'employee';
            const type: 'comment' | 'activity' | 'revision' =
              data.type === 'activity' || data.type === 'revision'
                ? data.type
                : 'comment';
            list.push({
              id: String(data.id || d.id),
              taskId: String(data.taskId || taskId),
              authorId: String(data.authorId || ''),
              authorName: String(data.authorName || 'Team Member'),
              authorRole,
              text: String(data.text || ''),
              type,
              createdAt: data.createdAt,
              createdAtMillis: toMillis(data.createdAt) ?? Date.now(),
            });
          });
          onData(list);
        },
        (err) => {
          const info = buildFirestoreErrorInfo(
            err,
            OperationType.LIST,
            `tasks/${taskId}/comments`
          );
          console.error('Comments onSnapshot error:', JSON.stringify(info));
          if (onError) onError(err.message);
        }
      );
    },
    [user, localDemoComments]
  );

  const writeTaskActivity = useCallback(
    async (taskId: string, field: string, before: string, after: string) => {
      if (!currentUserProfile) return;
      const entryId = `act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const message = `${currentUserProfile.name} changed ${field} from ${before || '—'} to ${after || '—'}.`;
      const entry: TaskActivity = {
        id: entryId,
        actorId: currentUserProfile.uid,
        actorName: currentUserProfile.name,
        actorRole: currentUserProfile.role,
        actorAvatar: currentUserProfile.avatarColorHex,
        field,
        before,
        after,
        message,
        createdAtMillis: Date.now(),
      };

      if (user && currentUserProfile.companyId) {
        const companyId = currentUserProfile.companyId;
        const path = `companies/${companyId}/tasks/${taskId}/activity/${entryId}`;
        try {
          const { createdAtMillis: _createdAtMillis, ...storedEntry } = entry;
          await setDoc(doc(db, 'companies', companyId, 'tasks', taskId, 'activity', entryId), {
            ...storedEntry,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      } else {
        setLocalDemoActivity((prev) => ({
          ...prev,
          [taskId]: [...(prev[taskId] || []), entry],
        }));
      }
    },
    [user, currentUserProfile]
  );

  const subscribeToTaskActivity = useCallback(
    (
      taskId: string,
      onData: (activity: TaskActivity[]) => void,
      onError?: (msg: string) => void
    ) => {
      if (!user || !currentUserProfile?.companyId) {
        onData(localDemoActivity[taskId] || []);
        return () => {};
      }
      const companyId = currentUserProfile.companyId;
      const activityRef = collection(db, 'companies', companyId, 'tasks', taskId, 'activity');
      return onSnapshot(
        query(activityRef, orderBy('createdAt', 'asc')),
        (snap) => {
          const list: TaskActivity[] = [];
          snap.forEach((d) => {
            const data = d.data();
            const actorRole: UserRole =
              data.actorRole === 'ceo' || data.actorRole === 'manager' || data.actorRole === 'employee'
                ? data.actorRole
                : 'employee';
            list.push({
              id: d.id,
              actorId: String(data.actorId || ''),
              actorName: String(data.actorName || 'Team Member'),
              actorRole,
              actorAvatar: typeof data.actorAvatar === 'string' ? data.actorAvatar : undefined,
              field: String(data.field || ''),
              before: String(data.before || ''),
              after: String(data.after || ''),
              message: String(data.message || ''),
              createdAt: data.createdAt,
              createdAtMillis: toMillis(data.createdAt) ?? Date.now(),
            });
          });
          onData(list);
        },
        (err) => {
          const info = buildFirestoreErrorInfo(
            err,
            OperationType.LIST,
            `companies/${companyId}/tasks/${taskId}/activity`
          );
          console.error('Task activity onSnapshot error:', JSON.stringify(info));
          onError?.(err.message);
        }
      );
    },
    [user, currentUserProfile?.companyId, localDemoActivity]
  );

  // Task Mutations
  const createTask = useCallback(
    async (input: CreateTaskInput) => {
      const newId =
        'task_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
      const isCompleted = input.status === 'COMPLETED';
      const dueDateValue = input.dueDate ? input.dueDate.trim().slice(0, 40) : null;
      const cleanSubtasks = sanitizeSubtasks(input.subtasks || []);
      const cleanBlockedBy = Array.from(new Set((input.blockedBy || []).filter((id) => id !== newId))).slice(0, 100);

      if (user && currentUserProfile) {
        const targetUid = input.assignedTo || currentUserProfile.uid;
        const matchedAssignee = teamUsers.find((u) => u.uid === targetUid);
        const targetName =
          input.assignedToName?.trim() ||
          matchedAssignee?.name ||
          currentUserProfile.name;

        const payload = {
          id: newId,
          title: input.title.trim().slice(0, 200),
          description: input.description.trim().slice(0, 2000),
          assignedTo: targetUid,
          assignedToName: targetName.slice(0, 120),
          assignedBy: currentUserProfile.uid,
          assignedByName: currentUserProfile.name.slice(0, 120),
          department: (input.department.trim() || currentUserProfile.department).slice(0, 100),
          priority: input.priority,
          status: STATUS_LABELS[input.status],
          dueDate: dueDateValue,
          subtasks: cleanSubtasks,
          blockedBy: cleanBlockedBy,
          attachments: input.attachments || [],
          createdAt: serverTimestamp(),
          completedAt: isCompleted ? serverTimestamp() : null,
        };

        const companyId = currentUserProfile.companyId;
        if (!companyId) throw new Error('No active company workspace.');
        const path = `companies/${companyId}/tasks/${newId}`;
        try {
          await setDoc(doc(db, 'companies', companyId, 'tasks', newId), payload);
          await addTaskComment(
            newId,
            `Created task and assigned to ${payload.assignedToName} (${STATUS_LABELS[input.status]}).`,
            'activity'
          );
          await writeTaskActivity(newId, 'task', '', payload.title);
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      } else {
        const localTask = makeDemoTask({
          id: newId,
          title: input.title.trim(),
          description: input.description.trim(),
          department: input.department.trim() || 'Engineering',
          priority: input.priority,
          status: input.status,
          assignedTo: input.assignedTo || 'demo-ceo',
          assignedToName: input.assignedToName || 'Alex Rivera',
          dueDate: dueDateValue,
          subtasks: cleanSubtasks,
          blockedBy: cleanBlockedBy,
          createdAtMillis: Date.now(),
        });
        setTasks((prev) => [localTask, ...prev]);
      }
    },
    [user, currentUserProfile, teamUsers, addTaskComment, writeTaskActivity]
  );

  const updateTask = useCallback(
    async (
      taskId: string,
      partial: Partial<CreateTaskInput>,
      options?: { revisionNote?: string; allowBlocked?: boolean }
    ) => {
      const existingTask = tasks.find((t) => t.id === taskId);
      const activityLogs: { text: string; type: 'revision' }[] = [];
      const trackedChanges: { field: string; before: string; after: string }[] = [];

      if (partial.status !== undefined && existingTask && partial.status !== existingTask.status) {
        if (
          (partial.status === 'IN_PROGRESS' || partial.status === 'COMPLETED') &&
          existingTask.blockedBy?.length &&
          options?.allowBlocked !== true
        ) {
          const unresolved = existingTask.blockedBy.filter((blockerId) => {
            const blocker = tasks.find((candidate) => candidate.id === blockerId);
            return !blocker || blocker.status !== 'COMPLETED';
          });
          if (unresolved.length > 0) {
            throw new Error('This task is blocked by unfinished prerequisites. Confirm the override before continuing.');
          }
        }
        if (options?.revisionNote?.trim()) {
          activityLogs.push({
            text: `Sent back to ${STATUS_LABELS[partial.status]} with revision note: "${options.revisionNote.trim()}"`,
            type: 'revision',
          });
        }
        trackedChanges.push({
          field: 'status',
          before: STATUS_LABELS[existingTask.status],
          after: STATUS_LABELS[partial.status],
        });
      }

      if (
        partial.assignedTo !== undefined &&
        existingTask &&
        partial.assignedTo !== existingTask.assignedTo
      ) {
        const matched = teamUsers.find((u) => u.uid === partial.assignedTo);
        trackedChanges.push({
          field: 'assignee',
          before: existingTask.assignedToName || 'Unassigned',
          after: partial.assignedToName || matched?.name || 'Team Member',
        });
      }
      if (existingTask && partial.priority !== undefined && partial.priority !== existingTask.priority) {
        trackedChanges.push({ field: 'priority', before: existingTask.priority, after: partial.priority });
      }
      if (existingTask && partial.dueDate !== undefined && partial.dueDate !== existingTask.dueDate) {
        trackedChanges.push({ field: 'due date', before: existingTask.dueDate || 'No date', after: partial.dueDate || 'No date' });
      }
      if (existingTask && partial.subtasks !== undefined) {
        const beforeDone = existingTask.subtasks.filter((item) => item.completed).length;
        const afterDone = partial.subtasks.filter((item) => item.completed).length;
        if (JSON.stringify(existingTask.subtasks) !== JSON.stringify(partial.subtasks)) {
          trackedChanges.push({
            field: 'checklist',
            before: `${beforeDone}/${existingTask.subtasks.length} complete`,
            after: `${afterDone}/${partial.subtasks.length} complete`,
          });
        }
      }
      if (existingTask && partial.blockedBy !== undefined) {
        const before = existingTask.blockedBy || [];
        const after = Array.from(new Set(partial.blockedBy.filter((id) => id !== taskId))).slice(0, 100);
        if (JSON.stringify(before) !== JSON.stringify(after)) {
          trackedChanges.push({ field: 'dependencies', before: `${before.length} prerequisite(s)`, after: `${after.length} prerequisite(s)` });
        }
      }
      if (existingTask && partial.title !== undefined && partial.title !== existingTask.title) {
        trackedChanges.push({ field: 'title', before: existingTask.title, after: partial.title });
      }
      if (existingTask && partial.department !== undefined && partial.department !== existingTask.department) {
        trackedChanges.push({ field: 'department', before: existingTask.department, after: partial.department });
      }
      if (existingTask && partial.description !== undefined && partial.description !== existingTask.description) {
        trackedChanges.push({
          field: 'description',
          before: existingTask.description,
          after: partial.description.slice(0, 2000),
        });
      }

      if (user && currentUserProfile) {
        const path = `tasks/${taskId}`;
        const updatePayload: Record<string, unknown> = {};

        const isEmployeeStatusOnly =
          currentUserProfile.role === 'employee' &&
          existingTask &&
          !(
            existingTask.assignedBy === currentUserProfile.uid &&
            existingTask.assignedTo === currentUserProfile.uid
          );

        if (!isEmployeeStatusOnly) {
          if (partial.title !== undefined) {
            updatePayload.title = partial.title.trim().slice(0, 200);
          }
          if (partial.description !== undefined) {
            updatePayload.description = partial.description.trim().slice(0, 2000);
          }
          if (partial.assignedTo !== undefined) {
            updatePayload.assignedTo = partial.assignedTo;
            const matched = teamUsers.find((u) => u.uid === partial.assignedTo);
            updatePayload.assignedToName = (
              partial.assignedToName ??
              matched?.name ??
              existingTask?.assignedToName ??
              ''
            ).slice(0, 120);
          } else if (partial.assignedToName !== undefined) {
            updatePayload.assignedToName = partial.assignedToName.trim().slice(0, 120);
          }
          if (partial.department !== undefined && currentUserProfile.role === 'ceo') {
            updatePayload.department = partial.department.trim().slice(0, 100);
          }
          if (partial.priority !== undefined) {
            updatePayload.priority = partial.priority;
          }
          if (partial.dueDate !== undefined) {
            updatePayload.dueDate = partial.dueDate
              ? partial.dueDate.trim().slice(0, 40)
              : null;
          }
        }

        if (partial.subtasks !== undefined) {
          updatePayload.subtasks = sanitizeSubtasks(partial.subtasks);
        }
        if (partial.blockedBy !== undefined) {
          updatePayload.blockedBy = Array.from(new Set(partial.blockedBy.filter((id) => id !== taskId))).slice(0, 100);
        }

        if (partial.status !== undefined) {
          updatePayload.status = STATUS_LABELS[partial.status];
          const wasCompleted = existingTask?.status === 'COMPLETED';
          const willComplete = partial.status === 'COMPLETED';
          if (willComplete && !wasCompleted) {
            updatePayload.completedAt = serverTimestamp();
          } else if (!willComplete && wasCompleted) {
            updatePayload.completedAt = null;
          }
        }
        if (partial.attachments !== undefined) {
          updatePayload.attachments = partial.attachments;
        }

        if (Object.keys(updatePayload).length === 0) return;

        if (!currentUserProfile?.companyId) return;
        const companyId = currentUserProfile.companyId;
        try {
          const batch = writeBatch(db);
          batch.update(doc(db, 'companies', companyId, 'tasks', taskId), updatePayload);
          for (const change of trackedChanges) {
            const activityRef = doc(collection(db, 'companies', companyId, 'tasks', taskId, 'activity'));
            const message = `${currentUserProfile.name} changed ${change.field} from ${change.before || '—'} to ${change.after || '—'}.`;
            batch.set(activityRef, {
              id: activityRef.id,
              actorId: currentUserProfile.uid,
              actorName: currentUserProfile.name,
              actorRole: currentUserProfile.role,
              actorAvatar: currentUserProfile.avatarColorHex,
              field: change.field,
              before: change.before.slice(0, 2000),
              after: change.after.slice(0, 2000),
              message: message.slice(0, 2200),
              createdAt: serverTimestamp(),
            });
          }
          await batch.commit();
          for (const entry of activityLogs) {
            await addTaskComment(taskId, entry.text, entry.type);
          }
        } catch (err) {
          handleFirestoreError(
            err,
            OperationType.UPDATE,
            `companies/${companyId}/tasks/${taskId}`
          );
        }
      } else {
        setTasks((prev) =>
          prev.map((t) => {
            if (t.id !== taskId) return t;
            const nextStatus = partial.status ?? t.status;
            const nextDept = partial.department ?? t.department;
            const nextDue = partial.dueDate !== undefined ? partial.dueDate : t.dueDate;
            const nextSubtasks =
              partial.subtasks !== undefined ? sanitizeSubtasks(partial.subtasks) : t.subtasks;
            const nextAssignedTo = partial.assignedTo ?? t.assignedTo;
            const matched = teamUsers.find((u) => u.uid === nextAssignedTo);
            const nextAssignedName =
              partial.assignedToName ?? matched?.name ?? t.assignedToName;
            return {
              ...t,
              ...partial,
              assignedTo: nextAssignedTo,
              assignedToName: nextAssignedName,
              assigneeName: nextAssignedName,
              assigneeColorHex: getAvatarColorForUser(nextAssignedTo),
              department: nextDept,
              category: nextDept,
              subtasks: nextSubtasks,
              blockedBy:
                partial.blockedBy !== undefined
                  ? Array.from(new Set(partial.blockedBy.filter((id) => id !== taskId))).slice(0, 100)
                  : t.blockedBy || [],
              attachments: partial.attachments ?? t.attachments ?? [],
              checklistTotal: nextSubtasks.length,
              checklistCompleted: nextSubtasks.filter((s) => s.completed).length,
              cardColorHex: getPastelForDepartment(nextDept),
              dueDate: nextDue,
              dueDateMillis: nextDue ? dateStringToMillis(nextDue) : null,
              completedAtMillis:
                nextStatus === 'COMPLETED'
                  ? t.completedAtMillis || Date.now()
                  : null,
            };
          })
        );
        for (const change of trackedChanges) {
          await writeTaskActivity(taskId, change.field, change.before, change.after);
        }
        for (const entry of activityLogs) {
          await addTaskComment(taskId, entry.text, entry.type);
        }
      }
    },
    [user, currentUserProfile, tasks, teamUsers, addTaskComment, writeTaskActivity]
  );

  const updateTaskSubtasks = useCallback(
    async (taskId: string, subtasks: SubtaskItem[]) => {
      await updateTask(taskId, { subtasks });
    },
    [updateTask]
  );

  const deleteTask = useCallback(
    async (taskId: string) => {
      if (user && currentUserProfile?.companyId) {
        if (currentUserProfile.role !== 'ceo') {
          throw new Error('Only workspace administrators can delete tasks.');
        }
        const companyId = currentUserProfile.companyId;
        const path = `companies/${companyId}/tasks/${taskId}`;
        try {
          await deleteDoc(doc(db, 'companies', companyId, 'tasks', taskId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, path);
        }
      } else {
        setTasks((prev) => prev.filter((t) => t.id !== taskId));
      }
    },
    [user, currentUserProfile]
  );

  const toggleTaskStatus = useCallback(
    async (taskId: string) => {
      const target = tasks.find((t) => t.id === taskId);
      if (!target) return;
      const isCompleted = target.status === 'COMPLETED';
      const nextStatus: WorkflowStatus = isCompleted ? 'PENDING' : 'COMPLETED';
      await updateTask(taskId, { status: nextStatus });
    },
    [tasks, updateTask]
  );

  const uploadTaskAttachment = useCallback(
    async (taskId: string, file: File): Promise<TaskAttachment> => {
      if (!user || !currentUserProfile?.companyId) {
        throw new Error('Sign in to upload task attachments.');
      }
      if (file.size > 25 * 1024 * 1024) {
        throw new Error('Attachments must be 25 MB or smaller.');
      }
      const companyId = currentUserProfile.companyId;
      const safeName = file.name.replace(/[\\/]/g, '_').slice(0, 180) || 'attachment';
      const path = `companies/${companyId}/tasks/${taskId}/attachments/${currentUserProfile.uid}/${Date.now()}_${safeName}`;
      const objectRef = storageRef(storage, path);
      let metadataSaved = false;
      try {
        await uploadBytes(objectRef, file, { contentType: file.type || 'application/octet-stream' });
        const downloadURL = await getDownloadURL(objectRef);
        const attachment: TaskAttachment = {
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          name: safeName,
          size: file.size,
          contentType: file.type || 'application/octet-stream',
          storagePath: path,
          downloadURL,
          uploadedBy: currentUserProfile.uid,
          createdAtMillis: Date.now(),
        };
        await updateDoc(doc(db, 'companies', companyId, 'tasks', taskId), {
          attachments: arrayUnion(attachment),
        });
        metadataSaved = true;
        try {
          await writeTaskActivity(taskId, 'attachment', '', safeName);
        } catch (activityError) {
          console.error('Attachment uploaded but its activity event could not be recorded:', activityError);
        }
        return attachment;
      } catch (err) {
        if (!metadataSaved) {
          try {
            await deleteObject(objectRef);
          } catch (cleanupError) {
            console.error('Unable to clean up incomplete task attachment upload:', cleanupError);
          }
        }
        handleFirestoreError(
          err,
          OperationType.WRITE,
          `companies/${companyId}/tasks/${taskId}/attachments`
        );
      }
    },
    [user, currentUserProfile, writeTaskActivity]
  );

  const deleteTaskAttachment = useCallback(
    async (taskId: string, attachment: TaskAttachment) => {
      if (!user || !currentUserProfile?.companyId) {
        throw new Error('Sign in to remove task attachments.');
      }
      const companyId = currentUserProfile.companyId;
      const taskRef = doc(db, 'companies', companyId, 'tasks', taskId);
      try {
        await updateDoc(taskRef, { attachments: arrayRemove(attachment) });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `companies/${companyId}/tasks/${taskId}`);
      }
      try {
        await deleteObject(storageRef(storage, attachment.storagePath));
        await writeTaskActivity(taskId, 'attachment', attachment.name, '');
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.DELETE,
          `companies/${companyId}/tasks/${taskId}/attachments`
        );
      }
    },
    [user, currentUserProfile, writeTaskActivity]
  );

  const setPresenceContext = useCallback(
    (context: 'board' | 'task', taskId?: string) => {
      setPresenceTarget({ context, taskId: context === 'task' ? taskId : undefined });
    },
    []
  );

  // CEO Team Management mutation
  const updateUserMember = useCallback(
    async (
      targetUid: string,
      updates: {
        role?: UserRole;
        department?: string;
        name?: string;
        jobTitle?: string;
        isActive?: boolean;
      }
    ) => {
      if (user && currentUserProfile?.role !== 'ceo') {
        throw new Error('Only workspace administrators can manage member roles and access.');
      }
      const payload: Record<string, unknown> = {};
      if (updates.role) payload.role = updates.role;
      if (updates.department !== undefined) {
        payload.department = updates.department.trim().slice(0, 100);
      }
      if (updates.name !== undefined) {
        payload.name = updates.name.trim().slice(0, 120);
      }
      if (updates.jobTitle !== undefined) {
        payload.jobTitle = updates.jobTitle.trim().slice(0, 120);
      }
      if (updates.isActive !== undefined) {
        payload.isActive = updates.isActive;
      }

      if (Object.keys(payload).length === 0) return;

      if (user && currentUserProfile?.companyId) {
        const companyId = currentUserProfile.companyId;
        const path = `companies/${companyId}/members/${targetUid}`;
        try {
          await updateDoc(doc(db, 'companies', companyId, 'members', targetUid), payload);
          // Also keep global /users/{targetUid} in sync
          await updateDoc(doc(db, 'users', targetUid), payload);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      } else {
        setTeamUsers((prev) =>
          prev.map((u) => (u.uid === targetUid ? { ...u, ...payload } : u))
        );
      }
    },
    [user, currentUserProfile]
  );

  // Department CRUD (CEO writes directly to companies/{companyId}/departments/{deptId})
  const createDepartment = useCallback(
    async (name: string, colorHex?: string) => {
      if (user && currentUserProfile?.role !== 'ceo') {
        throw new Error('Only workspace administrators can manage departments.');
      }
      const clean = name.trim().slice(0, 100);
      if (!clean) return;
      const deptId =
        'dept_' +
        clean
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_+|_+$/g, '')
          .slice(0, 60) +
        '_' +
        Math.random().toString(36).slice(2, 6);
      const color = (colorHex || getDepartmentColor(clean)).slice(0, 20);

      if (user && currentUserProfile?.role === 'ceo' && currentUserProfile?.companyId) {
        const companyId = currentUserProfile.companyId;
        const path = `companies/${companyId}/departments/${deptId}`;
        try {
          await setDoc(doc(db, 'companies', companyId, 'departments', deptId), {
            id: deptId,
            name: clean,
            colorHex: color,
            createdAt: serverTimestamp(),
          });
          await updateDoc(doc(db, 'companies', companyId), { departments: arrayUnion(clean) });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      } else {
        setLocalDemoDepartments((prev) => {
          if (prev.some((d) => d.name.toLowerCase() === clean.toLowerCase())) return prev;
          return [
            ...prev,
            { id: deptId, name: clean, colorHex: color, createdAt: Date.now(), isManaged: true },
          ];
        });
      }
    },
    [user, currentUserProfile]
  );

  const renameDepartment = useCallback(
    async (deptId: string, oldName: string, newName: string, colorHex?: string) => {
      if (user && currentUserProfile?.role !== 'ceo') {
        throw new Error('Only workspace administrators can manage departments.');
      }
      const clean = newName.trim().slice(0, 100);
      if (!clean) return;
      const color = (colorHex || getDepartmentColor(clean)).slice(0, 20);

      if (user && currentUserProfile?.role === 'ceo' && currentUserProfile?.companyId) {
        const companyId = currentUserProfile.companyId;
        const existingManaged = managedDepartments.find((d) => d.id === deptId);
        if (existingManaged) {
          const path = `companies/${companyId}/departments/${deptId}`;
          try {
            await updateDoc(doc(db, 'companies', companyId, 'departments', deptId), {
              name: clean,
              colorHex: color,
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, path);
          }
        } else {
          await createDepartment(clean, color);
        }

        // Propagate rename to matching tasks and team members
        const matchingTasks = tasks.filter((t) => t.department === oldName);
        await updateDoc(doc(db, 'companies', companyId), { departments: arrayRemove(oldName) });
        await updateDoc(doc(db, 'companies', companyId), { departments: arrayUnion(clean) });
        for (const t of matchingTasks) {
          await updateTask(t.id, { department: clean });
        }
        const matchingUsers = teamUsers.filter((u) => u.department === oldName);
        for (const u of matchingUsers) {
          await updateDoc(doc(db, 'companies', companyId, 'members', u.uid), {
            department: clean,
          });
          await updateDoc(doc(db, 'users', u.uid), { department: clean });
        }
      } else {
        setLocalDemoDepartments((prev) =>
          prev.map((d) => (d.id === deptId ? { ...d, name: clean, colorHex: color } : d))
        );
        setTasks((prev) =>
          prev.map((t) =>
            t.department === oldName
              ? {
                  ...t,
                  department: clean,
                  category: clean,
                  cardColorHex: getPastelForDepartment(clean),
                }
              : t
          )
        );
        setTeamUsers((prev) =>
          prev.map((u) => (u.department === oldName ? { ...u, department: clean } : u))
        );
      }
    },
    [user, currentUserProfile, managedDepartments, tasks, teamUsers, createDepartment, updateTask]
  );

  const removeDepartment = useCallback(
    async (deptId: string) => {
      if (user && currentUserProfile?.role !== 'ceo') {
        throw new Error('Only workspace administrators can manage departments.');
      }
      if (user && currentUserProfile?.role === 'ceo' && currentUserProfile?.companyId) {
        const companyId = currentUserProfile.companyId;
        const path = `companies/${companyId}/departments/${deptId}`;
        try {
          await deleteDoc(doc(db, 'companies', companyId, 'departments', deptId));
          const department = managedDepartments.find((item) => item.id === deptId);
          if (department) {
            await updateDoc(doc(db, 'companies', companyId), {
              departments: arrayRemove(department.name),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, path);
        }
      } else {
        setLocalDemoDepartments((prev) => prev.filter((d) => d.id !== deptId));
      }
    },
    [user, currentUserProfile, managedDepartments]
  );

  // Personal Note Mutations (companies/{companyId}/notes scoped by authorId)
  const createNote = useCallback(
    async (noteData: Omit<NoteEntity, 'id' | 'createdAtMillis' | 'updatedAtMillis'>) => {
      const now = Date.now();
      const newId =
        'note_' + now + '_' + Math.random().toString(36).substring(2, 7);
      const newNote: NoteEntity = {
        id: newId,
        title: noteData.title.trim().slice(0, 200),
        content: noteData.content.trim().slice(0, 5000),
        project: (noteData.project || '').trim().slice(0, 100),
        isPinned: Boolean(noteData.isPinned),
        colorHex: (noteData.colorHex || '#FEF3C7').slice(0, 20),
        createdAtMillis: now,
        updatedAtMillis: now,
      };

      if (user && currentUserProfile?.companyId) {
        const companyId = currentUserProfile.companyId;
        const path = `companies/${companyId}/notes/${newId}`;
        try {
          await setDoc(doc(db, 'companies', companyId, 'notes', newId), {
            ...newNote,
            authorId: user.uid,
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      } else {
        setNotes((prev) => [newNote, ...prev]);
      }
    },
    [user, currentUserProfile?.companyId]
  );

  const updateNote = useCallback(
    async (noteId: string, partial: Partial<NoteEntity>) => {
      const updatePayload: Record<string, unknown> = {
        updatedAtMillis: Date.now(),
      };
      if (partial.title !== undefined) {
        updatePayload.title = partial.title.trim().slice(0, 200);
      }
      if (partial.content !== undefined) {
        updatePayload.content = partial.content.trim().slice(0, 5000);
      }
      if (partial.project !== undefined) {
        updatePayload.project = partial.project.trim().slice(0, 100);
      }
      if (partial.isPinned !== undefined) {
        updatePayload.isPinned = Boolean(partial.isPinned);
      }
      if (partial.colorHex !== undefined) {
        updatePayload.colorHex = partial.colorHex.slice(0, 20);
      }

      if (user && currentUserProfile?.companyId) {
        const companyId = currentUserProfile.companyId;
        const path = `companies/${companyId}/notes/${noteId}`;
        try {
          await updateDoc(doc(db, 'companies', companyId, 'notes', noteId), updatePayload);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      } else {
        setNotes((prev) =>
          prev.map((n) => (n.id === noteId ? { ...n, ...updatePayload } : n))
        );
      }
    },
    [user, currentUserProfile?.companyId]
  );

  const deleteNote = useCallback(
    async (noteId: string) => {
      if (user && currentUserProfile?.companyId) {
        const companyId = currentUserProfile.companyId;
        const path = `companies/${companyId}/notes/${noteId}`;
        try {
          await deleteDoc(doc(db, 'companies', companyId, 'notes', noteId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, path);
        }
      } else {
        setNotes((prev) => prev.filter((n) => n.id !== noteId));
      }
    },
    [user, currentUserProfile?.companyId]
  );

  const togglePinNote = useCallback(
    async (noteId: string) => {
      const target = notes.find((n) => n.id === noteId);
      if (!target) return;
      await updateNote(noteId, { isPinned: !target.isPinned });
    },
    [notes, updateNote]
  );

  // Computations
  const taskCountsByProject = useMemo(() => {
    const map: Record<string, number> = {};
    for (const t of tasks) {
      const dept = t.department || t.category;
      if (dept) {
        map[dept] = (map[dept] || 0) + 1;
      }
    }
    return map;
  }, [tasks]);

  const taskCountsByStatus = useMemo(() => {
    const map: Record<WorkflowStatus, number> = {
      PENDING: 0,
      IN_PROGRESS: 0,
      IN_REVIEW: 0,
      COMPLETED: 0,
    };
    for (const t of tasks) {
      if (t.status in map) {
        map[t.status]++;
      }
    }
    return map;
  }, [tasks]);

  return {
    tasks,
    teamUsers,
    projects,
    managedDepartments,
    notes,
    isSyncing,
    syncError,
    taskCountsByProject,
    taskCountsByStatus,
    createTask,
    updateTask,
    updateTaskSubtasks,
    deleteTask,
    toggleTaskStatus,
    uploadTaskAttachment,
    deleteTaskAttachment,
    presence,
    setPresenceContext,
    subscribeToTaskComments,
    subscribeToTaskActivity,
    addTaskComment,
    updateUserMember,
    createDepartment,
    renameDepartment,
    removeDepartment,
    createNote,
    updateNote,
    deleteNote,
    togglePinNote,
  };
}
