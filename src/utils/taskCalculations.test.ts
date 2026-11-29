import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatDuration,
  calculateDailyWorkload,
  filterTasks,
  filterAndSortNotes,
  millisToDateString,
  dateStringToMillis,
  getTaskDateString,
  isTaskOverdue,
  isTaskDueToday,
} from './taskCalculations';
import {
  TaskEntity,
  NoteEntity,
  normalizeTaskStatus,
  normalizeTaskPriority,
} from '../types/flowTask';

function makeTestTask(overrides: Partial<TaskEntity>): TaskEntity {
  return {
    id: '1',
    title: 'Sample Task',
    description: '',
    assignedTo: 'u1',
    assignedToName: 'Alex',
    assignedBy: 'u0',
    assignedByName: 'CEO',
    department: 'Engineering',
    status: 'PENDING',
    priority: 'MEDIUM',
    subtasks: [],
    category: 'Engineering',
    checklistTotal: 0,
    checklistCompleted: 0,
    assigneeName: 'Alex',
    assigneeColorHex: '#8B5CF6',
    cardColorHex: '#D4EDFE',
    estimatedMinutes: 60,
    isWaitingList: false,
    createdAtMillis: Date.now(),
    ...overrides,
  };
}

test('formatDuration formats minutes accurately', () => {
  assert.equal(formatDuration(0), '0m');
  assert.equal(formatDuration(45), '45m');
  assert.equal(formatDuration(60), '1h');
  assert.equal(formatDuration(90), '1h 30m');
});

test('millisToDateString and dateStringToMillis convert bi-directionally', () => {
  const millis = new Date('2026-11-03T00:00:00').getTime();
  const dateStr = millisToDateString(millis);
  assert.equal(dateStr, '2026-11-03');
  const backToMillis = dateStringToMillis(dateStr);
  assert.equal(backToMillis, millis);
});

test('calculateDailyWorkload aggregates hours and completion percentage for workflow tasks', () => {
  const targetMillis = new Date('2026-11-03T10:00:00').getTime();

  const mockTasks: TaskEntity[] = [
    makeTestTask({
      id: '1',
      title: 'Design UI',
      status: 'COMPLETED',
      priority: 'HIGH',
      department: 'Engineering',
      estimatedMinutes: 60,
      dueDate: '2026-11-03',
      dueDateMillis: targetMillis,
    }),
    makeTestTask({
      id: '2',
      title: 'Implement DB',
      status: 'IN_PROGRESS',
      priority: 'HIGH',
      department: 'Engineering',
      estimatedMinutes: 90,
      dueDate: '2026-11-03',
      dueDateMillis: targetMillis,
    }),
    makeTestTask({
      id: '3',
      title: 'Tomorrow task',
      status: 'PENDING',
      priority: 'LOW',
      department: 'Design',
      estimatedMinutes: 30,
      dueDate: '2026-11-04',
    }),
  ];

  const result = calculateDailyWorkload(mockTasks, '2026-11-03');
  assert.equal(result.taskCount, 2);
  assert.equal(result.completedCount, 1);
  assert.equal(result.totalMinutes, 150);
  assert.equal(result.completedMinutes, 60);
  assert.equal(result.progressPercent, 40);
});

test('filterTasks filters by status, priority, department, assignee, dueToday, and overdue', () => {
  const todayStr = '2026-11-24';
  const mockTasks: TaskEntity[] = [
    makeTestTask({
      id: '1',
      title: 'Build workflow sync',
      description: 'Firebase real-time',
      status: 'IN_PROGRESS',
      priority: 'HIGH',
      department: 'Engineering',
      assignedToName: 'Alex Rivera',
      dueDate: '2026-11-20',
    }),
    makeTestTask({
      id: '2',
      title: 'Refactor Theme',
      description: 'Tailwind colors',
      status: 'COMPLETED',
      priority: 'MEDIUM',
      department: 'Design',
      assignedToName: 'Elena Rostova',
      dueDate: '2026-11-24',
    }),
    makeTestTask({
      id: '3',
      title: 'QA Signoff',
      status: 'IN_REVIEW',
      priority: 'LOW',
      department: 'Product',
      assignedToName: 'Marcus Vance',
      dueDate: '2026-11-24',
    }),
  ];

  const ongoing = filterTasks(mockTasks, { status: 'IN_PROGRESS', todayStr });
  assert.equal(ongoing.length, 1);
  assert.equal(ongoing[0].id, '1');

  const deptFiltered = filterTasks(mockTasks, { projectName: 'Design', todayStr });
  assert.equal(deptFiltered.length, 1);
  assert.equal(deptFiltered[0].id, '2');

  const searchAssignee = filterTasks(mockTasks, { searchQuery: 'elena', todayStr });
  assert.equal(searchAssignee.length, 1);
  assert.equal(searchAssignee[0].id, '2');

  const overdue = filterTasks(mockTasks, { overdueOnly: true, todayStr });
  assert.equal(overdue.length, 1);
  assert.equal(overdue[0].id, '1');

  const dueToday = filterTasks(mockTasks, { dueTodayOnly: true, todayStr });
  assert.equal(dueToday.length, 2);

  assert.equal(isTaskOverdue(mockTasks[0], todayStr), true);
  assert.equal(isTaskOverdue(mockTasks[1], todayStr), false);
  assert.equal(isTaskDueToday(mockTasks[2], todayStr), true);
});

test('normalizeTaskStatus, normalizeTaskPriority, and getTaskDateString handle workflow formats', () => {
  assert.equal(normalizeTaskStatus('in_progress'), 'IN_PROGRESS');
  assert.equal(normalizeTaskStatus('In Review'), 'IN_REVIEW');
  assert.equal(normalizeTaskStatus('completed'), 'COMPLETED');
  assert.equal(normalizeTaskStatus('pending'), 'PENDING');
  assert.equal(normalizeTaskStatus('NEW'), 'PENDING');
  assert.equal(normalizeTaskStatus('ONGOING'), 'IN_PROGRESS');
  assert.equal(normalizeTaskStatus('FINISHED'), 'COMPLETED');
  assert.equal(normalizeTaskPriority('high'), 'HIGH');
  assert.equal(normalizeTaskPriority('low'), 'LOW');
  assert.equal(
    getTaskDateString({ dueDate: '2026-11-24', dueDateMillis: null }),
    '2026-11-24'
  );
});

test('filterAndSortNotes puts pinned notes first', () => {
  const mockNotes: NoteEntity[] = [
    {
      id: 'n1',
      title: 'Regular note',
      content: 'Some notes',
      project: 'Engineering',
      isPinned: false,
      colorHex: '#FEF3C7',
      createdAtMillis: 1000,
      updatedAtMillis: 1000,
    },
    {
      id: 'n2',
      title: 'Pinned VIP Note',
      content: 'Important info',
      project: 'Engineering',
      isPinned: true,
      colorHex: '#D4EDFE',
      createdAtMillis: 2000,
      updatedAtMillis: 2000,
    },
  ];

  const sorted = filterAndSortNotes(mockNotes, {});
  assert.equal(sorted[0].id, 'n2');
  assert.equal(sorted[1].id, 'n1');
});
