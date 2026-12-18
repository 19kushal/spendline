import React from 'react';

export function Badge({
  variant = 'default',
  className = '',
  children,
}: {
  variant?: 'default' | 'secondary' | 'warning' | 'danger' | 'success';
  className?: string;
  children: React.ReactNode;
}) {
  const variants: Record<string, string> = {
    default: 'bg-[#1D1D1F] text-white',
    secondary: 'bg-[#F5F5F7] text-[#1D1D1F] border border-black/[0.05]',
    warning: 'bg-amber-500/10 text-amber-700 border border-amber-500/20',
    danger: 'bg-rose-500/10 text-rose-600 border border-rose-500/20',
    success: 'bg-emerald-500/10 text-emerald-700 border border-emerald-500/20',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium transition-all duration-200 ${variants[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
