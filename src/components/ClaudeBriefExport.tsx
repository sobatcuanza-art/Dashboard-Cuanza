import React, { useState } from 'react';
import {
  Copy,
  Download,
  Check,
  ShieldCheck,
  FileText,
  CheckCircle2,
  Clock,
  RotateCcw,
} from 'lucide-react';
import type { CeoApprovalStatus, ClaudeMarketingBrief } from '../types.ts';

interface CeoApprovalBarProps {
  status: CeoApprovalStatus;
  ceoNote: string;
  approvedAt?: string;
  onUpdateApproval: (status: CeoApprovalStatus, note: string) => Promise<void>;
}

export const CeoApprovalBar: React.FC<CeoApprovalBarProps> = ({
  status,
  ceoNote,
  approvedAt,
  onUpdateApproval,
}) => {
  const [noteInput, setNoteInput] = useState(ceoNote);
  const [saving, setSaving] = useState(false);

  const handleDecision = async (nextStatus: CeoApprovalStatus) => {
    setSaving(true);
    try {
      await onUpdateApproval(nextStatus, noteInput);
    } finally {
      setSaving(false);
    }
  };

  const statusColor =
    status === 'Disetujui CEO'
      ? 'text-[#16A34A]'
      : status === 'Perlu Revisi'
        ? 'text-[#DC2626]'
        : 'text-[#D97706]';

  return (
    <div className="p-4 rounded-xl bg-[#F4F6F9] border border-slate-200 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <ShieldCheck className="w-4 h-4 text-[#0A192F] shrink-0" />
          <span className="font-bold text-[#0A192F]">Kendali Persetujuan CEO Ade:</span>
          <span className={`font-semibold inline-flex items-center gap-1 ${statusColor}`}>
            {status === 'Disetujui CEO' ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : status === 'Perlu Revisi' ? (
              <RotateCcw className="w-3.5 h-3.5" />
            ) : (
              <Clock className="w-3.5 h-3.5" />
            )}
            <span>{status}</span>
          </span>
        </div>

        {approvedAt && status === 'Disetujui CEO' && (
          <span className="text-[11px] font-mono tabular-nums text-slate-500">
            Disetujui: {new Date(approvedAt).toLocaleDateString('id-ID')}
          </span>
        )}
      </div>

      <p className="text-xs text-slate-600">
        Sistem tidak pernah menghubungi prospek, mengirim email, atau mempublikasikan materi
        tanpa persetujuan eksplisit CEO Ade.
      </p>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="text"
          value={noteInput}
          onChange={(e) => setNoteInput(e.target.value)}
          placeholder="Catatan atau arahan revisi CEO Ade (opsional)..."
          className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
        />
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={saving}
            onClick={() => handleDecision('Perlu Revisi')}
            className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            Minta Revisi
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleDecision('Disetujui CEO')}
            className="px-3.5 py-2 rounded-lg bg-[#0A192F] hover:bg-[#132B54] text-xs font-semibold text-[#FACC15] cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {saving ? 'Menyimpan...' : 'Setujui Rekomendasi'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface ClaudeBriefExportProps {
  brief: ClaudeMarketingBrief;
  approvalStatus: CeoApprovalStatus;
}

export function formatBriefAsMarkdown(
  brief: ClaudeMarketingBrief,
  approvalStatus: CeoApprovalStatus
): string {
  const lines = [
    `# MARKETING BRIEF UNTUK SOCIAL MEDIA MANAGER (CLAUDE)`,
    `Sumber Strategi: Chief Marketing Officer (Gemini) — Cuanza Indonesia`,
    `Status Persetujuan CEO Ade: ${approvalStatus}`,
    ``,
    `## Judul Brief`,
    brief.briefTitle,
    ``,
    `## Target Audiens`,
    brief.targetAudience,
    ``,
    `## Masalah Keuangan Pelanggan`,
    brief.financialProblem,
    ``,
    `## Hasil Finansial yang Diinginkan (Desired Outcome)`,
    brief.desiredOutcome,
    ``,
    `## Proposisi Nilai Solusi Cuanza`,
    brief.valueProposition,
    ``,
    `## Pesan Kunci Strategis`,
    ...brief.keyStrategicMessages.map((msg) => `- ${msg}`),
    ``,
    `## Layanan / Solusi Cuanza yang Relevan`,
    ...brief.recommendedServices.map((svc) => `- ${svc}`),
    ``,
    `## Batasan Eksekusi & Tata Kelola`,
    brief.executionBoundary,
  ];
  return lines.join('\n');
}

export const ClaudeBriefExport: React.FC<ClaudeBriefExportProps> = ({
  brief,
  approvalStatus,
}) => {
  const [copied, setCopied] = useState(false);

  const markdown = formatBriefAsMarkdown(brief, approvalStatus);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard blocked fallback ignored cleanly
    }
  };

  const handleDownload = () => {
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    const safeSlug = brief.briefTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
    anchor.href = url;
    anchor.download = `brief-claude-${safeSlug || 'cuanza'}.md`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-5 rounded-xl border border-slate-200 bg-[#0A192F] text-white space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-white/10">
        <div className="flex items-start gap-2.5">
          <FileText className="w-4 h-4 text-[#FACC15] shrink-0 mt-0.5" />
          <div>
            <h3 className="font-display text-sm font-bold text-white">
              Ekspor Marketing Brief untuk Claude (Social Media Manager)
            </h3>
            <p className="text-xs text-slate-300 mt-0.5">
              Brief strategis siap pakai agar Claude memproduksi konten tanpa duplikasi peran CMO.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#FACC15]" />
                <span>Tersalin</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Salin Brief</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-xs font-semibold text-[#0A192F] cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Unduh .md</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div>
          <p className="text-slate-400 font-medium">Judul Brief</p>
          <p className="mt-1 font-semibold text-white">{brief.briefTitle}</p>
        </div>
        <div>
          <p className="text-slate-400 font-medium">Target Audiens</p>
          <p className="mt-1 text-slate-200">{brief.targetAudience}</p>
        </div>
        <div>
          <p className="text-slate-400 font-medium">Masalah Keuangan</p>
          <p className="mt-1 text-slate-200">{brief.financialProblem}</p>
        </div>
        <div>
          <p className="text-slate-400 font-medium">Hasil Finansial yang Diinginkan</p>
          <p className="mt-1 text-slate-200">{brief.desiredOutcome}</p>
        </div>
      </div>

      <div className="text-xs">
        <p className="text-slate-400 font-medium">Proposisi Nilai Solusi Cuanza</p>
        <p className="mt-1 text-slate-200">{brief.valueProposition}</p>
      </div>

      {brief.keyStrategicMessages.length > 0 && (
        <div className="text-xs">
          <p className="text-slate-400 font-medium mb-1.5">Pesan Kunci Strategis</p>
          <ul className="space-y-1 text-slate-200">
            {brief.keyStrategicMessages.map((msg, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="text-[#FACC15] font-mono">—</span>
                <span>{msg}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-[11px] text-slate-300 pt-2 border-t border-white/10">
        {brief.executionBoundary}
      </p>
    </div>
  );
};
