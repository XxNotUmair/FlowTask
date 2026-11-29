import React, { useState, useMemo, useEffect } from 'react';
import { AuthProvider, useAuth } from './firebase/authContext';
import { useFlowTaskData, CreateTaskInput } from './firebase/useFlowTaskData';
import { ToastProvider, useToast } from './components/ToastContext';
import { Header } from './components/Header';
import { Sidebar, SidebarScope } from './components/Sidebar';
import { StatusTabs } from './components/StatusTabs';
import { TaskListView } from './components/TaskListView';
import { KanbanBoardView } from './components/KanbanBoardView';
import { TeamWorkloadView } from './components/TeamWorkloadView';
import { AnalyticsView } from './components/AnalyticsView';
import { ExportMenu } from './components/ExportMenu';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { ScheduleView } from './components/ScheduleView';
import { NotesView } from './components/NotesView';
import { SettingsView } from './components/SettingsView';
import { TaskDetailDrawer } from './components/TaskDetailDrawer';
import { ConfirmDeleteModal } from './components/ConfirmDeleteModal';
import { TaskModal } from './components/TaskModal';
import { ProjectModal } from './components/ProjectModal';
import { NoteModal } from './components/NoteModal';
import { AuthModal } from './components/AuthModal';
import { ProfileSetupModal } from './components/ProfileSetupModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  TaskEntity,
  NoteEntity,
  WorkflowStatus,
  AndroidTaskPriority,
  ViewTab,
  WorkspaceLayout,
  UserSettings,
  DEFAULT_USER_SETTINGS,
  STATUS_LABELS,
  PRIORITY_LABELS,
} from './types/flowTask';
import {
  filterTasks,
  getTaskDateString,
  getTodayDateString,
  isTaskDueToday,
  isTaskOverdue,
} from './utils/taskCalculations';
import {
  List,
  Columns3,
  Users,
  Plus,
  Sparkles,
  Building2,
  MailCheck,
  RefreshCw,
  X,
  ShieldAlert,
} from 'lucide-react';

