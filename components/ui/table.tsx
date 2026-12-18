import React from 'react';

export function Table({
  className = '',
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="relative w-full overflow-x-auto">
      <table className={`w-full caption-bottom text-sm ${className}`}>
        {children}
      </table>
    </div>
  );
}

export function TableHeader({
  className = '',
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <thead className={`[&_tr]:border-b border-black/[0.06] ${className}`}>
      {children}
    </thead>
  );
}

export function TableBody({
  className = '',
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <tbody className={`[&_tr:last-child]:border-0 ${className}`}>
      {children}
    </tbody>
  );
}

export function TableRow({
  className = '',
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <tr
      className={`border-b border-black/[0.04] transition-all duration-200 hover:bg-[#F5F5F7]/80 ${className}`}
    >
      {children}
    </tr>
  );
}

export function TableHead({
  className = '',
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <th
      className={`h-10 px-4 text-left align-middle text-xs font-medium uppercase tracking-wider text-[#86868B] ${className}`}
    >
      {children}
    </th>
  );
}

export function TableCell({
  className = '',
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <td className={`p-4 align-middle text-[#1D1D1F] ${className}`}>
      {children}
    </td>
  );
}
