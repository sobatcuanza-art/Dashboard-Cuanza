import React from 'react';
import { Award } from 'lucide-react';
import type { LeadScoreBreakdown } from '../types.ts';

interface LeadScorePanelProps {
  score: LeadScoreBreakdown;
  compact?: boolean;
}

export const LeadScorePanel: React.FC<LeadScorePanelProps> = ({
  score,
  compact = false,
}) => {
  const criteriaList = [
    {
      key: 'relevance',
      label: 'Relevansi Target & Layanan',
      item: score.relevance,
    },
    {
      key: 'evidenceOfNeed',
      label: 'Bukti Kebutuhan Finansial',
      item: score.evidenceOfNeed,
    },
    {
      key: 'commercialPotential',
      label: 'Potensi Komersial',
      item: score.commercialPotential,
    },
    {
      key: 'publicContactAccessibility',
      label: 'Aksesibilitas Kanal Kontak Publik',
      item: score.publicContactAccessibility,
    },
    {
      key: 'strategicFit',
      label: 'Kesesuaian Strategis Cuanza',
      item: score.strategicFit,
    },
  ];

  const tierLabel =
    score.totalScore >= 80
      ? 'Prioritas Sangat Tinggi'
      : score.totalScore >= 60
        ? 'Prioritas Sedang–Tinggi'
        : 'Perlu Penjajakan Awal';

  const tierColor =
    score.totalScore >= 80
      ? 'text-[#16A34A]'
      : score.totalScore >= 60
        ? 'text-[#0A192F]'
        : 'text-slate-600';

  const barColor =
    score.totalScore >= 80
      ? 'bg-[#16A34A]'
      : score.totalScore >= 60
        ? 'bg-[#FACC15]'
        : 'bg-slate-400';

  return (
    <div className="rounded-lg border border-slate-200 bg-[#F4F6F9]/70 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <Award className="w-4 h-4 text-[#0A192F]" />
          <span className="text-xs font-bold text-[#0A192F]">
            Evaluasi Skor Prospek (0–100)
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className={`text-xs font-semibold ${tierColor}`}>{tierLabel}</span>
          <span className="font-mono tabular-nums text-base font-bold text-[#0A192F]">
            {score.totalScore}/100
          </span>
        </div>
      </div>

      <div className="w-full h-2 rounded-xs bg-slate-200 overflow-hidden">
        <div
          className={`h-full ${barColor} transition-all`}
          style={{ width: `${Math.min(100, Math.max(0, score.totalScore))}%` }}
        />
      </div>

      <div className={compact ? 'space-y-2.5' : 'grid grid-cols-1 md:grid-cols-2 gap-3'}>
        {criteriaList.map(({ key, label, item }) => {
          const pct = item.maxScore > 0 ? Math.round((item.score / item.maxScore) * 100) : 0;
          return (
            <div
              key={key}
              className="rounded-md bg-white border border-slate-200 p-3 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#0A192F]">{label}</span>
                <span className="font-mono tabular-nums font-bold text-[#0A192F] shrink-0">
                  {item.score}/{item.maxScore}
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-100 rounded-xs overflow-hidden">
                <div
                  className="h-full bg-[#0A192F]"
                  style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-700 leading-relaxed">
                {item.explanation}
              </p>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                <span className="font-semibold text-slate-600">Bukti:</span> {item.evidence}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
};