function DashboardContent() {
  const {
    user,
    activeCompany,
    currentUserProfile,
    isAccountDeactivated,
    updateMySettings,
    resendVerificationEmail,
    refreshAuthUser,
  } = useAuth();
  const { showToast } = useToast();

  const {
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
    deleteTask,
    presence,
    setPresenceContext,
    uploadTaskAttachment,
    deleteTaskAttachment,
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
  } = useFlowTaskData();

  const [currentView, setCurrentView] = useState<ViewTab>('tasks');
  const [selectedScope, setSelectedScope] = useState<SidebarScope>('all');
  const [statusFilter, setStatusFilter] = useState<WorkflowStatus | 'all'>('all');
  const [priorityFilter, setPriorityFilter] = useState<AndroidTaskPriority | 'all'>('all');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [dueTodayOnly, setDueTodayOnly] = useState(false);
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [employeeFilterUid, setEmployeeFilterUid] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);

  const [localDemoSettings, setLocalDemoSettings] = useState<UserSettings>(
    DEFAULT_USER_SETTINGS
  );
  const activeSettings = currentUserProfile?.settings || localDemoSettings;
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const stored = window.localStorage.getItem('flowtask-theme');
    return stored === 'dark' ? 'dark' : 'light';
  });

  useEffect(() => {
    const stored = window.localStorage.getItem('flowtask-theme');
    const nextTheme = currentUserProfile?.settings?.theme || (stored === 'dark' ? 'dark' : 'light');
    setTheme(nextTheme);
    document.documentElement.dataset.theme = nextTheme;
  }, [currentUserProfile?.settings?.theme]);

  const handleToggleTheme = async () => {
    const nextTheme: 'light' | 'dark' = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    document.documentElement.dataset.theme = nextTheme;
    window.localStorage.setItem('flowtask-theme', nextTheme);
    const nextSettings = { ...activeSettings, theme: nextTheme };
    if (user) {
      try {
        await updateMySettings(nextSettings);
      } catch (error) {
        showToast({
          title: 'Theme preference was not synced',
          description: error instanceof Error ? error.message : undefined,
          type: 'error',
        });
      }
    } else {
      setLocalDemoSettings(nextSettings);
    }
  };

  const [workspaceLayout, setWorkspaceLayout] = useState<WorkspaceLayout>(
    activeSettings.defaultView || 'list'
  );
  const [hasAppliedDefaultView, setHasAppliedDefaultView] = useState(false);

  useEffect(() => {
    if (currentUserProfile?.settings?.defaultView && !hasAppliedDefaultView) {
      setWorkspaceLayout(currentUserProfile.settings.defaultView);
      setHasAppliedDefaultView(true);
    }
  }, [currentUserProfile?.settings?.defaultView, hasAppliedDefaultView]);

  const [selectedScheduleDate, setSelectedScheduleDate] = useState<string>(
    getTodayDateString()
  );

  // Drawer & Modals state
  const [activeDrawerTaskId, setActiveDrawerTaskId] = useState<string | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<TaskEntity | null>(null);
  const [isDeletingTask, setIsDeletingTask] = useState(false);

  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [taskToEdit, setTaskToEdit] = useState<TaskEntity | null>(null);
  const [defaultTaskDate, setDefaultTaskDate] = useState<string | undefined>(undefined);

  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);

  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);
  const [noteToEdit, setNoteToEdit] = useState<NoteEntity | null>(null);

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [verificationMsg, setVerificationMsg] = useState<string | null>(null);

  const todayStr = getTodayDateString();
  const canViewWorkload =
    !user ||
    currentUserProfile?.role === 'ceo' ||
    currentUserProfile?.role === 'manager';
  const isCeo = !user || currentUserProfile?.role === 'ceo';

  const activeDrawerTask = useMemo(() => {
    if (!activeDrawerTaskId) return null;
    return tasks.find((t) => t.id === activeDrawerTaskId) || null;
  }, [tasks, activeDrawerTaskId]);

  const myTaskCount = useMemo(() => {
    const uid = currentUserProfile?.uid || 'demo-ceo';
    return tasks.filter((t) => t.assignedTo === uid).length;
  }, [tasks, currentUserProfile?.uid]);

  const todayTasksCount = useMemo(() => {
    return tasks.filter((t) => isTaskDueToday(t, todayStr)).length;
  }, [tasks, todayStr]);

  const overdueTasksCount = useMemo(() => {
    return tasks.filter((t) => isTaskOverdue(t, todayStr)).length;
  }, [tasks, todayStr]);

  const handleSelectSidebarScope = (scope: SidebarScope) => {
    setSelectedScope(scope);
    if (scope === 'all' || scope === 'mine') {
      setDepartmentFilter('all');
      setDueTodayOnly(false);
      setOverdueOnly(false);
    } else if (scope === 'today') {
      setDepartmentFilter('all');
      setDueTodayOnly(true);
      setOverdueOnly(false);
    } else if (scope === 'overdue') {
      setDepartmentFilter('all');
      setDueTodayOnly(false);
      setOverdueOnly(true);
    } else {
      setDepartmentFilter(scope);
      setDueTodayOnly(false);
      setOverdueOnly(false);
    }
    if (currentView !== 'tasks') {
      setCurrentView('tasks');
    }
  };

  const filteredTasks = useMemo(() => {
    let baseList = tasks;
    if (selectedScope === 'mine') {
      const uid = currentUserProfile?.uid || 'demo-ceo';
      baseList = baseList.filter((t) => t.assignedTo === uid);
    }
    return filterTasks(baseList, {
      status: statusFilter,
      priority: priorityFilter,
      projectName: departmentFilter,
      searchQuery,
      dueTodayOnly,
      overdueOnly,
      assignedToUid: employeeFilterUid || undefined,
      todayStr,
    });
  }, [
    tasks,
    selectedScope,
    currentUserProfile?.uid,
    statusFilter,
    priorityFilter,
    departmentFilter,
    searchQuery,
    dueTodayOnly,
    overdueOnly,
    employeeFilterUid,
    todayStr,
  ]);

  const hasActiveFilters =
    statusFilter !== 'all' ||
    priorityFilter !== 'all' ||
    departmentFilter !== 'all' ||
    dueTodayOnly ||
    overdueOnly ||
    Boolean(employeeFilterUid) ||
    Boolean(searchQuery.trim());

  const clearAllFilters = () => {
    setSelectedScope('all');
    setStatusFilter('all');
    setPriorityFilter('all');
    setDepartmentFilter('all');
    setDueTodayOnly(false);
    setOverdueOnly(false);
    setEmployeeFilterUid('');
    setSearchQuery('');
  };

  // Task Handlers
  const handleOpenAddTask = (date?: string) => {
    setTaskToEdit(null);
    setDefaultTaskDate(date);
    setIsTaskModalOpen(true);
  };

  const handleOpenTaskDrawer = (task: TaskEntity) => {
    setActiveDrawerTaskId(task.id);
    setPresenceContext('task', task.id);
  };

  const handleSaveTask = async (taskData: CreateTaskInput, editingId?: string) => {
    if (editingId) {
      await updateTask(editingId, taskData);
      showToast({
        title: 'Task updated',
        description: taskData.title,
      });
    } else {
      await createTask(taskData);
      showToast({
        title: 'Task created',
        description: `Assigned to ${taskData.assignedToName}`,
      });
    }
  };

  const handleQuickUpdateTask = async (
    taskId: string,
    partial: Partial<CreateTaskInput>,
    options?: { revisionNote?: string; allowBlocked?: boolean }
  ) => {
    let updateOptions = options;
    const target = tasks.find((task) => task.id === taskId);
    if (
      partial.status &&
      (partial.status === 'IN_PROGRESS' || partial.status === 'COMPLETED') &&
      target?.blockedBy?.length &&
      options?.allowBlocked !== true
    ) {
      const unresolved = target.blockedBy.some((dependencyId) => {
        const dependency = tasks.find((task) => task.id === dependencyId);
        return !dependency || dependency.status !== 'COMPLETED';
      });
      if (unresolved) {
        if (!window.confirm('This task is blocked by unfinished prerequisites. Move it anyway?')) return;
        updateOptions = { ...options, allowBlocked: true };
      }
    }
    await updateTask(taskId, partial, updateOptions);
    if (!options?.revisionNote) {
      if (partial.status) {
        showToast({ title: `Status moved to ${STATUS_LABELS[partial.status]}` });
      } else if (partial.assignedToName) {
        showToast({ title: `Reassigned to ${partial.assignedToName}` });
      }
    }
  };

  const handleQuickToggleStatus = async (taskId: string) => {
    const target = tasks.find((t) => t.id === taskId);
    if (!target) return;
    const nextStatus: WorkflowStatus =
      target.status === 'COMPLETED' ? 'PENDING' : 'COMPLETED';
    await handleQuickUpdateTask(taskId, { status: nextStatus });
    if (target) {
      const nextLabel = STATUS_LABELS[nextStatus];
      showToast({
        title: `Marked as ${nextLabel}`,
        description: target.title,
      });
    }
  };

  useEffect(() => {
    setPresenceContext(activeDrawerTaskId ? 'task' : 'board', activeDrawerTaskId || undefined);
  }, [activeDrawerTaskId, setPresenceContext]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.key === 'Escape') {
        setIsShortcutsOpen(false);
        setIsTaskModalOpen(false);
        setIsProjectModalOpen(false);
        setIsNoteModalOpen(false);
        setIsAuthModalOpen(false);
        setTaskToDelete(null);
        setActiveDrawerTaskId(null);
        setIsSidebarOpen(false);
        setPresenceContext('board');
        return;
      }
      const isTyping =
        target?.isContentEditable ||
        Boolean(target?.closest('input, textarea, select, [contenteditable="true"]'));
      if (isTyping) return;
      if (event.key.toLowerCase() === 'n') {
        event.preventDefault();
        handleOpenAddTask();
      } else if (event.key === '/') {
        event.preventDefault();
        const inputs = Array.from(document.querySelectorAll<HTMLInputElement>('[data-global-search="true"]'));
        const visibleInput = inputs.find((input) => input.getClientRects().length > 0) || inputs[0];
        visibleInput?.focus();
      } else if (event.key === '?') {
        event.preventDefault();
        setIsShortcutsOpen(true);
      } else if (['1', '2', '3'].includes(event.key)) {
        if (event.key === '3' && !canViewWorkload) return;
        setCurrentView('tasks');
        setWorkspaceLayout(event.key === '1' ? 'list' : event.key === '2' ? 'kanban' : 'workload');
      } else if (event.key === '4') {
        setCurrentView('analytics');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setPresenceContext, canViewWorkload]);

  const handleConfirmDeleteTask = async () => {
    if (!taskToDelete) return;
    const deletedSnapshot = { ...taskToDelete };
    setIsDeletingTask(true);
    try {
      await deleteTask(deletedSnapshot.id);
      if (activeDrawerTaskId === deletedSnapshot.id) {
        setActiveDrawerTaskId(null);
      }
      showToast({
        title: 'Task deleted',
        description: deletedSnapshot.title,
        type: 'info',
        action: {
          label: 'Undo',
          onClick: async () => {
            await createTask({
              title: deletedSnapshot.title,
              description: deletedSnapshot.description,
              department: deletedSnapshot.department,
              priority: deletedSnapshot.priority,
              status: deletedSnapshot.status,
              assignedTo: deletedSnapshot.assignedTo,
              assignedToName: deletedSnapshot.assignedToName,
              dueDate: deletedSnapshot.dueDate || null,
              subtasks: deletedSnapshot.subtasks || [],
            });
          },
        },
      });
      setTaskToDelete(null);
    } catch (err) {
      showToast({
        title: 'Could not delete task',
        description: err instanceof Error ? err.message : undefined,
        type: 'error',
      });
    } finally {
      setIsDeletingTask(false);
    }
  };

  // Note Handlers
  const handleOpenAddNote = () => {
    setNoteToEdit(null);
    setIsNoteModalOpen(true);
  };

  const handleEditNote = (note: NoteEntity) => {
    setNoteToEdit(note);
    setIsNoteModalOpen(true);
  };

  const handleSaveNote = async (
    noteData: Omit<NoteEntity, 'id' | 'createdAtMillis' | 'updatedAtMillis'>,
    editingId?: string
  ) => {
    if (editingId) {
      await updateNote(editingId, noteData);
      showToast({ title: 'Note updated' });
    } else {
      await createNote(noteData);
      showToast({ title: 'Note created' });
    }
  };

  const activeDepartment = useMemo(() => {
    if (departmentFilter === 'all') return null;
    return projects.find((p) => p.name === departmentFilter) || null;
  }, [departmentFilter, projects]);

  const filteredEmployee = useMemo(() => {
    if (!employeeFilterUid) return null;
    return teamUsers.find((u) => u.uid === employeeFilterUid) || null;
  }, [employeeFilterUid, teamUsers]);

  const roleScopeSubtitle = useMemo(() => {
    const countLabel = `${filteredTasks.length} ${
      filteredTasks.length === 1 ? 'task' : 'tasks'
    }`;
    if (!user || !currentUserProfile) {
      return `Preview Workspace · ${countLabel}`;
    }
    if (currentUserProfile.role === 'ceo') {
      return `CEO Scope · All departments · ${countLabel}`;
    }
    if (currentUserProfile.role === 'manager') {
      return `Manager Scope · ${currentUserProfile.department} · ${countLabel}`;
    }
    return `Assigned to ${currentUserProfile.name} · ${countLabel}`;
  }, [user, currentUserProfile, filteredTasks.length]);

  return (
    <div className="min-h-screen bg-slate-100/60 flex flex-col text-slate-800 font-sans antialiased">
      <section className="print-report" aria-hidden="true">
        <h1>{activeCompany?.name || currentUserProfile?.companyName || 'FlowTask Workspace'} report</h1>
        <p>Generated {new Date().toLocaleString()} · {filteredTasks.length} filtered task(s)</p>
        <h2>Tasks</h2>
        <table>
          <thead>
            <tr><th>Task</th><th>Department</th><th>Status</th><th>Priority</th><th>Assignee</th><th>Due</th><th>Checklist</th></tr>
          </thead>
          <tbody>
            {filteredTasks.map((task) => (
              <tr key={task.id}>
                <td>{task.title}</td>
                <td>{task.department}</td>
                <td>{STATUS_LABELS[task.status]}</td>
                <td>{PRIORITY_LABELS[task.priority]}</td>
                <td>{task.assignedToName}</td>
                <td>{task.dueDate || '—'}</td>
                <td>{task.checklistCompleted}/{task.checklistTotal}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <h2>Team workload</h2>
        <table>
          <thead><tr><th>Team member</th><th>Department</th><th>Open tasks</th><th>Completed tasks</th></tr></thead>
          <tbody>
            {teamUsers.map((member) => {
              const assigned = filteredTasks.filter((task) => task.assignedTo === member.uid);
              return (
                <tr key={member.uid}>
                  <td>{member.name}</td>
                  <td>{member.department}</td>
                  <td>{assigned.filter((task) => task.status !== 'COMPLETED').length}</td>
                  <td>{assigned.filter((task) => task.status === 'COMPLETED').length}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
      {/* Top Header */}
      <Header
        currentView={currentView}
        onViewChange={(v) => {
          setCurrentView(v);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        searchQuery={searchQuery}
        onSearchChange={(q) => {
          setSearchQuery(q);
          if (currentView === 'settings' && q.trim()) {
            setCurrentView('tasks');
          }
        }}
        onOpenTaskModal={() => handleOpenAddTask()}
        onOpenProjectModal={() => setIsProjectModalOpen(true)}
        onOpenNoteModal={handleOpenAddNote}
        onOpenAuthModal={() => setIsAuthModalOpen(true)}
        onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
        isSidebarOpen={isSidebarOpen}
        isSyncing={isSyncing}
        presence={presence}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onOpenShortcuts={() => setIsShortcutsOpen(true)}
      />

      {/* Deactivated Account Notice */}
      {isAccountDeactivated && (
        <div className="bg-rose-600 text-white text-xs px-4 py-2.5 flex items-center justify-center gap-2 font-medium">
          <ShieldAlert className="w-4 h-4 flex-shrink-0" />
          <span>
            Your workspace account is currently deactivated. Contact your company CEO or administrator to restore access.
          </span>
        </div>
      )}

      {/* Email Verification Notice if unverified */}
      {user && !user.emailVerified && (
        <div className="bg-indigo-600 text-white text-xs px-4 py-2.5 flex flex-wrap items-center justify-center gap-3 font-medium">
          <div className="flex items-center gap-1.5">
            <MailCheck className="w-4 h-4" />
            <span>
              Please verify your email ({user.email}) to enable Firestore writes.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                await resendVerificationEmail();
                setVerificationMsg('Verification email sent!');
              }}
              className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 transition-colors font-semibold"
            >
              Resend Email
            </button>
            <button
              type="button"
              onClick={async () => {
                const ok = await refreshAuthUser();
                setVerificationMsg(
                  ok ? 'Email verified!' : 'Not verified yet — check your inbox.'
                );
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-indigo-700 hover:bg-indigo-50 transition-colors font-semibold"
            >
              <RefreshCw className="w-3 h-3" />
              <span>I Verified</span>
            </button>
            {verificationMsg && (
              <span className="text-indigo-100">{verificationMsg}</span>
            )}
          </div>
        </div>
      )}

      {/* Demo / Preview Mode Notice */}
      {!user && (
        <div className="bg-slate-900 text-slate-100 text-xs px-4 py-2 flex flex-wrap items-center justify-center gap-2.5 font-medium">
          <span>
            Preview Mode — Viewing sample workspace data locally. Sign in to create or join a live company workspace.
          </span>
          <button
            type="button"
            onClick={() => setIsAuthModalOpen(true)}
            className="px-2.5 py-0.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white font-semibold transition-colors"
          >
            Sign In / Sync
          </button>
        </div>
      )}

      {/* Sync Error Banner if any */}
      {syncError && (
        <div className="bg-amber-500 text-white text-xs px-4 py-2 text-center font-medium">
          Sync Notice: {syncError}. Verify your Firebase connection.
        </div>
      )}

      {/* Main Container: Sidebar + Content */}
      <div className="flex-1 flex max-w-7xl w-full mx-auto">
        <Sidebar
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
          projects={projects}
          selectedProjectName={selectedScope}
          onSelectProject={handleSelectSidebarScope}
          onOpenNewProjectModal={() => setIsProjectModalOpen(true)}
          onOpenSettings={() => setCurrentView('settings')}
          isSettingsActive={currentView === 'settings'}
          canManageDepartments={isCeo}
          taskCountsByProject={taskCountsByProject}
          totalTaskCount={tasks.length}
          myTaskCount={myTaskCount}
          todayTaskCount={todayTasksCount}
          overdueTaskCount={overdueTasksCount}
        />

        {/* Content Body */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-5">
          {/* VIEW 1: WORKSPACE (LIST / KANBAN / TEAM WORKLOAD) */}
          {currentView === 'tasks' && (
            <div className="space-y-5">
              {/* Top Workspace Toolbar */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {activeDepartment ? (
                    <div
                      className="w-10 h-10 rounded-2xl flex items-center justify-center text-white shadow-xs"
                      style={{ backgroundColor: activeDepartment.colorHex }}
                    >
                      <Building2 className="w-5 h-5" />
                    </div>
                  ) : null}
                  <div>
                    <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                      {activeDepartment
                        ? activeDepartment.name
                        : selectedScope === 'mine'
                        ? 'Assigned to Me'
                        : dueTodayOnly
                        ? "Today's Deadlines"
                        : overdueOnly
                        ? 'Overdue Tasks'
                        : 'Company Workspace'}
                    </h1>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {roleScopeSubtitle}
                    </p>
                  </div>
                </div>

                {/* View Switcher + New Task CTA */}
                <div className="flex flex-wrap items-center gap-2">
                  <div
                    className="flex items-center bg-white p-1 rounded-xl border border-slate-200 shadow-2xs"
                    role="tablist"
                    aria-label="Workspace view switcher"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={workspaceLayout === 'list'}
                      onClick={() => setWorkspaceLayout('list')}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
                        workspaceLayout === 'list'
                          ? 'bg-indigo-50 text-indigo-700 font-semibold'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <List className="w-3.5 h-3.5" />
                      <span>List</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={workspaceLayout === 'kanban'}
                      onClick={() => setWorkspaceLayout('kanban')}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
                        workspaceLayout === 'kanban'
                          ? 'bg-indigo-50 text-indigo-700 font-semibold'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Columns3 className="w-3.5 h-3.5" />
                      <span>Kanban</span>
                    </button>
                    {canViewWorkload && (
                      <button
                        type="button"
                        role="tab"
                        aria-selected={workspaceLayout === 'workload'}
                        onClick={() => setWorkspaceLayout('workload')}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
                          workspaceLayout === 'workload'
                            ? 'bg-indigo-50 text-indigo-700 font-semibold'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <Users className="w-3.5 h-3.5" />
                        <span>Team Workload</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenAddTask()}
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-xs transition-colors"
                  >
                    <Plus className="w-4 h-4 stroke-[2.5]" />
                    <span>New Task</span>
                  </button>
                  <ExportMenu tasks={filteredTasks} teamUsers={teamUsers} />
                </div>
              </div>

              {/* Multi-Filter Pills Bar (visible in List & Kanban views) */}
              {workspaceLayout !== 'workload' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Department Filter Pill */}
                    <select
                      value={departmentFilter}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDepartmentFilter(val);
                        setSelectedScope(val === 'all' ? 'all' : val);
                      }}
                      className={`px-3 py-1.5 rounded-full text-base sm:text-xs font-semibold border transition-colors focus:outline-none cursor-pointer ${
                        departmentFilter !== 'all'
                          ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                          : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                      aria-label="Filter by Department"
                    >
                      <option value="all">Department: All</option>
                      {projects.map((dept) => (
                        <option key={dept.id} value={dept.name}>
                          Dept: {dept.name}
                        </option>
                      ))}
                    </select>

                    {/* Priority Filter Pill */}
                    <select
                      value={priorityFilter}
                      onChange={(e) =>
                        setPriorityFilter(
                          e.target.value as AndroidTaskPriority | 'all'
                        )
                      }
                      className={`px-3 py-1.5 rounded-full text-base sm:text-xs font-semibold border transition-colors focus:outline-none cursor-pointer ${
                        priorityFilter !== 'all'
                          ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                          : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                      aria-label="Filter by Priority"
                    >
                      <option value="all">Priority: All</option>
                      <option value="HIGH">Priority: {PRIORITY_LABELS.HIGH}</option>
                      <option value="MEDIUM">Priority: {PRIORITY_LABELS.MEDIUM}</option>
                      <option value="LOW">Priority: {PRIORITY_LABELS.LOW}</option>
                    </select>

                    {/* Selected Employee Chip */}
                    {filteredEmployee && (
                      <button
                        type="button"
                        onClick={() => setEmployeeFilterUid('')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-indigo-600 text-white"
                      >
                        <span>Assignee: {filteredEmployee.name}</span>
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={clearAllFilters}
                        className="text-xs font-semibold text-slate-500 hover:text-indigo-600 px-2 py-1"
                      >
                        Clear filters
                      </button>
                    )}
                  </div>

                  {workspaceLayout === 'list' && (
                    <StatusTabs
                      currentStatus={statusFilter}
                      onStatusChange={setStatusFilter}
                      statusCounts={taskCountsByStatus}
                      totalCount={tasks.length}
                    />
                  )}
                </div>
              )}

              {/* Workspace Body */}
              {workspaceLayout === 'workload' && canViewWorkload ? (
                <TeamWorkloadView
                  teamUsers={teamUsers}
                  tasks={tasks}
                  onFilterByEmployee={(uid) => {
                    setEmployeeFilterUid(uid);
                    setWorkspaceLayout('list');
                  }}
                />
              ) : filteredTasks.length === 0 ? (
                <div className="bg-white rounded-3xl p-10 sm:p-14 text-center border border-dashed border-slate-200">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mb-1">
                    No tasks match your filters
                  </h3>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
                    {hasActiveFilters
                      ? 'Try clearing one or more filters to view all workspace tasks.'
                      : 'Create a new task or wait for tasks assigned in your shared workflow.'}
                  </p>
                  <div className="flex items-center justify-center gap-2">
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={clearAllFilters}
                        className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors"
                      >
                        Reset Filters
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleOpenAddTask()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-semibold hover:bg-indigo-700 transition-colors shadow-xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Create Task</span>
                    </button>
                  </div>
                </div>
              ) : workspaceLayout === 'list' ? (
                <TaskListView
                  tasks={filteredTasks}
                  allTasks={tasks}
                  teamUsers={teamUsers}
                  currentUserProfile={currentUserProfile}
                  density={activeSettings.tableDensity}
                  onSelectTask={handleOpenTaskDrawer}
                  onToggleStatus={handleQuickToggleStatus}
                  onUpdateTask={handleQuickUpdateTask}
                  onDeleteRequest={setTaskToDelete}
                />
              ) : (
                <KanbanBoardView
                  tasks={filteredTasks}
                  allTasks={tasks}
                  currentUserProfile={currentUserProfile}
                  onSelectTask={handleOpenTaskDrawer}
                  onUpdateTask={handleQuickUpdateTask}
                  onToggleStatus={handleQuickToggleStatus}
                  onDeleteRequest={setTaskToDelete}
                />
              )}
            </div>
          )}

          {/* VIEW 2: SCHEDULE VIEW */}
          {currentView === 'schedule' && (
            <ScheduleView
              tasks={tasks}
              currentUserProfile={currentUserProfile}
              selectedDate={selectedScheduleDate}
              onSelectDate={setSelectedScheduleDate}
              onOpenAddTaskForDate={(date) => handleOpenAddTask(date)}
              onEditTask={handleOpenTaskDrawer}
              onDeleteTask={setTaskToDelete}
              onToggleStatus={handleQuickToggleStatus}
            />
          )}

          {/* VIEW 3: NOTES VIEW */}
          {currentView === 'notes' && (
            <NotesView
              notes={notes}
              projects={projects}
              searchQuery={searchQuery}
              onOpenAddNoteModal={handleOpenAddNote}
              onEditNote={handleEditNote}
              onDeleteNote={async (id) => {
                await deleteNote(id);
                showToast({ title: 'Note deleted', type: 'info' });
              }}
              onTogglePin={togglePinNote}
            />
          )}

          {/* VIEW 4: SETTINGS VIEW */}
          {currentView === 'settings' && (
            <SettingsView
              teamUsers={teamUsers}
              projects={projects}
              managedDepartments={managedDepartments}
              currentUserProfile={currentUserProfile}
              localDemoSettings={localDemoSettings}
              onLocalDemoSettingsChange={setLocalDemoSettings}
              onUpdateUserMember={updateUserMember}
              onCreateDepartment={createDepartment}
              onRenameDepartment={renameDepartment}
              onRemoveDepartment={removeDepartment}
            />
          )}

          {currentView === 'analytics' && <AnalyticsView tasks={tasks} />}
        </main>
      </div>

      {/* Right Slide-Over Task Detail Drawer */}
      <TaskDetailDrawer
        task={activeDrawerTask}
        tasks={tasks}
        isOpen={Boolean(activeDrawerTask)}
        onClose={() => setActiveDrawerTaskId(null)}
        projects={projects}
        teamUsers={teamUsers}
        currentUserProfile={currentUserProfile}
        onUpdateTask={updateTask}
        onDeleteRequest={setTaskToDelete}
        subscribeToTaskComments={subscribeToTaskComments}
        subscribeToTaskActivity={subscribeToTaskActivity}
        onAddComment={addTaskComment}
        presence={presence}
        onUploadAttachment={uploadTaskAttachment}
        onDeleteAttachment={deleteTaskAttachment}
      />

      {/* Delete Task Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={Boolean(taskToDelete)}
        title="Delete Task"
        description={`Are you sure you want to delete "${taskToDelete?.title}"? This action syncs across all devices and cannot be undone.`}
        confirmLabel="Delete Task"
        isDeleting={isDeletingTask}
        onCancel={() => setTaskToDelete(null)}
        onConfirm={handleConfirmDeleteTask}
      />

      {/* Task Creation Modal */}
      <TaskModal
        isOpen={isTaskModalOpen}
        onClose={() => setIsTaskModalOpen(false)}
        taskToEdit={taskToEdit}
        projects={projects}
        teamUsers={teamUsers}
        currentUserProfile={currentUserProfile}
        defaultDate={defaultTaskDate}
        defaultProjectName={departmentFilter !== 'all' ? departmentFilter : 'all'}
        onSaveTask={handleSaveTask}
      />

      {/* Department Modal */}
      <ProjectModal
        isOpen={isProjectModalOpen}
        onClose={() => setIsProjectModalOpen(false)}
        onSaveProject={async (name) => {
          await createDepartment(name);
          showToast({
            title: 'Department added',
            description: `${name} is ready for task assignments.`,
          });
        }}
      />

      {/* Note Modal */}
      <NoteModal
        isOpen={isNoteModalOpen}
        onClose={() => setIsNoteModalOpen(false)}
        noteToEdit={noteToEdit}
        projects={projects}
        defaultProjectName={departmentFilter !== 'all' ? departmentFilter : 'all'}
        onSaveNote={handleSaveNote}
      />

      {/* Auth Modal */}
      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />

      {/* First-time Profile Setup Modal */}
      <ProfileSetupModal />

      <KeyboardShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <ToastProvider>
          <DashboardContent />
        </ToastProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
