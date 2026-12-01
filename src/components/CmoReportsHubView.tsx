import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, ShieldCheck } from 'lucide-react';
import type {
  CeoApprovalStatus,
  ClaudeMarketingBrief,
  DashboardSummary,
} from '../types.ts';
import { CeoApprovalBar, ClaudeBriefExport } from './ClaudeBriefExport.tsx';

interface CmoReportsHubViewProps {
  dashboardData: DashboardSummary | null;
  onUpdateStrategyApproval: (
    id: string,
    status: CeoApprovalStatus,
    ceoNote: string
  ) => Promise<void>;
  onUpdateReportApproval: (
    id: string,
    status: CeoApprovalStatus,
    ceoNote: string
  ) => Promise<void>;
}

interface UnifiedApprovalItem {
  kind: 'strategy' | 'report';
  id: string;
  title: string;
  categoryLabel: string;
  summary: string;
  createdAt: string;
  approvalStatus: CeoApprovalStatus;
  ceoNote: string;
  approvedAt?: string;
  claudeBrief: ClaudeMarketingBrief;
}

const DOMAIN_NAMES: Record<string, string> = {
  market_intelligence: 'Intelijen Pasar',
  b2b_partnership: 'B2B & Kemitraan',
  training_strategy: 'Prospek Pelatihan',
  b2c_consultation: 'Akuisisi B2C & Konsultasi',
  performance_analysis: 'Performa Bisnis',
};

export const CmoReportsHubView: React.FC<CmoReportsHubViewProps> = ({
  dashboardData,
  onUpdateStrategyApproval,
  onUpdateReportApproval,
}) => {
  const [statusFilter, setStatusFilter] = useState<'Semua' | CeoApprovalStatus>('Semua');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const items: UnifiedApprovalItem[] = useMemo(() => {
    const strategyItems: UnifiedApprovalItem[] = (
      dashboardData?.strategyBriefs ?? []
    ).map((b) => ({
      kind: 'strategy',
      id: b.id,
      title: b.analysis.headline,
      categoryLabel: 'Strategi Pemasaran CMO',
      summary: b.analysis.executiveSummary,
      createdAt: b.createdAt,
      approvalStatus: b.approvalStatus,
      ceoNote: b.ceoNote,
      approvedAt: b.approvedAt,
      claudeBrief: b.analysis.claudeMarketingBrief ?? {
        briefTitle: b.analysis.headline,
        targetAudience: b.focusSegment,
        financialProblem: 'Masalah pengelolaan keuangan dan perencanaan masa depan',
        desiredOutcome: 'Kesehatan finansial terukur',
        valueProposition: 'Solusi hasil finansial Cuanza',
        keyStrategicMessages: [],
        recommendedServices: [],
        executionBoundary:
          'Disusun oleh CMO (Gemini). Eksekusi konten media sosial dijalankan Claude setelah persetujuan CEO Ade.',
      },
    }));

    const reportItems: UnifiedApprovalItem[] = (dashboardData?.cmoReports ?? []).map(
      (r) => ({
        kind: 'report',
        id: r.id,
        title: r.report.title,
        categoryLabel: DOMAIN_NAMES[r.domain] || 'Laporan CMO',
        summary: r.report.executiveSummary,
        createdAt: r.researchedAt,
        approvalStatus: r.approvalStatus,
        ceoNote: r.ceoNote,
        approvedAt: r.approvedAt,
        claudeBrief: r.report.claudeMarketingBrief,
      })
    );

    return [...strategyItems, ...reportItems].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [dashboardData]);

  const filteredItems = useMemo(() => {
    if (statusFilter === 'Semua') return items;
    return items.filter((it) => it.approvalStatus === statusFilter);
  }, [items, statusFilter]);

  const activeItem = useMemo(() => {
    if (filteredItems.length === 0) return null;
    return (
      filteredItems.find((it) => `${it.kind}:${it.id}` === selectedKey) ??
      filteredItems[0]
    );
  }, [filteredItems, selectedKey]);

  const pendingCount = items.filter(
    (it) => it.approvalStatus === 'Menunggu Persetujuan CEO'
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-slate-500 tracking-wide flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#0A192F]" />
            <span>Tata Kelola CEO Ade & Ekspor Brief untuk Claude</span>
          </p>
          <h1 className="font-display text-2xl font-bold text-[#0A192F] tracking-tight mt-1">
            Laporan CMO & Pusat Persetujuan CEO
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Tinjau, setujui, atau minta revisi atas seluruh rekomendasi CMO sebelum diekspor ke
            Social Media Manager (Claude) atau dijalankan ke prospek eksternal.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-mono tabular-nums text-[#0A192F] shrink-0">
          Menunggu Persetujuan CEO: {pendingCount} · Total: {items.length}
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1.5 bg-white border border-slate-200 rounded-xl w-fit">
        {(
          [
            'Semua',
            'Menunggu Persetujuan CEO',
            'Disetujui CEO',
            'Perlu Revisi',
          ] as const
        ).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setStatusFilter(tab)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              statusFilter === tab
                ? 'bg-[#0A192F] text-[#FACC15]'
                : 'text-slate-600 hover:text-[#0A192F]'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {filteredItems.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-3">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-[#0A192F]">
            Belum Ada Laporan CMO pada Filter Ini
          </p>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Jalankan analisis pada modul Strategi Pemasaran, Intelijen Pasar, B2B/Kemitraan, atau
            Evaluasi Performa untuk meninjau laporan di sini.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <ul className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
              {filteredItems.map((item) => {
                const key = `${item.kind}:${item.id}`;
                const isSelected =
                  activeItem && `${activeItem.kind}:${activeItem.id}` === key;
                return (
                  <li key={key}>
                    <button
                      type="button"
                      onClick={() => setSelectedKey(key)}
                      className={`w-full text-left p-4 transition-colors cursor-pointer ${
                        isSelected ? 'bg-[#0A192F] text-white' : 'hover:bg-slate-50'
                      }`}
                    >
                      <p
                        className={`text-[11px] font-medium ${
                          isSelected ? 'text-[#FACC15]' : 'text-slate-500'
                        }`}
                      >
                        {item.categoryLabel} · {item.approvalStatus}
                      </p>
                      <p
                        className={`text-sm font-semibold mt-1 line-clamp-2 ${
                          isSelected ? 'text-white' : 'text-[#0A192F]'
                        }`}
                      >
                        {item.title}
                      </p>
                      <p
                        className={`text-[11px] font-mono tabular-nums mt-1 ${
                          isSelected ? 'text-slate-300' : 'text-slate-400'
                        }`}
                      >
                        {new Date(item.createdAt).toLocaleDateString('id-ID')}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="lg:col-span-8">
            {activeItem && (
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div>
                  <p className="text-xs font-semibold text-slate-500">
                    {activeItem.categoryLabel}
                  </p>
                  <h2 className="font-display text-xl font-bold text-[#0A192F] mt-1">
                    {activeItem.title}
                  </h2>
                  <p className="mt-2 text-sm text-slate-700 leading-relaxed">
                    {activeItem.summary}
                  </p>
                </div>

                <CeoApprovalBar
                  status={activeItem.approvalStatus}
                  ceoNote={activeItem.ceoNote}
                  approvedAt={activeItem.approvedAt}
                  onUpdateApproval={(status, note) =>
                    activeItem.kind === 'strategy'
                      ? onUpdateStrategyApproval(activeItem.id, status, note)
                      : onUpdateReportApproval(activeItem.id, status, note)
                  }
                />

                <ClaudeBriefExport
                  brief={activeItem.claudeBrief}
                  approvalStatus={activeItem.approvalStatus}
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
