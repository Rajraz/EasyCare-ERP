import React from 'react';
import { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/utils';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  trend?: {
    value: string;
    isPositive?: boolean;
  };
  color?: 'blue' | 'emerald' | 'amber' | 'rose' | 'purple' | 'indigo';
  onClick?: () => void;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  color = 'blue',
  onClick,
}) => {
  const colorMap = {
    blue: {
      bg: 'bg-blue-500/10 text-blue-500 dark:text-blue-400',
      title: 'text-blue-600 dark:text-blue-400',
      value: 'text-blue-700 dark:text-blue-300',
    },
    emerald: {
      bg: 'bg-emerald-500/10 text-emerald-500 dark:text-emerald-400',
      title: 'text-emerald-600 dark:text-emerald-400',
      value: 'text-emerald-700 dark:text-emerald-300',
    },
    amber: {
      bg: 'bg-amber-500/10 text-amber-500 dark:text-amber-400',
      title: 'text-amber-600 dark:text-amber-400',
      value: 'text-amber-700 dark:text-amber-300',
    },
    rose: {
      bg: 'bg-rose-500/10 text-rose-500 dark:text-rose-400',
      title: 'text-rose-600 dark:text-rose-400',
      value: 'text-rose-700 dark:text-rose-300',
    },
    purple: {
      bg: 'bg-purple-500/10 text-purple-500 dark:text-purple-400',
      title: 'text-purple-600 dark:text-purple-400',
      value: 'text-purple-700 dark:text-purple-300',
    },
    indigo: {
      bg: 'bg-indigo-500/10 text-indigo-500 dark:text-indigo-400',
      title: 'text-indigo-600 dark:text-indigo-400',
      value: 'text-indigo-700 dark:text-indigo-300',
    },
  };

  return (
    <div
      onClick={onClick}
      className={cn(
        'bg-white dark:bg-zinc-950 dark:bg-gradient-to-br dark:from-zinc-800/70 dark:to-zinc-900/50 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 transition duration-200 rounded-md',
        onClick && 'cursor-pointer'
      )}
    >
      <div className="p-5 py-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className={cn('text-sm font-medium mb-1 truncate', colorMap[color].title)}>
              {title}
            </p>
            <p className={cn('text-2xl sm:text-3xl font-bold tracking-tight tabular-nums', colorMap[color].value)}>
              {value}
            </p>
            {subtitle && (
              <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-1 truncate">{subtitle}</p>
            )}
          </div>
          <div className={cn('p-3 rounded-xl shrink-0', colorMap[color].bg)}>
            <Icon className="w-5 h-5" />
          </div>
        </div>
        {trend && (
          <div className="mt-3 pt-2.5 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center gap-1.5 text-xs">
            <span
              className={cn(
                'font-medium',
                trend.isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
              )}
            >
              {trend.value}
            </span>
            <span className="text-zinc-400 dark:text-zinc-500">vs last week</span>
          </div>
        )}
      </div>
    </div>
  );
};
