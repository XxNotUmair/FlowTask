import React from 'react';
import {
  Building2,
  CheckSquare,
  Plus,
  Calendar,
  Layers,
  AlertCircle,
  UserCheck,
  Settings,
  X,
} from 'lucide-react';
import { ProjectEntity } from '../types/flowTask';

export type SidebarScope = 'all' | 'mine' | 'today' | 'overdue' | string;

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  projects: ProjectEntity[];
  selectedProjectName: SidebarScope;
  onSelectProject: (name: SidebarScope) => void;
  onOpenNewProjectModal: () => void;
  onOpenSettings: () => void;
  isSettingsActive: boolean;
  canManageDepartments: boolean;
  taskCountsByProject: Record<string, number>;
  totalTaskCount: number;
  myTaskCount: number;
  todayTaskCount: number;
  overdueTaskCount: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  onClose,
  projects,
  selectedProjectName,
  onSelectProject,
  onOpenNewProjectModal,
  onOpenSettings,
  isSettingsActive,
  canManageDepartments,
  taskCountsByProject,
  totalTaskCount,
  myTaskCount,
  todayTaskCount,
  overdueTaskCount,
}) => {
  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-40 lg:hidden transition-opacity"
          onClick={onClose}
        />
      )}

      {/* Sidebar Drawer Container */}
      <aside
        id="workspace-sidebar"
        className={`fixed lg:sticky top-0 lg:top-[61px] left-0 h-full lg:h-[calc(100vh-61px)] w-68 bg-white border-r border-slate-200/80 z-50 lg:z-10 flex flex-col pb-[env(safe-area-inset-bottom)] transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Mobile Header in Drawer */}
        <div className="flex items-center justify-between p-4 border-b border-slate-100 lg:hidden">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white">
              <CheckSquare className="w-4 h-4" />
            </div>
            <span className="font-bold text-slate-900">Workspace</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Categories */}
        <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-6">
          {/* Quick Scopes */}
          <div className="space-y-1">
            <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              Quick Filters
            </p>

            <button
              type="button"
              onClick={() => {
                onSelectProject('all');
                onClose();
              }}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                !isSettingsActive && selectedProjectName === 'all'
                  ? 'bg-indigo-50/80 text-indigo-700 font-semibold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Layers className="w-4 h-4 text-indigo-500" />
                <span>All Tasks</span>
              </div>
              <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-semibold tabular-nums">
                {totalTaskCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onSelectProject('mine');
                onClose();
              }}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                !isSettingsActive && selectedProjectName === 'mine'
                  ? 'bg-indigo-50/80 text-indigo-700 font-semibold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <UserCheck className="w-4 h-4 text-violet-500" />
                <span>Assigned to Me</span>
              </div>
              <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-semibold tabular-nums">
                {myTaskCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onSelectProject('today');
                onClose();
              }}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                !isSettingsActive && selectedProjectName === 'today'
                  ? 'bg-indigo-50/80 text-indigo-700 font-semibold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Calendar className="w-4 h-4 text-amber-500" />
                <span>Due Today</span>
              </div>
              <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-semibold tabular-nums">
                {todayTaskCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onSelectProject('overdue');
                onClose();
              }}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                !isSettingsActive && selectedProjectName === 'overdue'
                  ? 'bg-rose-50 text-rose-700 font-semibold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-500" />
                <span>Overdue</span>
              </div>
              <span
                className={`text-xs px-2 py-0.5 rounded-full font-semibold tabular-nums ${
                  overdueTaskCount > 0
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {overdueTaskCount}
              </span>
            </button>
          </div>

          {/* Departments Drawer Section */}
          <div>
            <div className="flex items-center justify-between px-3 mb-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Departments
              </p>
              {canManageDepartments && (
                <button
                  type="button"
                  onClick={onOpenNewProjectModal}
                  className="flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-800 font-semibold px-2 py-0.5 rounded-lg hover:bg-indigo-50 transition-colors"
                  title="Add Department"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>New</span>
                </button>
              )}
            </div>

            <div className="space-y-1">
              {projects.length === 0 ? (
                <div className="p-3 text-center rounded-xl bg-slate-50 border border-dashed border-slate-200">
                  <p className="text-xs text-slate-500">No departments yet.</p>
                </div>
              ) : (
                projects.map((dept) => {
                  const count = taskCountsByProject[dept.name] || 0;
                  const isSelected =
                    !isSettingsActive && selectedProjectName === dept.name;

                  return (
                    <button
                      key={dept.id}
                      type="button"
                      onClick={() => {
                        onSelectProject(dept.name);
                        onClose();
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium transition-all ${
                        isSelected
                          ? 'bg-slate-100 text-slate-900 font-semibold'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 truncate pr-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                          style={{ backgroundColor: dept.colorHex || '#0284C7' }}
                        />
                        <Building2 className="w-4 h-4 text-slate-400 flex-shrink-0" />
                        <span className="truncate">{dept.name}</span>
                      </div>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-semibold flex-shrink-0 tabular-nums">
                        {count}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Footer Settings link */}
        <div className="p-3.5 border-t border-slate-100">
          <button
            type="button"
            onClick={() => {
              onOpenSettings();
              onClose();
            }}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
              isSettingsActive
                ? 'bg-indigo-50 text-indigo-700 font-semibold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>Workspace Settings</span>
          </button>
        </div>
      </aside>
    </>
  );
};
