import React from 'react';
import {
  Users,
  AlertCircle,
  CheckCircle2,
  Clock,
  ArrowUpRight,
} from 'lucide-react';
import {
  TaskEntity,
  WorkflowUser,
  getDepartmentColor,
  getAvatarColorForUser,
} from '../types/flowTask';
import { isTaskOverdue } from '../utils/taskCalculations';

interface TeamWorkloadViewProps {
  teamUsers: WorkflowUser[];
  tasks: TaskEntity[];
  onFilterByEmployee: (uid: string) => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase() || 'TM';
}

export const TeamWorkloadView: React.FC<TeamWorkloadViewProps> = ({
  teamUsers,
  tasks,
  onFilterByEmployee,
}) => {
  const membersWithMetrics = teamUsers.map((member) => {
    const memberTasks = tasks.filter((t) => t.assignedTo === member.uid);
    const activeCount = memberTasks.filter((t) => t.status !== 'COMPLETED').length;
    const inReviewCount = memberTasks.filter((t) => t.status === 'IN_REVIEW').length;
    const completedCount = memberTasks.filter((t) => t.status === 'COMPLETED').length;
    const overdueCount = memberTasks.filter((t) => isTaskOverdue(t)).length;
    const totalCount = memberTasks.length;
    const completionRate =
      totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

    return {
      member,
      totalCount,
      activeCount,
      inReviewCount,
      completedCount,
      overdueCount,
      completionRate,
    };
  });

  if (membersWithMetrics.length === 0) {
    return (
      <div className="bg-white rounded-2xl p-10 text-center border border-dashed border-slate-200">
        <Users className="w-8 h-8 text-slate-400 mx-auto mb-2" />
        <p className="text-sm font-semibold text-slate-800">No team members to display</p>
        <p className="text-xs text-slate-500 mt-1">
          Team members appear automatically once they join your workspace.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Side-by-side Workload Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {membersWithMetrics.map(
          ({
            member,
            totalCount,
            activeCount,
            inReviewCount,
            completedCount,
            overdueCount,
            completionRate,
          }) => (
            <div
              key={member.uid}
              className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex flex-col justify-between gap-4 hover:border-indigo-200 transition-colors"
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-full text-white font-bold text-xs flex items-center justify-center flex-shrink-0 shadow-xs"
                    style={{
                      backgroundColor:
                        member.avatarColorHex || getAvatarColorForUser(member.uid),
                    }}
                  >
                    {getInitials(member.name)}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 truncate">
                      {member.name}
                    </h3>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5">
                      <span
                        className="w-2 h-2 rounded-full flex-shrink-0"
                        style={{ backgroundColor: getDepartmentColor(member.department) }}
                      />
                      <span className="truncate">
                        {member.jobTitle || member.role.toUpperCase()} · {member.department}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onFilterByEmployee(member.uid)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 transition-colors flex-shrink-0"
                >
                  <span>Tasks</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              </div>

              {/* Metrics Row */}
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                <div className="bg-slate-50 rounded-xl p-2.5">
                  <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <Clock className="w-3 h-3 text-indigo-500" />
                    <span>Active</span>
                  </div>
                  <p className="text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                    {activeCount}
                  </p>
                  {inReviewCount > 0 && (
                    <p className="text-[10px] text-amber-600 font-medium tabular-nums">
                      {inReviewCount} in review
                    </p>
                  )}
                </div>

                <div
                  className={`rounded-xl p-2.5 ${
                    overdueCount > 0 ? 'bg-rose-50/80' : 'bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <AlertCircle
                      className={`w-3 h-3 ${
                        overdueCount > 0 ? 'text-rose-500' : 'text-slate-400'
                      }`}
                    />
                    <span>Overdue</span>
                  </div>
                  <p
                    className={`text-lg font-bold tabular-nums mt-0.5 ${
                      overdueCount > 0 ? 'text-rose-600' : 'text-slate-900'
                    }`}
                  >
                    {overdueCount}
                  </p>
                </div>

                <div className="bg-slate-50 rounded-xl p-2.5">
                  <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                    <span>Done</span>
                  </div>
                  <p className="text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                    {completedCount}
                  </p>
                  <p className="text-[10px] text-slate-500 tabular-nums">
                    of {totalCount} total
                  </p>
                </div>
              </div>

              {/* Completion Rate Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-600">Completion Rate</span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {completionRate}%
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-indigo-600 rounded-full transition-all duration-300"
                    style={{ width: `${completionRate}%` }}
                  />
                </div>
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
};
