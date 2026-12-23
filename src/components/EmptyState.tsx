import React from 'react';
import { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ icon: Icon, title, description, action }) => (
  <div className="surface-card p-10 flex flex-col items-center justify-center text-center gap-3">
    <div className="w-12 h-12 rounded-2xl bg-[#D6F7E8]/70 dark:bg-[#10B981]/15 flex items-center justify-center text-[#114B29] dark:text-[#34D399]">
      <Icon className="w-6 h-6" />
    </div>
    <h4 className="font-display text-base font-bold text-[#072916] dark:text-white">{title}</h4>
    <p className="text-sm text-[#1A683B]/75 dark:text-[#D6F7E8]/65 max-w-sm leading-relaxed">
      {description}
    </p>
    {action && <div className="mt-2">{action}</div>}
  </div>
);
