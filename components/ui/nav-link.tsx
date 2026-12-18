'use client';

import React from 'react';
import Link, { useLinkStatus } from 'next/link';
import { Loader2 } from 'lucide-react';

function NavLinkInner({
  icon,
  children,
}: {
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { pending } = useLinkStatus();

  return (
    <>
      {pending ? (
        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
      ) : (
        icon
      )}
      <span>{children}</span>
    </>
  );
}

export function NavLink({
  href,
  icon,
  className = '',
  children,
}: {
  href: string;
  icon?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link href={href} className={className}>
      <NavLinkInner icon={icon}>{children}</NavLinkInner>
    </Link>
  );
}
