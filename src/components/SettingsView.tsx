import React, { useState, useEffect } from 'react';
import {
  Settings,
  User,
  Bell,
  Building2,
  KeyRound,
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  Shield,
  UserCheck,
  UserX,
  Copy,
} from 'lucide-react';
import {
  WorkflowUser,
  UserRole,
  ProjectEntity,
  UserSettings,
  DEFAULT_USER_SETTINGS,
  AVATAR_PALETTE,
  getDepartmentColor,
  getAvatarColorForUser,
} from '../types/flowTask';
import { useAuth } from '../firebase/authContext';
import { useToast } from './ToastContext';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

type SettingsTab = 'profile' | 'preferences' | 'company';

interface SettingsViewProps {
  teamUsers: WorkflowUser[];
  projects: ProjectEntity[];
  managedDepartments: ProjectEntity[];
  currentUserProfile: WorkflowUser | null;
  localDemoSettings: UserSettings;
  onLocalDemoSettingsChange: (next: UserSettings) => void;
  onUpdateUserMember: (
    targetUid: string,
    updates: {
      role?: UserRole;
      department?: string;
      name?: string;
      jobTitle?: string;
      isActive?: boolean;
    }
  ) => Promise<void>;
  onCreateDepartment: (name: string, colorHex?: string) => Promise<void>;
  onRenameDepartment: (
    deptId: string,
    oldName: string,
    newName: string,
    colorHex?: string
  ) => Promise<void>;
  onRemoveDepartment: (deptId: string) => Promise<void>;
}

