import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { BrandLogo } from '../BrandLogo';

interface AuthPageShellProps {
  title: string;
  description: string;
  backTo: string;
  backLabel: string;
  children: React.ReactNode;
}

/** Kerangka yang sama untuk halaman pilih peran dan seluruh halaman login. */
export function AuthPageShell({
  title,
  description,
  backTo,
  backLabel,
  children,
}: AuthPageShellProps) {
  return (
    <div className="flex min-h-screen flex-col justify-center bg-mint px-4 py-8 text-on-surface">
      <main className="mx-auto w-full max-w-lg">
        <Link
          to={backTo}
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          {backLabel}
        </Link>

        <div className="mt-2 rounded-3xl border border-outline-variant bg-surface p-6 shadow-soft sm:p-8">
          <BrandLogo variant="light" size="md" />
          <h1 className="mt-5 text-2xl font-extrabold">{title}</h1>
          <p className="mt-1.5 text-sm text-on-surface-muted">{description}</p>
          {children}
        </div>
      </main>
    </div>
  );
}
