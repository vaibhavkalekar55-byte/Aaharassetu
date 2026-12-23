import React from 'react';
import { Globe } from 'lucide-react';
import { LANGUAGE_OPTIONS } from '../utils/constants';
import { LanguageCode } from '../types';

interface LanguageSelectorProps {
  value: LanguageCode;
  onChange: (lang: LanguageCode) => void;
  variant?: 'compact' | 'chips' | 'dark-compact';
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  value,
  onChange,
  variant = 'compact',
}) => {
  if (variant === 'chips') {
    return (
      <div className="flex flex-wrap gap-2">
        {LANGUAGE_OPTIONS.map((opt) => {
          const active = opt.code === value;
          return (
            <button
              key={opt.code}
              type="button"
              onClick={() => onChange(opt.code)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 ${
                active
                  ? 'bg-[#114B29] text-white border-[#114B29] shadow-sm dark:bg-[#10B981] dark:text-[#072916] dark:border-[#10B981]'
                  : 'bg-white text-[#072916] border-[#DCE8E0] hover:border-[#10B981] dark:bg-[#07100B] dark:text-[#D6F7E8] dark:border-[#284634] dark:hover:border-[#34D399]'
              }`}
            >
              <span>{opt.native}</span>
              <span className="opacity-65 text-[10px]">({opt.label})</span>
            </button>
          );
        })}
      </div>
    );
  }

  const isDark = variant === 'dark-compact';
  return (
    <label className="relative inline-flex items-center">
      <Globe
        className={`w-3.5 h-3.5 absolute left-2.5 pointer-events-none ${
          isDark ? 'text-[#34D399]' : 'text-[#114B29] dark:text-[#34D399]'
        }`}
      />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as LanguageCode)}
        aria-label="Select language"
        className={`appearance-none pl-8 pr-7 py-1.5 rounded-xl text-xs font-semibold border focus:outline-none focus:ring-2 focus:ring-[#10B981]/40 cursor-pointer ${
          isDark
            ? 'bg-white/10 text-white border-white/20 backdrop-blur-md [&>option]:text-[#072916]'
            : 'bg-white text-[#072916] border-[#DCE8E0] dark:bg-[#0F1D15] dark:text-[#D6F7E8] dark:border-[#284634]'
        }`}
      >
        {LANGUAGE_OPTIONS.map((opt) => (
          <option key={opt.code} value={opt.code}>
            {opt.native} · {opt.label}
          </option>
        ))}
      </select>
    </label>
  );
};
