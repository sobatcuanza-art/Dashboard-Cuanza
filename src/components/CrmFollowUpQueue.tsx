import React, { useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CalendarDays,
  FileClock,
  Handshake,
  CheckCircle2,
} from 'lucide-react';
import { LOST_REASONS } from './Modals.tsx';
import type {
  FollowUpQueuesSummary,
  FollowUpRecord,
  LeadRecord,
  LostReason,
  PipelineStage,
} from '../types.ts';

interface CrmFollowUpQueueProps {
  queues: FollowUpQueuesSummary;
  onSelectLead: (leadId: string) => void;
  onRecordFollowUp: (
    leadId: string,
    payload: {
      resultSummary: string;
      nextFollowUpDate: string;
      outcome: FollowUpRecord['outcome'];
      nextStage?: PipelineStage;
      lostReason?: LostReason;
      lostReasonNotes?: string;
    }
  ) => Promise<void>;
  onOpenProposalTab: () => void;
}

const ALL_STAGES: PipelineStage[] = [
  'Baru',
  'Riset',
  'Terkualifikasi',
  'Dihubungi',
  'Pertemuan Terjadwal',
  'Proposal Terkirim',
  'Negosiasi',
  'Berhasil',
  'Tidak Lanjut',
];

function formatIDR(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}

