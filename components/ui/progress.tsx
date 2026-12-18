import React from 'react';

export function Progress({
  value = 0,
  indicatorClassName = 'bg-[#0071E3]',
  indicatorStyle,
  className = '',
}: {
  value?: number;
  indicatorClassName?: string;
  indicatorStyle?: React.CSSProperties;
  className?: string;
}) {
  const clampedValue = Math.min(100, Math.max(0, value));
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clampedValue)}
      className={`relative h-2 w-full overflow-hidden rounded-full bg-black/[0.05] ${className}`}
    >
      <div
        className={`h-full transition-all duration-700 ease-out rounded-full ${indicatorClassName}`}
        style={{ width: `${clampedValue}%`, ...indicatorStyle }}
      />
    </div>
  );
}
