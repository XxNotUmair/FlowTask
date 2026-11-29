import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { TaskEntity } from '../types/flowTask';

interface AnalyticsViewProps {
  tasks: TaskEntity[];
}

const PRIORITIES = ['HIGH', 'MEDIUM', 'LOW'] as const;
const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#06b6d4', '#8b5cf6'];

function mondayOf(date: Date): Date {
  const result = new Date(date);
  const day = (result.getDay() + 6) % 7;
  result.setDate(result.getDate() - day);
  result.setHours(0, 0, 0, 0);
  return result;
}

function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ tasks }) => {
  const { velocity, burndown, risk, departments } = useMemo(() => {
    const now = new Date();
    const thisMonday = mondayOf(now);
    const weeks = Array.from({ length: 6 }, (_, index) => {
      const start = new Date(thisMonday);
      start.setDate(start.getDate() - (5 - index) * 7);
      return { start, label: start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) };
    });
    const departmentNames = Array.from(new Set(tasks.map((task) => task.department))).sort();
    const velocityRows = weeks.map(({ start, label }) => {
      const end = new Date(start);
      end.setDate(end.getDate() + 7);
      const row: Record<string, string | number> = { week: label };
      for (const department of departmentNames) {
        row[department] = tasks.filter(
          (task) =>
            task.department === department &&
            task.status === 'COMPLETED' &&
            task.completedAtMillis != null &&
            task.completedAtMillis >= start.getTime() &&
            task.completedAtMillis < end.getTime()
        ).length;
      }
      return row;
    });

    const weekTasks = tasks.filter((task) => {
      const due = task.dueDate ? new Date(`${task.dueDate}T00:00:00`).getTime() : null;
      return (due != null && due >= thisMonday.getTime() && due < thisMonday.getTime() + 7 * 86400000) ||
        (task.createdAtMillis >= thisMonday.getTime() && task.createdAtMillis < thisMonday.getTime() + 7 * 86400000);
    });
    const plannedTasks = weekTasks.filter(
      (task) => !task.completedAtMillis || task.completedAtMillis >= thisMonday.getTime()
    );
    const completedByDay = new Map<string, number>();
    weekTasks.forEach((task) => {
      if (task.status !== 'COMPLETED' || !task.completedAtMillis) return;
      const key = dateKey(new Date(task.completedAtMillis));
      completedByDay.set(key, (completedByDay.get(key) || 0) + 1);
    });
    let completed = 0;
    const burndownRows = Array.from({ length: 7 }, (_, index) => {
      const day = new Date(thisMonday);
      day.setDate(day.getDate() + index);
      const key = dateKey(day);
      completed += completedByDay.get(key) || 0;
      return {
        day: day.toLocaleDateString(undefined, { weekday: 'short' }),
        completed,
        remaining: Math.max(plannedTasks.length - completed, 0),
      };
    });

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const riskRows = departmentNames.map((department) => {
      const row: Record<string, string | number> = { department };
      for (const priority of PRIORITIES) {
        const candidates = tasks.filter(
          (task) => task.department === department && task.priority === priority && task.status !== 'COMPLETED'
        );
        row[`${priority} · overdue`] = candidates.filter(
          (task) => task.dueDate && new Date(`${task.dueDate}T00:00:00`).getTime() < today.getTime()
        ).length;
        row[`${priority} · due soon`] = candidates.filter((task) => {
          if (!task.dueDate) return false;
          const due = new Date(`${task.dueDate}T00:00:00`).getTime();
          return due >= today.getTime() && due <= today.getTime() + 3 * 86400000;
        }).length;
      }
      return row;
    });
    return { velocity: velocityRows, burndown: burndownRows, risk: riskRows, departments: departmentNames };
  }, [tasks]);

  return (
    <section className="space-y-5" aria-label="Workspace analytics">
      <header>
        <h2 className="text-xl font-bold text-slate-900">Analytics</h2>
        <p className="mt-1 text-sm text-slate-500">Completion velocity, weekly progress, and due-date risk.</p>
      </header>
      <div className="grid gap-5 xl:grid-cols-2">
        <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <h3 className="mb-4 text-sm font-bold text-slate-800">Department velocity · last 6 weeks</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={velocity}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="week" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                {departments.map((department, index) => (
                  <Bar key={department} dataKey={department} stackId="velocity" fill={COLORS[index % COLORS.length]} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>
        <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <h3 className="mb-4 text-sm font-bold text-slate-800">Weekly burndown · current week</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={burndown}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="day" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="remaining" stroke="#6366f1" strokeWidth={2} />
                <Line type="monotone" dataKey="completed" stroke="#10b981" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </article>
        <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs xl:col-span-2">
          <h3 className="mb-4 text-sm font-bold text-slate-800">Overdue and due-soon risk by department and priority</h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={risk}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="department" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                {PRIORITIES.flatMap((priority, index) => [
                  <Bar key={`${priority}-overdue`} dataKey={`${priority} · overdue`} stackId="risk" fill={['#e11d48', '#d97706', '#64748b'][index]} />,
                  <Bar key={`${priority}-soon`} dataKey={`${priority} · due soon`} stackId="soon" fill={['#fb7185', '#fbbf24', '#94a3b8'][index]} />,
                ])}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>
      </div>
    </section>
  );
};
