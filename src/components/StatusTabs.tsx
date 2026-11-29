import React from 'react';
import { WorkflowStatus, STATUS_LABELS } from '../types/flowTask';
import { Layers, Clock, PlayCircle, Eye, CheckCircle2 } from 'lucide-react';

interface StatusTabsProps {
  currentStatus: WorkflowStatus | 'all';
  onStatusChange: (status: WorkflowStatus | 'all') => void;
  statusCounts: Record<WorkflowStatus, number>;
  totalCount: number;
}

const TABS: {
  id: WorkflowStatus | 'all';
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  colorClass: string;
}[] = [
  {
    id: 'all',
    label: 'All Tasks',
    icon: Layers,
    colorClass: 'text-slate-600',
  },
  {
    id: 'PENDING',
    label: STATUS_LABELS.PENDING,
    icon: Clock,
    colorClass: 'text-slate-600',
  },
  {
    id: 'IN_PROGRESS',
    label: STATUS_LABELS.IN_PROGRESS,
    icon: PlayCircle,
    colorClass: 'text-indigo-600',
  },
  {
    id: 'IN_REVIEW',
    label: STATUS_LABELS.IN_REVIEW,
    icon: Eye,
    colorClass: 'text-amber-600',
  },
  {
    id: 'COMPLETED',
    label: STATUS_LABELS.COMPLETED,
    icon: CheckCircle2,
    colorClass: 'text-emerald-600',
  },
];

export const StatusTabs: React.FC<StatusTabsProps> = ({
  currentStatus,
  onStatusChange,
  statusCounts,
  totalCount,
}) => {
  return (
    <div className="w-full overflow-x-auto no-scrollbar py-1">
      <div className="flex items-center gap-1.5 min-w-max p-1 bg-slate-100/80 rounded-2xl border border-slate-200/60">
        {TABS.map((tab) => {
          const isSelected = currentStatus === tab.id;
          const count =
            tab.id === 'all'
              ? totalCount
              : statusCounts[tab.id as WorkflowStatus] || 0;
          const Icon = tab.icon;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onStatusChange(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all ${
                isSelected
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/40'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${tab.colorClass}`} />
              <span>{tab.label}</span>
              <span
                className={`text-[11px] font-bold px-1.5 py-0.5 rounded-full tabular-nums ${
                  isSelected
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'bg-slate-200/60 text-slate-600'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
