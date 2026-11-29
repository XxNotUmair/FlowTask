import React, { useEffect, useState } from 'react';
import {
  Menu,
  Search,
  Plus,
  Calendar,
  CheckSquare,
  FileText,
  LogIn,
  LogOut,
  Settings,
  X,
  Sparkles,
  User,
  Moon,
  Sun,
  Activity,
  CircleHelp,
} from 'lucide-react';
import { useAuth } from '../firebase/authContext';
import { PresenceUser, ViewTab, UserRole, getAvatarColorForUser } from '../types/flowTask';
import { PresenceAvatars } from './PresenceAvatars';

interface HeaderProps {
  currentView: ViewTab;
  onViewChange: (view: ViewTab) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onOpenTaskModal: () => void;
  onOpenProjectModal: () => void;
  onOpenNoteModal: () => void;
  onOpenAuthModal: () => void;
  onToggleSidebar: () => void;
  isSidebarOpen: boolean;
  isSyncing: boolean;
  presence: PresenceUser[];
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenShortcuts: () => void;
}

const ROLE_LABELS: Record<UserRole, string> = {
  ceo: 'CEO',
  manager: 'Manager',
  employee: 'Employee',
};

export const Header: React.FC<HeaderProps> = ({
  currentView,
  onViewChange,
  searchQuery,
  onSearchChange,
  onOpenTaskModal,
  onOpenProjectModal,
  onOpenNoteModal,
  onOpenAuthModal,
  onToggleSidebar,
  isSidebarOpen,
  presence,
  theme,
  onToggleTheme,
  onOpenShortcuts,
}) => {
  const { user, currentUserProfile, activeCompany, logout } = useAuth();
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);

  useEffect(() => {
    const closeMenus = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowAddMenu(false);
        setShowUserMenu(false);
      }
    };
    window.addEventListener('keydown', closeMenus);
    return () => window.removeEventListener('keydown', closeMenus);
  }, []);

  const isCeo = !user || currentUserProfile?.role === 'ceo';
  const displayName =
    currentUserProfile?.name || user?.displayName || 'FlowTask User';
  const companyLabel =
    activeCompany?.name || currentUserProfile?.companyName || 'FlowTask';
  const roleBadge = currentUserProfile?.role
    ? ROLE_LABELS[currentUserProfile.role]
    : null;
  const userDept = currentUserProfile?.department;
  const avatarBg =
    currentUserProfile?.avatarColorHex ||
    getAvatarColorForUser(currentUserProfile?.uid || displayName);

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 lg:px-6 py-3 transition-colors">
      <div className="flex items-center justify-between gap-3 max-w-7xl mx-auto">
        {/* Left: Mobile sidebar toggle & Logo */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="p-2 -ml-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 lg:hidden transition-colors"
            aria-label="Toggle navigation drawer"
            aria-expanded={isSidebarOpen}
            aria-controls="workspace-sidebar"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div
            className="flex items-center gap-2.5 cursor-pointer"
            onClick={() => onViewChange('tasks')}
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center text-white shadow-sm shadow-indigo-200">
              <CheckSquare className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-bold text-base sm:text-lg text-slate-900 tracking-tight truncate max-w-[140px] sm:max-w-[200px]">
                {companyLabel}
              </span>
              {roleBadge && (
                <span className="text-[10px] font-bold tracking-wider uppercase px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-100 flex-shrink-0">
                  {roleBadge}
                </span>
              )}
              {userDept && (
                <span className="hidden xl:inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 truncate max-w-[110px]">
                  {userDept}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Center: Navigation View Switcher (Desktop) */}
        <nav
          className="hidden md:flex items-center bg-slate-100/90 p-1 rounded-xl border border-slate-200/60"
          aria-label="Main Views"
        >
          <button
            type="button"
            onClick={() => onViewChange('tasks')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all ${
              currentView === 'tasks'
                ? 'bg-white text-indigo-600 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
            }`}
          >
            <CheckSquare className="w-4 h-4" />
            <span>Workspace</span>
          </button>

          <button
            type="button"
            onClick={() => onViewChange('schedule')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all ${
              currentView === 'schedule'
                ? 'bg-white text-indigo-600 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Schedule</span>
          </button>

          <button
            type="button"
            onClick={() => onViewChange('notes')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all ${
              currentView === 'notes'
                ? 'bg-white text-indigo-600 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Notes</span>
          </button>

          <button
            type="button"
            onClick={() => onViewChange('analytics')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all ${
              currentView === 'analytics'
                ? 'bg-white text-indigo-600 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
            }`}
          >
            <Activity className="w-4 h-4" />
            <span>Analytics</span>
          </button>

          <button
            type="button"
            onClick={() => onViewChange('settings')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all ${
              currentView === 'settings'
                ? 'bg-white text-indigo-600 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>Settings</span>
          </button>
        </nav>

        {/* Right side: Global Search, New button & Auth */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="hidden lg:block">
            <PresenceAvatars users={presence} currentUid={currentUserProfile?.uid} />
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onOpenShortcuts}
            className="hidden sm:inline-flex rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
            aria-label="Show keyboard shortcuts"
            title="Keyboard shortcuts (?)"
          >
            <CircleHelp className="h-4 w-4" />
          </button>
          {/* Global Search */}
          <div className="relative hidden sm:block w-52 lg:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search title, keyword, or employee..."
              data-global-search="true"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full pl-9 pr-7 py-1.5 text-base sm:text-xs lg:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-slate-800 placeholder-slate-400 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Quick Add Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowAddMenu(!showAddMenu)}
              className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-xs sm:text-sm font-semibold px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl shadow-xs transition-colors"
              aria-expanded={showAddMenu}
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span className="hidden sm:inline">New</span>
            </button>

            {showAddMenu && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowAddMenu(false)}
                />
                <div className="absolute right-0 mt-2 w-48 bg-white rounded-2xl shadow-xl border border-slate-100 p-1.5 z-50">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddMenu(false);
                      onOpenTaskModal();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs sm:text-sm text-slate-700 hover:text-indigo-600 hover:bg-indigo-50/70 rounded-xl transition-colors font-medium text-left"
                  >
                    <CheckSquare className="w-4 h-4 text-indigo-500" />
                    <span>New Task</span>
                  </button>
                  {isCeo && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowAddMenu(false);
                        onOpenProjectModal();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs sm:text-sm text-slate-700 hover:text-indigo-600 hover:bg-indigo-50/70 rounded-xl transition-colors font-medium text-left"
                    >
                      <Sparkles className="w-4 h-4 text-violet-500" />
                      <span>Add Department</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddMenu(false);
                      onOpenNoteModal();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs sm:text-sm text-slate-700 hover:text-indigo-600 hover:bg-indigo-50/70 rounded-xl transition-colors font-medium text-left"
                  >
                    <FileText className="w-4 h-4 text-amber-500" />
                    <span>New Note</span>
                  </button>
                </div>
              </>
            )}
          </div>

          {/* User Account / Auth Button */}
          {user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="flex items-center gap-2 p-1 rounded-full hover:ring-2 hover:ring-indigo-300 transition-all"
                aria-label="User account menu"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={displayName}
                    className="w-8 h-8 rounded-full border border-slate-200 object-cover"
                  />
                ) : (
                  <div
                    className="w-8 h-8 rounded-full text-white flex items-center justify-center font-bold text-xs uppercase shadow-xs"
                    style={{ backgroundColor: avatarBg }}
                  >
                    {displayName.slice(0, 2)}
                  </div>
                )}
              </button>

              {showUserMenu && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setShowUserMenu(false)}
                  />
                  <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border border-slate-100 p-3 z-50">
                    <div className="px-2 py-1.5 border-b border-slate-100 mb-2">
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        {displayName}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {user.email}
                      </p>
                      {currentUserProfile && (
                        <div className="mt-1.5 flex items-center gap-1.5 text-[10px] font-semibold text-indigo-700">
                          <span className="px-1.5 py-0.5 rounded bg-indigo-50 border border-indigo-100 uppercase">
                            {ROLE_LABELS[currentUserProfile.role]}
                          </span>
                          <span className="text-slate-500 truncate">
                            {currentUserProfile.department}
                          </span>
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowUserMenu(false);
                        onViewChange('settings');
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-50 rounded-xl transition-colors font-medium text-left mb-1"
                    >
                      <User className="w-4 h-4 text-slate-500" />
                      <span>Profile & Settings</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowUserMenu(false);
                        logout();
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs text-rose-600 hover:bg-rose-50 rounded-xl transition-colors font-medium text-left"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-semibold rounded-xl bg-slate-900 hover:bg-slate-800 text-white shadow-xs transition-colors"
            >
              <LogIn className="w-4 h-4" />
              <span className="hidden sm:inline">Sign In / Sync</span>
              <span className="sm:hidden">Sign In</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile Search & Navigation Bar */}
      <div className="flex sm:hidden mt-2.5">
        <div className="relative w-full">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search tasks, keywords, or employee..."
            data-global-search="true"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-8 pr-7 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500 text-slate-800"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex md:hidden items-center justify-around mt-2 pt-2 border-t border-slate-100">
        <button
          type="button"
          onClick={() => onViewChange('tasks')}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium ${
            currentView === 'tasks'
              ? 'bg-indigo-50 text-indigo-700 font-bold'
              : 'text-slate-600'
          }`}
        >
          <CheckSquare className="w-3.5 h-3.5" />
          <span>Workspace</span>
        </button>
        <button
          type="button"
          onClick={() => onViewChange('schedule')}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium ${
            currentView === 'schedule'
              ? 'bg-indigo-50 text-indigo-700 font-bold'
              : 'text-slate-600'
          }`}
        >
          <Calendar className="w-3.5 h-3.5" />
          <span>Schedule</span>
        </button>
        <button
          type="button"
          onClick={() => onViewChange('notes')}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium ${
            currentView === 'notes'
              ? 'bg-indigo-50 text-indigo-700 font-bold'
              : 'text-slate-600'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Notes</span>
        </button>
        <button
          type="button"
          onClick={() => onViewChange('analytics')}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium ${
            currentView === 'analytics'
              ? 'bg-indigo-50 text-indigo-700 font-bold'
              : 'text-slate-600'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          <span>Analytics</span>
        </button>

        <button
          type="button"
          onClick={() => onViewChange('settings')}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium ${
            currentView === 'settings'
              ? 'bg-indigo-50 text-indigo-700 font-bold'
              : 'text-slate-600'
          }`}
        >
          <Settings className="w-3.5 h-3.5" />
          <span>Settings</span>
        </button>
      </div>
    </header>
  );
};
