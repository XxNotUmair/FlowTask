import React from 'react';
import { PresenceUser } from '../types/flowTask';

interface PresenceAvatarsProps {
  users: PresenceUser[];
  currentUid?: string;
  taskId?: string;
}

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] || '')
    .join('')
    .toUpperCase();
}

export const PresenceAvatars: React.FC<PresenceAvatarsProps> = ({
  users,
  currentUid,
  taskId,
}) => {
  const activeUsers = users.filter(
    (person) =>
      person.uid !== currentUid &&
      (!taskId || (person.context === 'task' && person.taskId === taskId))
  );
  if (activeUsers.length === 0) return null;

  return (
    <div className="flex items-center -space-x-2" aria-label={`${activeUsers.length} teammates online`}>
      {activeUsers.slice(0, 5).map((person) => (
        <span
          key={person.uid}
          title={`${person.name} is online`}
          className="relative inline-flex w-8 h-8 items-center justify-center rounded-full border-2 border-white text-[10px] font-bold text-white shadow-sm"
          style={{ backgroundColor: person.avatarColorHex }}
        >
          {initials(person.name)}
          <span className="absolute right-0 bottom-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white" />
        </span>
      ))}
      {activeUsers.length > 5 && (
        <span className="inline-flex w-8 h-8 items-center justify-center rounded-full border-2 border-white bg-slate-600 text-[10px] font-bold text-white">
          +{activeUsers.length - 5}
        </span>
      )}
    </div>
  );
};
