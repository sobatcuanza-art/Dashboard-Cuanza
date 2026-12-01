import React, { useMemo } from 'react';
import { Menu, LogOut, Calendar } from 'lucide-react';
import { CuanzaLogo } from './CuanzaLogo.tsx';
import type { ModuleId, OwnerProfile } from '../types.ts';
import { NAV_ITEMS } from './Sidebar.tsx';

interface TopBarProps {
  activeModule: ModuleId;
  user: OwnerProfile;
  onOpenMobileMenu: () => void;
  onLogout: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeModule,
  user,
  onOpenMobileMenu,
  onLogout,
}) => {
  const formattedDate = useMemo(() => {
    return new Intl.DateTimeFormat('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date());
  }, []);

  const currentNav = NAV_ITEMS.find((item) => item.id === activeModule);
  const initials = user.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'CM';

  return (
    <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
      {/* Left: Mobile menu toggle + compact logo on mobile + breadcrumb title on desktop */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Buka menu navigasi"
          className="lg:hidden p-2 -ml-2 rounded-lg text-[#0A192F] hover:bg-slate-100 cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="lg:hidden">
          <CuanzaLogo variant="dark" compact />
        </div>

        <div className="hidden lg:flex items-center gap-2 text-sm min-w-0">
          <span className="text-slate-400 font-medium whitespace-nowrap">Cuanza CMO</span>
          <span className="text-slate-300" aria-hidden="true">/</span>
          <span className="font-display font-semibold text-[#0A192F] truncate">
            {currentNav?.label || 'Ringkasan Eksekutif'}
          </span>
        </div>
      </div>

      {/* Right: Current date + user profile + logout */}
      <div className="flex items-center gap-4 sm:gap-6 shrink-0">
        <div className="hidden md:flex items-center gap-2 text-xs font-medium text-slate-600 tabular-nums whitespace-nowrap">
          <Calendar className="w-3.5 h-3.5 text-slate-400" />
          <span>{formattedDate}</span>
        </div>

        <div className="h-5 w-px bg-slate-200 hidden md:block" aria-hidden="true" />

        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#0A192F] text-[#FACC15] font-display text-xs font-bold flex items-center justify-center shrink-0">
            {initials}
          </div>
          <div className="hidden sm:flex flex-col leading-tight">
            <span className="text-xs font-semibold text-[#0A192F] whitespace-nowrap">
              {user.name}
            </span>
            <span className="text-[11px] text-slate-500 whitespace-nowrap">
              {user.email}
            </span>
          </div>
          <button
            type="button"
            onClick={onLogout}
            title="Keluar dari sesi"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-[#0A192F] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </div>
    </header>
  );
};
