import React, { useState, useEffect, useCallback } from 'react';
import {
  Building2,
  Users,
  User,
  CheckCircle2,
  AlertCircle,
  Copy,
  RefreshCw,
  Plus,
  Trash2,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  KeyRound,
  Shield,
} from 'lucide-react';
import {
  useAuth,
  generateInviteCode,
  ValidatedInviteResult,
} from '../firebase/authContext';
import {
  DEFAULT_DEPARTMENTS,
  DEPARTMENT_COLORS,
  getDepartmentColor,
} from '../types/flowTask';
import { useToast } from './ToastContext';

interface SelectableDept {
  name: string;
  colorHex: string;
  selected: boolean;
}

interface RoleInviteDraft {
  code: string;
  role: 'manager' | 'employee';
  department: string;
}

export const ProfileSetupModal: React.FC = () => {
  const {
    user,
    needsCompanyOnboarding,
    createCompanyWorkspace,
    validateInviteCode,
    joinCompanyWorkspace,
    logout,
  } = useAuth();
  const { showToast } = useToast();

  // Mode: 'create' (Option A: CEO) | 'join' (Option B: Manager / Employee)
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [step, setStep] = useState<1 | 2>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Option A — Create Company state
  const [companyName, setCompanyName] = useState('');
  const [tagline, setTagline] = useState('');
  const [inviteCode, setInviteCode] = useState(() => generateInviteCode('FLOW'));
  const [ownerName, setOwnerName] = useState('');
  const [departments, setDepartments] = useState<SelectableDept[]>(() =>
    DEFAULT_DEPARTMENTS.map((name) => ({
      name,
      colorHex: DEPARTMENT_COLORS[name] || getDepartmentColor(name),
      selected: ['Executive', 'Engineering', 'Design', 'Product'].includes(name),
    }))
  );
  const [customDeptName, setCustomDeptName] = useState('');
  const [customDeptColor, setCustomDeptColor] = useState('#0EA5E9');
  const [roleInvites, setRoleInvites] = useState<RoleInviteDraft[]>([]);
  const [newInviteRole, setNewInviteRole] = useState<'manager' | 'employee'>('manager');
  const [newInviteDept, setNewInviteDept] = useState('Engineering');

  // Option B — Join Company state
  const [joinCode, setJoinCode] = useState('');
  const [isValidatingCode, setIsValidatingCode] = useState(false);
  const [validatedInvite, setValidatedInvite] = useState<ValidatedInviteResult | null>(null);
  const [joinName, setJoinName] = useState('');
  const [joinDept, setJoinDept] = useState('Engineering');

  const handleValidateJoinCode = useCallback(
    async (codeToCheck: string) => {
      const clean = codeToCheck.trim().toUpperCase();
      if (!clean) return;
      setIsValidatingCode(true);
      setError(null);
      try {
        const res = await validateInviteCode(clean);
        setValidatedInvite(res);
        setJoinDept(res.invite.department || res.departments[0] || 'Engineering');
      } catch (err) {
        setValidatedInvite(null);
        setError(err instanceof Error ? err.message : 'Invalid invite code.');
      } finally {
        setIsValidatingCode(false);
      }
    },
    [validateInviteCode]
  );

  // Initialize user display names and check ?invite=CODE query param
  useEffect(() => {
    if (user) {
      const defaultName = user.displayName || user.email?.split('@')[0] || '';
      setOwnerName(defaultName);
      setJoinName(defaultName);
    }
  }, [user]);

  useEffect(() => {
    if (!needsCompanyOnboarding) return;
    try {
      const params = new URLSearchParams(window.location.search);
      const urlInvite = params.get('invite');
      if (urlInvite && urlInvite.trim()) {
        const clean = urlInvite.trim().toUpperCase();
        setMode('join');
        setJoinCode(clean);
        handleValidateJoinCode(clean);
      }
    } catch {
      // ignore URL parsing errors
    }
  }, [needsCompanyOnboarding, handleValidateJoinCode]);

  if (!user || !needsCompanyOnboarding || !user.emailVerified) return null;

  const selectedDepts = departments.filter((d) => d.selected);
  const inviteUrl = `${window.location.origin}/?invite=${encodeURIComponent(inviteCode)}`;

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast({ title: `${label} copied`, description: text });
    } catch {
      showToast({ title: 'Copy failed', type: 'error' });
    }
  };

  const handleToggleDept = (name: string) => {
    setDepartments((prev) =>
      prev.map((d) => (d.name === name ? { ...d, selected: !d.selected } : d))
    );
  };

  const handleAddCustomDept = () => {
    const clean = customDeptName.trim();
    if (!clean) return;
    if (departments.some((d) => d.name.toLowerCase() === clean.toLowerCase())) {
      setError(`Department "${clean}" already exists.`);
      return;
    }
    setError(null);
    setDepartments((prev) => [
      ...prev,
      { name: clean, colorHex: customDeptColor, selected: true },
    ]);
    setCustomDeptName('');
  };

  const handleGenerateRoleInvite = () => {
    const prefix = newInviteRole === 'manager' ? 'MGR' : 'EMP';
    const code = generateInviteCode(prefix);
    setRoleInvites((prev) => [
      ...prev,
      { code, role: newInviteRole, department: newInviteDept },
    ]);
  };

  const handleCreateCompanySubmit = async () => {
    if (!companyName.trim()) {
      setError('Please enter your company name.');
      setStep(1);
      return;
    }
    if (selectedDepts.length === 0) {
      setError('Please select at least one department.');
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      await createCompanyWorkspace({
        companyName: companyName.trim(),
        tagline: tagline.trim(),
        inviteCode,
        ownerName: ownerName.trim() || user.displayName || 'Workspace Owner',
        departments: selectedDepts.map((d) => ({ name: d.name, colorHex: d.colorHex })),
        roleInvites,
      });
      showToast({
        title: 'Company Workspace Created',
        description: `Welcome to ${companyName.trim()}!`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create workspace.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleJoinCompanySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validatedInvite) {
      await handleValidateJoinCode(joinCode);
      return;
    }
    if (!joinName.trim()) {
      setError('Please confirm your display name.');
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      await joinCompanyWorkspace({
        inviteCode: validatedInvite.invite.code,
        name: joinName.trim(),
        department: validatedInvite.invite.department || joinDept,
      });
      showToast({
        title: `Joined ${validatedInvite.invite.companyName}`,
        description: `Signed in as ${validatedInvite.invite.role.toUpperCase()}.`,
      });
      // Clean ?invite param from URL
      if (window.location.search.includes('invite=')) {
        window.history.replaceState({}, '', window.location.pathname);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to join workspace.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <div className="bg-white w-full max-w-xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-auto">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 id="onboarding-title" className="text-base font-bold text-slate-900">
                Workspace Setup
              </h2>
              <p className="text-xs text-slate-500 truncate max-w-[260px] sm:max-w-sm">
                Signed in as {user.email}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            className="text-xs font-semibold text-slate-500 hover:text-slate-800 px-2.5 py-1.5 rounded-lg hover:bg-slate-200/60 transition-colors"
          >
            Sign Out
          </button>
        </div>

        {/* Mode Switcher: Option A vs Option B */}
        <div className="px-6 pt-5">
          <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-2xl">
            <button
              type="button"
              onClick={() => {
                setMode('create');
                setStep(1);
                setError(null);
              }}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold transition-all ${
                mode === 'create'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Create Company (CEO)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('join');
                setError(null);
              }}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold transition-all ${
                mode === 'join'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Join with Invite Code</span>
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* OPTION A: CREATE NEW COMPANY (2-STEP WIZARD) */}
          {mode === 'create' && (
            <>
              {/* Step Progress Bar */}
              <div className="flex items-center gap-2 text-xs font-semibold">
                <span
                  className={`px-2.5 py-1 rounded-full ${
                    step === 1
                      ? 'bg-indigo-600 text-white'
                      : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  1. Company Details
                </span>
                <div className="flex-1 h-0.5 bg-slate-200" />
                <span
                  className={`px-2.5 py-1 rounded-full ${
                    step === 2
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  2. Departments & Invites
                </span>
              </div>

              {step === 1 ? (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Company Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Acme Innovations Inc."
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-indigo-600 text-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Industry / Tagline (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Enterprise Cloud & SaaS"
                      value={tagline}
                      onChange={(e) => setTagline(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-indigo-600 text-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Your Name (CEO) *
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={ownerName}
                        onChange={(e) => setOwnerName(e.target.value)}
                        placeholder="Your full name"
                        className="w-full pl-9 pr-3.5 py-2.5 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-indigo-600 text-slate-800"
                      />
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-100 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-indigo-900 uppercase tracking-wider">
                        Workspace Invite Code
                      </span>
                      <button
                        type="button"
                        onClick={() => setInviteCode(generateInviteCode('FLOW'))}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Regenerate</span>
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 px-3 py-2 bg-white border border-indigo-200 rounded-xl text-sm font-mono font-bold text-indigo-700">
                        {inviteCode}
                      </code>
                      <button
                        type="button"
                        onClick={() => copyText(inviteUrl, 'Invite link')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold transition-colors"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Link</span>
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (!companyName.trim()) {
                        setError('Please enter your company name.');
                        return;
                      }
                      setError(null);
                      setStep(2);
                    }}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold shadow-xs transition-colors"
                  >
                    <span>Next: Departments & Invites</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Selectable Default Departments */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                      Select Departments ({selectedDepts.length} active)
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {departments.map((dept) => (
                        <button
                          key={dept.name}
                          type="button"
                          onClick={() => handleToggleDept(dept.name)}
                          className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-xs font-semibold transition-all text-left ${
                            dept.selected
                              ? 'bg-indigo-50 border-indigo-300 text-indigo-900 shadow-2xs'
                              : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                            style={{ backgroundColor: dept.colorHex }}
                          />
                          <span className="truncate">{dept.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Add Custom Department */}
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={customDeptColor}
                      onChange={(e) => setCustomDeptColor(e.target.value)}
                      className="w-9 h-9 rounded-lg border border-slate-200 cursor-pointer p-0.5 bg-white"
                      aria-label="Custom department color"
                    />
                    <input
                      type="text"
                      placeholder="Add custom department..."
                      value={customDeptName}
                      onChange={(e) => setCustomDeptName(e.target.value)}
                      className="flex-1 px-3 py-2 text-base sm:text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-indigo-600"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomDept}
                      className="inline-flex items-center gap-1 px-3 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-semibold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add</span>
                    </button>
                  </div>

                  {/* Role-specific Invites Generator */}
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                    <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Role-Specific Invite Links (Optional)
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={newInviteRole}
                        onChange={(e) =>
                          setNewInviteRole(e.target.value as 'manager' | 'employee')
                        }
                        className="px-2.5 py-1.5 text-base sm:text-xs bg-white border border-slate-200 rounded-xl font-medium"
                        aria-label="Invite role"
                      >
                        <option value="manager">Manager</option>
                        <option value="employee">Employee</option>
                      </select>
                      <select
                        value={newInviteDept}
                        onChange={(e) => setNewInviteDept(e.target.value)}
                        className="flex-1 px-2.5 py-1.5 text-base sm:text-xs bg-white border border-slate-200 rounded-xl font-medium"
                        aria-label="Invite department"
                      >
                        {selectedDepts.map((d) => (
                          <option key={d.name} value={d.name}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={handleGenerateRoleInvite}
                        className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold"
                      >
                        Generate Link
                      </button>
                    </div>

                    {roleInvites.length > 0 && (
                      <div className="space-y-1.5 pt-1 max-h-28 overflow-y-auto">
                        {roleInvites.map((inv) => (
                          <div
                            key={inv.code}
                            className="flex items-center justify-between gap-2 bg-white px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs"
                          >
                            <span className="truncate font-medium text-slate-700">
                              <strong className="uppercase text-indigo-700">
                                {inv.role}
                              </strong>{' '}
                              · {inv.department} ({inv.code})
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  copyText(
                                    `${window.location.origin}/?invite=${inv.code}`,
                                    `${inv.role} invite`
                                  )
                                }
                                className="p-1 text-indigo-600 hover:bg-indigo-50 rounded"
                                aria-label={`Copy invite ${inv.code}`}
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setRoleInvites((prev) =>
                                    prev.filter((r) => r.code !== inv.code)
                                  )
                                }
                                className="p-1 text-slate-400 hover:text-rose-600 rounded"
                                aria-label={`Remove invite ${inv.code}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-semibold"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>Back</span>
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleCreateCompanySubmit}
                      className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold shadow-xs transition-colors disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{isSubmitting ? 'Creating Workspace...' : 'Launch Workspace'}</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {/* OPTION B: JOIN EXISTING COMPANY */}
          {mode === 'join' && (
            <form onSubmit={handleJoinCompanySubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Workspace Invite Code
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      placeholder="e.g. FLOW-8492"
                      value={joinCode}
                      onChange={(e) => {
                        setJoinCode(e.target.value.toUpperCase());
                        setValidatedInvite(null);
                      }}
                      className="w-full pl-9 pr-3.5 py-2.5 text-base sm:text-sm font-mono uppercase bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-indigo-600 text-slate-800"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={isValidatingCode || !joinCode.trim()}
                    onClick={() => handleValidateJoinCode(joinCode)}
                    className="px-4 py-2.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-semibold disabled:opacity-50"
                  >
                    {isValidatingCode ? 'Checking...' : 'Verify'}
                  </button>
                </div>
              </div>

              {validatedInvite && (
                <div className="space-y-4 pt-1">
                  <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                        Matched Workspace
                      </p>
                      <p className="text-sm font-bold text-emerald-950">
                        {validatedInvite.invite.companyName}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white text-emerald-700 border border-emerald-200 text-xs font-bold uppercase">
                      <Shield className="w-3 h-3" />
                      {validatedInvite.invite.role}
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Your Display Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={joinName}
                      onChange={(e) => setJoinName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-indigo-600 text-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Department
                    </label>
                    {validatedInvite.invite.department ? (
                      <div className="px-3.5 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-sm font-semibold text-slate-700">
                        {validatedInvite.invite.department} (Assigned by invite)
                      </div>
                    ) : (
                      <select
                        value={joinDept}
                        onChange={(e) => setJoinDept(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-indigo-600 text-slate-800"
                      >
                        {validatedInvite.departments.map((dept) => (
                          <option key={dept} value={dept}>
                            {dept}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold shadow-xs transition-colors disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {isSubmitting
                        ? 'Joining Workspace...'
                        : `Join ${validatedInvite.invite.companyName}`}
                    </span>
                  </button>
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