export const CrmFollowUpQueue: React.FC<CrmFollowUpQueueProps> = ({
  queues,
  onSelectLead,
  onRecordFollowUp,
  onOpenProposalTab,
}) => {
  const [activeLead, setActiveLead] = useState<LeadRecord | null>(null);
  const [resultSummary, setResultSummary] = useState('');
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');
  const [outcome, setOutcome] = useState<FollowUpRecord['outcome']>('Positif / Lanjut');
  const [nextStage, setNextStage] = useState<'' | PipelineStage>('');
  const [lostReason, setLostReason] = useState<LostReason>('Harga');
  const [lostReasonNotes, setLostReasonNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const openRecorder = (lead: LeadRecord) => {
    setActiveLead(lead);
    setResultSummary('');
    setNextFollowUpDate('');
    setOutcome('Positif / Lanjut');
    setNextStage('');
    setLostReason('Harga');
    setLostReasonNotes('');
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLead) return;
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      await onRecordFollowUp(activeLead.id, {
        resultSummary,
        nextFollowUpDate,
        outcome,
        nextStage: nextStage || undefined,
        lostReason: nextStage === 'Tidak Lanjut' ? lostReason : undefined,
        lostReasonNotes: nextStage === 'Tidak Lanjut' ? lostReasonNotes : undefined,
      });
      setNotice(`Hasil tindak lanjut untuk ${activeLead.organization} berhasil dicatat.`);
      setActiveLead(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mencatat tindak lanjut.');
    } finally {
      setSaving(false);
    }
  };

  const renderLeadList = (
    title: string,
    subtitle: string,
    items: LeadRecord[],
    icon: React.ReactNode,
    accentClass: string
  ) => (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className={accentClass}>{icon}</span>
          <div>
            <h3 className="font-display text-sm font-bold text-[#0A192F]">{title}</h3>
            <p className="text-[11px] text-slate-500">{subtitle}</p>
          </div>
        </div>
        <span className="font-mono tabular-nums text-xs font-bold text-[#0A192F]">
          {items.length}
        </span>
      </div>

      {items.length === 0 ? (
        <div className="p-6 text-center text-xs text-slate-500">
          Tidak ada prospek pada antrean ini.
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {items.map((lead) => (
            <li
              key={lead.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-slate-50/70"
            >
              <div className="min-w-0">
                <button
                  type="button"
                  onClick={() => onSelectLead(lead.id)}
                  className="text-left text-xs font-bold text-[#0A192F] hover:underline cursor-pointer"
                >
                  {lead.organization}
                </button>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  {lead.stage} · {lead.contactName} ·{' '}
                  <span className="font-mono tabular-nums">
                    {formatIDR(lead.estimatedValue)}
                  </span>
                </p>
                <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                  Jadwal: {lead.followUpDate || 'Belum dijadwalkan'} · PIC: {lead.salesOwner}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openRecorder(lead)}
                className="px-3 py-1.5 rounded-lg bg-[#0A192F] hover:bg-[#132B54] text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-center"
              >
                Catat Hasil & Jadwal
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      {notice && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Summary Counts */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500">Terlambat</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#DC2626] mt-1">
            {queues.overdue.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500">Jatuh Tempo Hari Ini</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#D97706] mt-1">
            {queues.dueToday.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500">Minggu Ini (7 Hari)</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#0A192F] mt-1">
            {queues.dueThisWeek.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500">Pertemuan Terjadwal</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#0A192F] mt-1">
            {queues.upcomingMeetings.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 col-span-2 lg:col-span-1">
          <p className="text-[11px] font-semibold text-slate-500">Proposal Menunggu</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#0A192F] mt-1">
            {queues.awaitingProposals.length}
          </p>
        </div>
      </div>

      {/* Inline Follow-up Recorder Form */}
      {activeLead && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-[#0A192F] rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
            <div>
              <h3 className="font-display text-sm font-bold text-[#0A192F]">
                Catat Hasil Tindak Lanjut: {activeLead.organization}
              </h3>
              <p className="text-[11px] text-slate-500">
                Tahap saat ini: {activeLead.stage} · Jadwal sebelumnya:{' '}
                {activeLead.followUpDate || 'Belum ada'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveLead(null)}
              className="text-xs font-semibold text-slate-500 hover:text-[#0A192F] cursor-pointer"
            >
              Tutup
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Hasil Interaksi
              </label>
              <select
                value={outcome}
                onChange={(e) =>
                  setOutcome(e.target.value as FollowUpRecord['outcome'])
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              >
                <option value="Positif / Lanjut">Positif / Lanjut</option>
                <option value="Menunggu Respons">Menunggu Respons</option>
                <option value="Jadwal Ulang">Jadwal Ulang</option>
                <option value="Tidak Lanjut">Tidak Lanjut</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tanggal Tindak Lanjut Berikutnya
              </label>
              <input
                type="date"
                value={nextFollowUpDate}
                onChange={(e) => setNextFollowUpDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Pindah Tahap Pipeline (Opsional)
              </label>
              <select
                value={nextStage}
                onChange={(e) => setNextStage(e.target.value as '' | PipelineStage)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
              >
                <option value="">Tetap di {activeLead.stage}</option>
                {ALL_STAGES.map((st) => (
                  <option key={st} value={st}>
                    Pindah ke: {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {nextStage === 'Tidak Lanjut' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-3 rounded-lg bg-red-50 border border-red-200">
              <div>
                <label className="block text-xs font-semibold text-red-900 mb-1">
                  Alasan Tidak Lanjut (Wajib)
                </label>
                <select
                  value={lostReason}
                  onChange={(e) => setLostReason(e.target.value as LostReason)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-red-300 bg-white"
                >
                  {LOST_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-red-900 mb-1">
                  Catatan Alasan Kegagalan
                </label>
                <input
                  type="text"
                  value={lostReasonNotes}
                  onChange={(e) => setLostReasonNotes(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-red-300 bg-white"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Ringkasan Hasil Tindak Lanjut
            </label>
            <textarea
              rows={2}
              required
              minLength={3}
              value={resultSummary}
              onChange={(e) => setResultSummary(e.target.value)}
              placeholder="Catat respons klien, poin pembahasan, atau komitmen langkah selanjutnya..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0A192F]"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setActiveLead(null)}
              className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-xs font-bold text-[#0A192F] cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan Hasil Tindak Lanjut'}
            </button>
          </div>
        </form>
      )}

      {/* Queues Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {renderLeadList(
          'Tindak Lanjut Terlambat (Overdue)',
          'Jadwal tindak lanjut yang sudah melewati hari ini',
          queues.overdue,
          <AlertCircle className="w-4 h-4" />,
          'text-[#DC2626]'
        )}

        {renderLeadList(
          'Jatuh Tempo Hari Ini',
          'Perlu dihubungi atau ditinjau hari ini',
          queues.dueToday,
          <CalendarClock className="w-4 h-4" />,
          'text-[#D97706]'
        )}

        {renderLeadList(
          'Jatuh Tempo Minggu Ini (7 Hari)',
          'Agenda tindak lanjut terdekat dalam 7 hari ke depan',
          queues.dueThisWeek,
          <CalendarDays className="w-4 h-4" />,
          'text-[#0A192F]'
        )}

        {renderLeadList(
          'Pertemuan Terjadwal Mendatang',
          'Peluang pada tahap Pertemuan Terjadwal',
          queues.upcomingMeetings,
          <Handshake className="w-4 h-4" />,
          'text-[#16A34A]'
        )}
      </div>

      {/* Proposals Awaiting Response */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileClock className="w-4 h-4 text-[#0A192F]" />
            <div>
              <h3 className="font-display text-sm font-bold text-[#0A192F]">
                Proposal Menunggu Respons Klien
              </h3>
              <p className="text-[11px] text-slate-500">
                Proposal berstatus Terkirim atau Ditinjau Klien yang perlu pemantauan
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenProposalTab}
            className="text-xs font-semibold text-[#0A192F] hover:underline cursor-pointer"
          >
            Buka Pelacak Proposal
          </button>
        </div>

        {queues.awaitingProposals.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            Tidak ada proposal yang sedang menunggu respons klien.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {queues.awaitingProposals.map((p) => (
              <li
                key={p.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
              >
                <div>
                  <p className="font-bold text-[#0A192F]">{p.title}</p>
                  <p className="text-[11px] text-slate-600">
                    {p.customerName} · {p.service} · Status: {p.status}
                  </p>
                </div>
                <div className="text-left sm:text-right font-mono tabular-nums text-[11px] text-slate-600">
                  <p className="font-bold text-[#0A192F]">{formatIDR(p.value)}</p>
                  <p>
                    Diajukan: {p.submissionDate} · Berlaku s/d: {p.validUntil || '-'}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
