import React from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  Zap,
} from 'lucide-react';
import { TaskEntity, WorkflowUser } from '../types/flowTask';
import {
  formatDuration,
  calculateDailyWorkload,
  generateCalendarStrip,
  getTaskDateString,
} from '../utils/taskCalculations';
import { TaskCard } from './TaskCard';

interface ScheduleViewProps {
  tasks: TaskEntity[];
  currentUserProfile?: WorkflowUser | null;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  onOpenAddTaskForDate: (date: string) => void;
  onEditTask: (task: TaskEntity) => void;
  onDeleteTask: (task: TaskEntity) => void;
  onToggleStatus: (taskId: string) => void;
}

export const ScheduleView: React.FC<ScheduleViewProps> = ({
  tasks,
  currentUserProfile,
  selectedDate,
  onSelectDate,
  onOpenAddTaskForDate,
  onEditTask,
  onDeleteTask,
  onToggleStatus,
}) => {
  const todayStr = new Date().toISOString().split('T')[0];

  // Calendar strip (7 days centered around selectedDate)
  const calendarDays = generateCalendarStrip(selectedDate, 7, tasks);

  // Daily workload statistics for selected date
  const workload = calculateDailyWorkload(tasks, selectedDate);

  // Tasks for the selected date
  const dayTasks = tasks.filter((t) => getTaskDateString(t) === selectedDate);

  // Navigate forward / backward by 1 day
  const handleShiftDays = (days: number) => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + days);
    onSelectDate(d.toISOString().split('T')[0]);
  };

  const dateObj = new Date(selectedDate + 'T00:00:00');
  const formattedFullDate = isNaN(dateObj.getTime())
    ? selectedDate
    : dateObj.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });

  return (
    <div className="space-y-6">
      {/* Top Controls & Daily Horizontal Calendar Strip */}
      <div className="bg-white rounded-3xl p-4 sm:p-6 border border-slate-200/80 shadow-xs">
        {/* Navigation Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
              <CalendarIcon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                {formattedFullDate}
              </h2>
              <p className="text-xs text-slate-500">
                {selectedDate === todayStr ? 'Today • Daily Schedule' : 'Daily Schedule View'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => onSelectDate(todayStr)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors ${
                selectedDate === todayStr
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              Today
            </button>
            <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl p-0.5">
              <button
                type="button"
                onClick={() => handleShiftDays(-1)}
                className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-white transition-colors"
                title="Previous Day"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleShiftDays(1)}
                className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-white transition-colors"
                title="Next Day"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Daily Horizontal Calendar Strip */}
        <div className="grid grid-cols-7 gap-2 overflow-x-auto pb-1">
          {calendarDays.map((day) => {
            return (
              <button
                key={day.dateString}
                type="button"
                onClick={() => onSelectDate(day.dateString)}
                className={`flex flex-col items-center justify-center py-3 px-2 rounded-2xl transition-all border ${
                  day.isSelected
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm shadow-indigo-200 scale-102'
                    : day.isToday
                    ? 'bg-indigo-50/70 text-indigo-900 border-indigo-200 hover:bg-indigo-100/60'
                    : 'bg-slate-50 text-slate-700 border-slate-100 hover:bg-slate-100/80 hover:border-slate-200'
                }`}
              >
                <span
                  className={`text-[11px] font-medium uppercase tracking-wider ${
                    day.isSelected ? 'text-indigo-100' : 'text-slate-400'
                  }`}
                >
                  {day.dayOfWeek}
                </span>
                <span className="text-lg sm:text-xl font-bold mt-0.5">{day.dayNumber}</span>

                {/* Task counter & workload indicator pill */}
                <div className="mt-1.5 flex items-center gap-1 min-h-[18px]">
                  {day.taskCount > 0 ? (
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                        day.isSelected
                          ? 'bg-white/20 text-white'
                          : 'bg-indigo-100 text-indigo-700'
                      }`}
                    >
                      {day.taskCount} {day.taskCount === 1 ? 'task' : 'tasks'}
                    </span>
                  ) : (
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-200" />
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Workload Progress Tracker Banner */}
        <div className="mt-6 pt-5 border-t border-slate-100">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-indigo-50/90 via-slate-50 to-purple-50/70 p-4 sm:p-5 rounded-2xl border border-indigo-100/80">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="p-1 rounded-lg bg-indigo-600 text-white">
                  <Zap className="w-3.5 h-3.5" />
                </span>
                <h3 className="text-sm font-bold text-slate-900">
                  Daily Workload Progress Tracker
                </h3>
              </div>
              <p className="text-xs text-slate-600">
                <strong className="text-indigo-900 font-semibold">
                  {formatDuration(workload.totalMinutes)} planned
                </strong>{' '}
                across {workload.taskCount} {workload.taskCount === 1 ? 'task' : 'tasks'}
                {workload.totalMinutes > 0 && (
                  <span>
                    {' '}
                    • {formatDuration(workload.completedMinutes)} completed (
                    {workload.progressPercent}%)
                  </span>
                )}
              </p>
            </div>

            {/* Visual Workload Bar */}
            <div className="w-full md:w-72 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                <span>Completion Status</span>
                <span>{workload.progressPercent}%</span>
              </div>
              <div className="w-full h-2.5 bg-slate-200/80 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-indigo-600 to-emerald-500 rounded-full transition-all duration-500"
                  style={{ width: `${workload.progressPercent}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Scheduled Tasks List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Tasks for {formattedFullDate}
            </h3>
            <p className="text-xs text-slate-500">
              {dayTasks.length} {dayTasks.length === 1 ? 'task' : 'tasks'} scheduled for this date
            </p>
          </div>

          <button
            type="button"
            onClick={() => onOpenAddTaskForDate(selectedDate)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Add Task for Date</span>
          </button>
        </div>

        {dayTasks.length === 0 ? (
          <div className="bg-white rounded-3xl p-8 sm:p-12 text-center border border-dashed border-slate-200">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3">
              <Clock className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-bold text-slate-900 mb-1">
              No tasks scheduled for this day
            </h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
              Schedule tasks from web or Android app to track your daily workload.
            </p>
            <button
              type="button"
              onClick={() => onOpenAddTaskForDate(selectedDate)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-semibold hover:bg-indigo-700 transition-colors shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Schedule New Task</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {dayTasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                currentUserProfile={currentUserProfile}
                onEdit={onEditTask}
                onDelete={onDeleteTask}
                onToggleStatus={onToggleStatus}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
