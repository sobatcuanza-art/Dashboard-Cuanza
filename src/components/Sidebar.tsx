import React from 'react';
import {
  LayoutDashboard,
  Target,
  Globe2,
  CalendarClock,
  GraduationCap,
  BriefcaseBusiness,
  Handshake,
  Kanban,
  BarChart3,
  FileSpreadsheet,
  BookOpen,
  Settings,
  X,
} from 'lucide-react';
import { CuanzaLogo } from './CuanzaLogo.tsx';
import type { ModuleId } from '../types.ts';

export interface NavItemConfig {
  id: ModuleId;
  label: string;
  section: 'Utama' | 'Akuisisi & Pipeline' | 'Analitik & Pengetahuan' | 'Sistem';
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'executive-dashboard',
    label: 'Ringkasan Eksekutif',
    section: 'Utama',
    icon: LayoutDashboard,
  },
  {
    id: 'marketing-strategy',
    label: 'Strategi Pemasaran',
    section: 'Utama',
    icon: Target,
  },
  {
    id: 'market-intelligence',
    label: 'Intelijen Pasar',
    section: 'Utama',
    icon: Globe2,
  },
  {
    id: 'social-content-workflow',
    label: 'Alur Kerja Konten',
    section: 'Utama',
    icon: CalendarClock,
  },
  {
    id: 'training-lead-generator',
    label: 'Prospek Pelatihan',
    section: 'Akuisisi & Pipeline',
    icon: GraduationCap,
  },
  {
    id: 'consultation-lead-generator',
    label: 'Prospek Konsultasi',
    section: 'Akuisisi & Pipeline',
    icon: BriefcaseBusiness,
  },
  {
    id: 'partnership-pipeline',
    label: 'Pipeline Kemitraan',
    section: 'Akuisisi & Pipeline',
    icon: Handshake,
  },
  {
    id: 'sales-pipeline-crm',
    label: 'CRM Pipeline Penjualan',
    section: 'Akuisisi & Pipeline',
    icon: Kanban,
  },
  {
    id: 'marketing-performance',
    label: 'Performa Pemasaran',
    section: 'Analitik & Pengetahuan',
    icon: BarChart3,
  },
  {
    id: 'cmo-reports',
    label: 'Laporan CMO',
    section: 'Analitik & Pengetahuan',
    icon: FileSpreadsheet,
  },
  {
    id: 'knowledge-base',
    label: 'Basis Pengetahuan',
    section: 'Analitik & Pengetahuan',
    icon: BookOpen,
  },
  {
    id: 'settings',
    label: 'Pengaturan',
    section: 'Sistem',
    icon: Settings,
  },
];

interface SidebarProps {
  activeModule: ModuleId;
  onSelectModule: (id: ModuleId) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const SECTIONS: NavItemConfig['section'][] = [
  'Utama',
  'Akuisisi & Pipeline',
  'Analitik & Pengetahuan',
  'Sistem',
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeModule,
  onSelectModule,
  mobileOpen,
  onCloseMobile,
}) => {
  const handleSelect = (id: ModuleId) => {
    onSelectModule(id);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex flex-col h-full bg-[#0A192F] text-white w-[264px]">
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
        <CuanzaLogo variant="light" />
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup menu navigasi"
          className="lg:hidden p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav
        aria-label="Navigasi Utama"
        className="flex-1 overflow-y-auto px-3 py-5 space-y-6"
      >
        {SECTIONS.map((sectionName) => {
          const items = NAV_ITEMS.filter((item) => item.section === sectionName);
          return (
            <div key={sectionName}>
              <p className="px-3 mb-2 text-[11px] font-semibold text-slate-400 tracking-wide">
                {sectionName}
              </p>
              <ul className="space-y-1">
                {items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeModule === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleSelect(item.id)}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer text-left ${
                          isActive
                            ? 'bg-[#FACC15] text-[#0A192F] font-semibold'
                            : 'text-slate-200 hover:bg-[#132B54] hover:text-white'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            isActive ? 'text-[#0A192F]' : 'text-slate-300'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10 shrink-0 text-xs text-slate-400">
        <p className="font-medium text-slate-200">Cuanza Indonesia</p>
        <p className="mt-0.5">Perencanaan & Kesehatan Finansial</p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block shrink-0 border-r border-[#132B54]">
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0A192F]/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full shadow-xl">{navContent}</div>
        </div>
      )}
    </>
  );
};