function getInitials(name?: string): string {
  if (!name) return 'FT';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  teamUsers,
  projects,
  managedDepartments,
  currentUserProfile,
  localDemoSettings,
  onLocalDemoSettingsChange,
  onUpdateUserMember,
  onCreateDepartment,
  onRenameDepartment,
  onRemoveDepartment,
}) => {
  const {
    user,
    activeCompany,
    createCompanyInvite,
    updateMyProfile,
    updateMySettings,
    sendPasswordReset,
  } = useAuth();
  const { showToast } = useToast();

  const isCeo = !user || currentUserProfile?.role === 'ceo';
  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');
  const [inviteRole, setInviteRole] = useState<'manager' | 'employee'>('employee');
  const [inviteDept, setInviteDept] = useState<string>('');
  const [generatedInviteLink, setGeneratedInviteLink] = useState<string | null>(null);
  const [isGeneratingInvite, setIsGeneratingInvite] = useState(false);

  // Profile form state
  const [displayName, setDisplayName] = useState(
    currentUserProfile?.name || user?.displayName || 'Alex Rivera'
  );
  const [jobTitle, setJobTitle] = useState(currentUserProfile?.jobTitle || '');
  const [avatarColor, setAvatarColor] = useState(
    currentUserProfile?.avatarColorHex || AVATAR_PALETTE[0]
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);

  // Preferences form state
  const [prefs, setPrefs] = useState<UserSettings>(
    currentUserProfile?.settings || localDemoSettings || DEFAULT_USER_SETTINGS
  );
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Department management state
  const [newDeptName, setNewDeptName] = useState('');
  const [editingDeptId, setEditingDeptId] = useState<string | null>(null);
  const [editingDeptName, setEditingDeptName] = useState('');
  const [deptToDelete, setDeptToDelete] = useState<ProjectEntity | null>(null);
  const [savingDept, setSavingDept] = useState(false);
  const [savingMemberUid, setSavingMemberUid] = useState<string | null>(null);

  useEffect(() => {
    if (currentUserProfile) {
      setDisplayName(currentUserProfile.name || '');
      setJobTitle(currentUserProfile.jobTitle || '');
      setAvatarColor(
        currentUserProfile.avatarColorHex ||
          getAvatarColorForUser(currentUserProfile.uid)
      );
      if (currentUserProfile.settings) {
        setPrefs(currentUserProfile.settings);
      }
    }
  }, [currentUserProfile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    setSavingProfile(true);
    try {
      if (user) {
        await updateMyProfile({
          name: displayName.trim(),
          jobTitle: jobTitle.trim(),
          avatarColorHex: avatarColor,
        });
      }
      showToast({
        title: 'Profile settings saved',
        description: 'Changes are synced across your workspace.',
      });
    } catch (err) {
      showToast({
        title: 'Failed to save profile',
        description: err instanceof Error ? err.message : undefined,
        type: 'error',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!user?.email) {
      showToast({
        title: 'Sign in required',
        description: 'Sign in with an email account to send a password reset link.',
        type: 'info',
      });
      return;
    }
    setSendingReset(true);
    try {
      await sendPasswordReset();
      showToast({
        title: 'Password reset email sent',
        description: `Check ${user.email} for reset instructions.`,
      });
    } catch (err) {
      showToast({
        title: 'Could not send reset email',
        description: err instanceof Error ? err.message : undefined,
        type: 'error',
      });
    } finally {
      setSendingReset(false);
    }
  };

  const handleSavePreferences = async (next: UserSettings) => {
    setPrefs(next);
    setSavingPrefs(true);
    try {
      if (user) {
        await updateMySettings(next);
      } else {
        onLocalDemoSettingsChange(next);
      }
      showToast({ title: 'Workspace preferences updated' });
    } catch (err) {
      showToast({
        title: 'Could not save preferences',
        description: err instanceof Error ? err.message : undefined,
        type: 'error',
      });
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleAddDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newDeptName.trim();
    if (!clean) return;
    setSavingDept(true);
    try {
      await onCreateDepartment(clean);
      setNewDeptName('');
      showToast({
        title: 'Department created',
        description: `${clean} is now available across the workspace.`,
      });
    } catch (err) {
      showToast({
        title: 'Failed to create department',
        description: err instanceof Error ? err.message : undefined,
        type: 'error',
      });
    } finally {
      setSavingDept(false);
    }
  };

  const handleSaveRenameDept = async (dept: ProjectEntity) => {
    const clean = editingDeptName.trim();
    if (!clean || clean === dept.name) {
      setEditingDeptId(null);
      return;
    }
    setSavingDept(true);
    try {
      await onRenameDepartment(dept.id, dept.name, clean, dept.colorHex);
      setEditingDeptId(null);
      showToast({
        title: 'Department renamed',
        description: `${dept.name} renamed to ${clean}.`,
      });
    } catch (err) {
      showToast({
        title: 'Failed to rename department',
        description: err instanceof Error ? err.message : undefined,
        type: 'error',
      });
    } finally {
      setSavingDept(false);
    }
  };

  const handleConfirmDeleteDept = async () => {
    if (!deptToDelete) return;
    setSavingDept(true);
    try {
      await onRemoveDepartment(deptToDelete.id);
      showToast({
        title: 'Department removed',
        description: `${deptToDelete.name} removed from company settings.`,
      });
      setDeptToDelete(null);
    } catch (err) {
      showToast({
        title: 'Failed to remove department',
        description: err instanceof Error ? err.message : undefined,
        type: 'error',
      });
    } finally {
      setSavingDept(false);
    }
  };

  const handleMemberChange = async (
    targetUid: string,
    updates: { role?: UserRole; department?: string; isActive?: boolean },
    successMsg: string
  ) => {
    setSavingMemberUid(targetUid);
    try {
      await onUpdateUserMember(targetUid, updates);
      showToast({ title: successMsg });
    } catch (err) {
      showToast({
        title: 'Member update failed',
        description: err instanceof Error ? err.message : undefined,
        type: 'error',
      });
    } finally {
      setSavingMemberUid(null);
    }
  };

  const deptList = managedDepartments.length > 0 ? managedDepartments : projects;

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center">
            <Settings className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
              Workspace & Account Settings
            </h1>
            <p className="text-xs text-slate-500">
              Manage your profile, notification rules, display density, and company structure
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-800 text-xs font-semibold border border-slate-200">
            <Building2 className="w-3.5 h-3.5 text-indigo-600" />
            <span>{activeCompany?.name || currentUserProfile?.companyName || 'Demo Workspace'}</span>
          </span>
          {currentUserProfile?.role && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-bold uppercase border border-indigo-200">
              <Shield className="w-3 h-3" />
              {currentUserProfile.role}
            </span>
          )}
          {currentUserProfile?.department && (
            <span className="px-2.5 py-1.5 rounded-xl bg-slate-50 text-slate-600 text-xs font-semibold border border-slate-200">
              {currentUserProfile.department}
            </span>
          )}
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-1.5 bg-slate-200/60 p-1 rounded-2xl border border-slate-200/70 w-fit overflow-x-auto max-w-full">
        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all ${
            activeTab === 'profile'
              ? 'bg-white text-indigo-700 font-semibold shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <User className="w-4 h-4" />
          <span>Profile Settings</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('preferences')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all ${
            activeTab === 'preferences'
              ? 'bg-white text-indigo-700 font-semibold shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Bell className="w-4 h-4" />
          <span>Workspace & Notifications</span>
        </button>

        {isCeo && (
          <button
            type="button"
            onClick={() => setActiveTab('company')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all ${
              activeTab === 'company'
                ? 'bg-white text-indigo-700 font-semibold shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>Company & Departments</span>
          </button>
        )}
      </div>

      {/* TAB 1: PROFILE SETTINGS */}
      {activeTab === 'profile' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs space-y-6">
          <form onSubmit={handleSaveProfile} className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-slate-100">
              <div
                className="w-16 h-16 rounded-2xl text-white font-bold text-xl flex items-center justify-center shadow-sm flex-shrink-0"
                style={{ backgroundColor: avatarColor }}
              >
                {getInitials(displayName)}
              </div>
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Avatar Badge Color
                </p>
                <div className="flex items-center gap-2 flex-wrap">
                  {AVATAR_PALETTE.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setAvatarColor(hex)}
                      className={`w-7 h-7 rounded-full border-2 transition-transform ${
                        avatarColor === hex
                          ? 'border-slate-900 scale-110'
                          : 'border-white shadow-xs hover:scale-105'
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={`Select badge color ${hex}`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Display Name
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-indigo-500 text-slate-900 font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Job Title
                </label>
                <input
                  type="text"
                  placeholder="e.g. Senior Operations Lead"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-indigo-500 text-slate-900 font-medium"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  Account Email
                </label>
                <input
                  type="text"
                  disabled
                  value={currentUserProfile?.email || user?.email || 'demo@flowtask.app'}
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-100 border border-slate-200 rounded-xl text-slate-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  Assigned Role & Department
                </label>
                <input
                  type="text"
                  disabled
                  value={`${(currentUserProfile?.role || 'ceo').toUpperCase()} · ${
                    currentUserProfile?.department || 'Executive'
                  }`}
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-100 border border-slate-200 rounded-xl text-slate-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={handlePasswordReset}
                disabled={sendingReset}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded-xl transition-colors"
              >
                <KeyRound className="w-4 h-4 text-slate-500" />
                <span>{sendingReset ? 'Sending...' : 'Send Password Reset Email'}</span>
              </button>

              <button
                type="submit"
                disabled={savingProfile || !displayName.trim()}
                className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold rounded-xl shadow-xs disabled:opacity-50 transition-colors"
              >
                {savingProfile ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 2: WORKSPACE & NOTIFICATION PREFERENCES */}
      {activeTab === 'preferences' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs space-y-6">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Notification Alerts</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Choose which email and in-app notifications you receive for workspace activity.
            </p>

            <div className="mt-4 divide-y divide-slate-100 border border-slate-200/70 rounded-2xl overflow-hidden">
              {[
                {
                  key: 'notifyNewAssignment' as const,
                  title: 'New Task Assignments',
                  desc: 'Alert me immediately when a task is assigned to me or my department.',
                },
                {
                  key: 'notifyOverdue' as const,
                  title: 'Overdue Task Reminders',
                  desc: 'Highlight overdue deadlines and send daily pending reminders.',
                },
                {
                  key: 'notifyReviewApproval' as const,
                  title: 'Review & Approval Updates',
                  desc: 'Notify when tasks enter In Review, are approved, or require revision.',
                },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-4 px-4 py-3.5 bg-white hover:bg-slate-50/70 cursor-pointer"
                >
                  <div>
                    <p className="text-xs sm:text-sm font-semibold text-slate-900">
                      {item.title}
                    </p>
                    <p className="text-xs text-slate-500">{item.desc}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefs[item.key]}
                    disabled={savingPrefs}
                    onChange={(e) =>
                      handleSavePreferences({
                        ...prefs,
                        [item.key]: e.target.checked,
                      })
                    }
                    className="w-4 h-4 rounded accent-indigo-600 cursor-pointer"
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-4 border-t border-slate-100">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Table Row Density
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(['comfortable', 'compact'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    disabled={savingPrefs}
                    onClick={() =>
                      handleSavePreferences({ ...prefs, tableDensity: mode })
                    }
                    className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold border capitalize transition-all ${
                      prefs.tableDensity === mode
                        ? 'bg-indigo-50 border-indigo-500 text-indigo-700'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Default Landing View
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'list', label: 'List / Table' },
                    { id: 'kanban', label: 'Kanban Board' },
                  ] as const
                ).map((viewOpt) => (
                  <button
                    key={viewOpt.id}
                    type="button"
                    disabled={savingPrefs}
                    onClick={() =>
                      handleSavePreferences({ ...prefs, defaultView: viewOpt.id })
                    }
                    className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold border transition-all ${
                      prefs.defaultView === viewOpt.id
                        ? 'bg-indigo-50 border-indigo-500 text-indigo-700'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {viewOpt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: COMPANY & DEPARTMENT MANAGEMENT (CEO ONLY) */}
      {activeTab === 'company' && isCeo && (
        <div className="space-y-6">
          {/* Team & Invite Management Panel */}
          {activeCompany && (
            <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Team & Invite Management
                  </h2>
                  <p className="text-xs text-slate-500">
                    Share your company invite code or generate role-specific invite links for Managers and Employees.
                  </p>
                </div>
                {activeCompany.inviteCode && (
                  <button
                    type="button"
                    onClick={async () => {
                      const url = `${window.location.origin}/?invite=${activeCompany.inviteCode}`;
                      await navigator.clipboard.writeText(url);
                      showToast({ title: 'Primary invite link copied', description: url });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl text-xs font-semibold border border-indigo-200 transition-colors"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Code: {activeCompany.inviteCode}</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as 'manager' | 'employee')}
                  className="px-3 py-2 text-base sm:text-xs bg-slate-50 border border-slate-200 rounded-xl font-medium"
                  aria-label="New invite role"
                >
                  <option value="employee">Employee Invite</option>
                  <option value="manager">Manager Invite</option>
                </select>

                <select
                  value={inviteDept || deptList[0]?.name || 'Engineering'}
                  onChange={(e) => setInviteDept(e.target.value)}
                  className="px-3 py-2 text-base sm:text-xs bg-slate-50 border border-slate-200 rounded-xl font-medium"
                  aria-label="New invite department"
                >
                  {deptList.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  disabled={isGeneratingInvite}
                  onClick={async () => {
                    setIsGeneratingInvite(true);
                    try {
                      const dept = inviteDept || deptList[0]?.name || 'Engineering';
                      const inv = await createCompanyInvite({
                        role: inviteRole,
                        department: dept,
                      });
                      const url = `${window.location.origin}/?invite=${inv.code}`;
                      setGeneratedInviteLink(url);
                      await navigator.clipboard.writeText(url);
                      showToast({
                        title: 'Role-specific invite created & copied',
                        description: `${inv.role.toUpperCase()} · ${dept}`,
                      });
                    } catch (err) {
                      showToast({
                        title: 'Could not generate invite',
                        description: err instanceof Error ? err.message : undefined,
                        type: 'error',
                      });
                    } finally {
                      setIsGeneratingInvite(false);
                    }
                  }}
                  className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-xs disabled:opacity-50"
                >
                  {isGeneratingInvite ? 'Generating...' : 'Generate & Copy Invite Link'}
                </button>
              </div>

              {generatedInviteLink && (
                <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                  <code className="flex-1 truncate font-mono text-indigo-700">
                    {generatedInviteLink}
                  </code>
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(generatedInviteLink);
                      showToast({ title: 'Invite link copied' });
                    }}
                    className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Copy
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Departments Manager */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Company Departments
                </h2>
                <p className="text-xs text-slate-500">
                  Create, rename, or remove departments synced in real time across the team.
                </p>
              </div>
            </div>

            <form onSubmit={handleAddDepartment} className="flex gap-2">
              <input
                type="text"
                value={newDeptName}
                onChange={(e) => setNewDeptName(e.target.value)}
                placeholder="New department name (e.g. Customer Success)"
                className="flex-1 px-3.5 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-indigo-500 text-slate-800"
              />
              <button
                type="submit"
                disabled={savingDept || !newDeptName.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold rounded-xl shadow-xs disabled:opacity-40 transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Add Department</span>
              </button>
            </form>

            <div className="divide-y divide-slate-100 border border-slate-200/70 rounded-2xl overflow-hidden">
              {deptList.map((dept) => {
                const isEditing = editingDeptId === dept.id;
                return (
                  <div
                    key={dept.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 bg-white"
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <span
                        className="w-3 h-3 rounded-full flex-shrink-0"
                        style={{
                          backgroundColor: dept.colorHex || getDepartmentColor(dept.name),
                        }}
                      />
                      {isEditing ? (
                        <input
                          type="text"
                          value={editingDeptName}
                          onChange={(e) => setEditingDeptName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleSaveRenameDept(dept);
                            }
                          }}
                          autoFocus
                          className="flex-1 max-w-xs px-2.5 py-1 text-xs sm:text-sm bg-slate-50 border border-indigo-400 rounded-lg focus:outline-none"
                        />
                      ) : (
                        <span className="text-xs sm:text-sm font-semibold text-slate-800 truncate">
                          {dept.name}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {isEditing ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleSaveRenameDept(dept)}
                            disabled={savingDept}
                            className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50"
                            title="Save department name"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingDeptId(null)}
                            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
                            title="Cancel rename"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingDeptId(dept.id);
                              setEditingDeptName(dept.name);
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                            title="Rename department"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          {dept.isManaged && (
                            <button
                              type="button"
                              onClick={() => setDeptToDelete(dept)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                              title="Remove department"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Member Roles, Department Assignment & Account Approval */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-indigo-600" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Team Roles, Departments & Account Access
                </h2>
                <p className="text-xs text-slate-500">
                  Assign employee roles, move members across departments, or activate/deactivate accounts.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200/70 rounded-2xl">
              <table className="w-full text-left border-collapse min-w-[680px]">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Member</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Account Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {teamUsers.map((member) => {
                    const isSelf = currentUserProfile?.uid === member.uid;
                    const isActive = member.isActive !== false;
                    return (
                      <tr key={member.uid} className="bg-white">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <div
                              className="w-8 h-8 rounded-full text-white text-[11px] font-bold flex items-center justify-center flex-shrink-0"
                              style={{
                                backgroundColor:
                                  member.avatarColorHex ||
                                  getAvatarColorForUser(member.uid),
                              }}
                            >
                              {getInitials(member.name)}
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 truncate">
                                {member.name} {isSelf ? '(You)' : ''}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate">
                                {member.email}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          <select
                            value={member.role}
                            disabled={savingMemberUid === member.uid}
                            onChange={(e) =>
                              handleMemberChange(
                                member.uid,
                                { role: e.target.value as UserRole },
                                `Updated ${member.name}'s role`
                              )
                            }
                            className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500 text-slate-800"
                          >
                            <option value="employee">Employee</option>
                            <option value="manager">Manager</option>
                            <option value="ceo">CEO</option>
                          </select>
                        </td>

                        <td className="py-3 px-4">
                          <select
                            value={member.department}
                            disabled={savingMemberUid === member.uid}
                            onChange={(e) =>
                              handleMemberChange(
                                member.uid,
                                { department: e.target.value },
                                `Assigned ${member.name} to ${e.target.value}`
                              )
                            }
                            className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500 text-slate-800"
                          >
                            {Array.from(
                              new Set([
                                ...projects.map((p) => p.name),
                                member.department,
                              ])
                            ).map((deptName) => (
                              <option key={deptName} value={deptName}>
                                {deptName}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="py-3 px-4">
                          <button
                            type="button"
                            disabled={savingMemberUid === member.uid || isSelf}
                            onClick={() =>
                              handleMemberChange(
                                member.uid,
                                { isActive: !isActive },
                                isActive
                                  ? `Deactivated ${member.name}'s account`
                                  : `Approved ${member.name}'s account`
                              )
                            }
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors disabled:opacity-50 ${
                              isActive
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                                : 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
                            }`}
                            title={
                              isSelf
                                ? 'You cannot deactivate your own account'
                                : isActive
                                ? 'Click to deactivate account'
                                : 'Click to approve / activate account'
                            }
                          >
                            {isActive ? (
                              <>
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>Active</span>
                              </>
                            ) : (
                              <>
                                <UserX className="w-3.5 h-3.5" />
                                <span>Deactivated</span>
                              </>
                            )}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(deptToDelete)}
        title="Remove Department"
        description={`Remove "${deptToDelete?.name}" from the managed departments list? Existing tasks keep their current department label until reassigned.`}
        confirmLabel="Remove"
        isDeleting={savingDept}
        onCancel={() => setDeptToDelete(null)}
        onConfirm={handleConfirmDeleteDept}
      />
    </div>
  );
};
