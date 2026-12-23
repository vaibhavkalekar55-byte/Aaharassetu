import React from 'react';
import { motion } from 'framer-motion';
import { LucideIcon } from 'lucide-react';

interface KpiCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: LucideIcon;
  accent?: 'emerald' | 'forest' | 'saffron' | 'amber';
  index?: number;
}

const ACCENT_MAP = {
  emerald: 'bg-[#D6F7E8] text-[#114B29] dark:bg-[#10B981]/15 dark:text-[#34D399]',
  forest: 'bg-[#114B29]/10 text-[#072916] dark:bg-[#1A683B]/30 dark:text-[#D6F7E8]',
  saffron: 'bg-orange-50 text-[#EA580C] dark:bg-[#EA580C]/15 dark:text-[#FDBA74]',
  amber: 'bg-amber-50 text-[#B45309] dark:bg-[#F59E0B]/15 dark:text-[#FCD34D]',
};

export const KpiCard: React.FC<KpiCardProps> = ({
  label,
  value,
  sublabel,
  icon: Icon,
  accent = 'emerald',
  index = 0,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: Math.min(index * 0.05, 0.25) }}
      className="surface-card p-5 flex flex-col gap-3 hover:border-[#10B981]/40 dark:hover:border-[#34D399]/35 transition-colors"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-[0.06em] text-[#1A683B]/75 dark:text-[#D6F7E8]/65">
          {label}
        </span>
        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${ACCENT_MAP[accent]}`}>
          <Icon className="w-4.5 h-4.5" />
        </div>
      </div>
      <div className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#072916] dark:text-white tabular-nums">
        {value}
      </div>
      {sublabel && (
        <div className="text-xs font-medium text-[#114B29]/75 dark:text-[#D6F7E8]/65">
          {sublabel}
        </div>
      )}
    </motion.div>
  );
};
