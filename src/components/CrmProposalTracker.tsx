import React, { useState } from 'react';
import {
  FileText,
  Plus,
  Paperclip,
  ExternalLink,
  Download,
  Trash2,
  History,
  ShieldCheck,
} from 'lucide-react';
import type { LeadRecord, ProposalRecord, ProposalStatus } from '../types.ts';

interface CrmProposalTrackerProps {
  proposals: ProposalRecord[];
  leads: LeadRecord[];
  authToken: string;
  onCreateProposal: (payload: {
    leadId?: string;
    title: string;
    customerName: string;
    service: string;
    value: number;
    submissionDate: string;
    validUntil: string;
    status: ProposalStatus;
    notes: string;
  }) => Promise<void>;
  onUpdateProposal: (
    id: string,
    payload: {
      status?: ProposalStatus;
      value?: number;
      validUntil?: string;
      notes?: string;
      historyNote?: string;
    }
  ) => Promise<void>;
  onAddAttachment: (
    proposalId: string,
    payload: {
      name: string;
      externalUrl?: string;
      mimeType?: string;
      contentBase64?: string;
      note?: string;
    }
  ) => Promise<void>;
  onDeleteProposal: (id: string) => Promise<void>;
}

const PROPOSAL_STATUSES: ProposalStatus[] = [
  'Draf',
  'Menunggu Persetujuan CEO',
  'Disetujui CEO',
  'Terkirim',
  'Ditinjau Klien',
  'Disetujui Klien',
  'Ditolak',
  'Kedaluwarsa',
];

function formatIDR(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const CrmProposalTracker: React.FC<CrmProposalTrackerProps> = ({
  proposals,
  leads,
  authToken,
  onCreateProposal,
  onUpdateProposal,
  onAddAttachment,
  onDeleteProposal,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [leadId, setLeadId] = useState('');
  const [title, setTitle] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [service, setService] = useState('Corporate Financial Wellness');
  const [value, setValue] = useState('0');
  const [submissionDate, setSubmissionDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [validUntil, setValidUntil] = useState('');
  const [status, setStatus] = useState<ProposalStatus>('Draf');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [attMode, setAttMode] = useState<'url' | 'file'>('url');
  const [attName, setAttName] = useState('');
  const [attUrl, setAttUrl] = useState('');
  const [attFile, setAttFile] = useState<File | null>(null);
  const [attNote, setAttNote] = useState('');
  const [attUploading, setAttUploading] = useState(false);
  const [historyNote, setHistoryNote] = useState('');

  const handleSelectLead = (selectedId: string) => {
    setLeadId(selectedId);
    const match = leads.find((l) => l.id === selectedId);
    if (match) {
      setCustomerName(match.organization);
      if (match.recommendedSolution) setService(match.recommendedSolution);
      if (match.estimatedValue > 0) setValue(String(match.estimatedValue));
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onCreateProposal({
        leadId: leadId || undefined,
        title,
        customerName,
        service,
        value: Number(value) || 0,
        submissionDate,
        validUntil,
        status,
        notes,
      });
      setTitle('');
      setCustomerName('');
      setLeadId('');
      setValue('0');
      setNotes('');
      setShowForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat proposal.');
    } finally {
      setSaving(false);
    }
  };

  const handleAttach = async (e: React.FormEvent, proposalId: string) => {
    e.preventDefault();
    setError(null);
    setAttUploading(true);
    try {
      if (attMode === 'url') {
        await onAddAttachment(proposalId, {
          name: attName || 'Dokumen Proposal',
          externalUrl: attUrl,
          note: attNote,
        });
      } else {
        if (!attFile) {
          throw new Error('Pilih berkas PDF, DOCX, XLSX, atau TXT terlebih dahulu.');
        }
        if (attFile.size > 500 * 1024) {
          throw new Error('Ukuran berkas maksimal 500 KB.');
        }
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const res = String(reader.result || '');
            const commaIdx = res.indexOf(',');
            resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
          };
          reader.onerror = () => reject(new Error('Gagal membaca berkas.'));
          reader.readAsDataURL(attFile);
        });
        await onAddAttachment(proposalId, {
          name: attName || attFile.name,
          mimeType: attFile.type || 'application/pdf',
          contentBase64: base64,
          note: attNote,
        });
      }
      setAttName('');
      setAttUrl('');
      setAttFile(null);
      setAttNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambahkan lampiran.');
    } finally {
      setAttUploading(false);
    }
  };

  const handleDownloadFile = async (proposalId: string, attId: string, filename: string) => {
    try {
      const res = await fetch(
        `/api/proposals/${encodeURIComponent(proposalId)}/attachments/${encodeURIComponent(attId)}`,
        {
          headers: { Authorization: `Bearer ${authToken}` },
        }
      );
      if (!res.ok) throw new Error('Gagal mengunduh berkas lampiran.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunduh berkas.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-[#0A192F] flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#0A192F]" />
            <span>Pelacak Proposal Penawaran & Lampiran Dokumen</span>
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Pantau pengajuan, masa berlaku, riwayat perubahan status, lampiran dokumen, serta
            persetujuan final CEO Ade sebelum pengiriman manual ke klien.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-xs font-bold text-[#0A192F] cursor-pointer whitespace-nowrap shrink-0 self-start"
        >
          <Plus className="w-4 h-4" />
          <span>{showForm ? 'Tutup Formulir' : 'Catat Proposal Baru'}</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <h3 className="text-xs font-bold text-[#0A192F]">Buat Catatan Proposal Baru</h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Hubungkan ke Prospek CRM (Opsional)
              </label>
              <select
                value={leadId}
                onChange={(e) => handleSelectLead(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
              >
                <option value="">-- Pilih Prospek atau Isi Manual --</option>
                {leads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.organization} ({l.stage})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Judul Proposal
              </label>
              <input
                type="text"
                required
                minLength={3}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Proposal Program Wellness Karyawan Q2"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Pelanggan / Organisasi
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="PT / Instansi / Komunitas"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Layanan / Solusi Cuanza
              </label>
              <input
                type="text"
                required
                value={service}
                onChange={(e) => setService(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nilai Penawaran (IDR)
              </label>
              <input
                type="number"
                min={0}
                step={100000}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Status Proposal
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ProposalStatus)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
              >
                {PROPOSAL_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tanggal Pengajuan
              </label>
              <input
                type="date"
                value={submissionDate}
                onChange={(e) => setSubmissionDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Berlaku Hingga
              </label>
              <input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Catatan Proposal
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ringkasan ruang lingkup / syarat..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-[#0A192F] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan Proposal'}
            </button>
          </div>
        </form>
      )}

      {proposals.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-sm font-semibold text-[#0A192F]">Belum Ada Proposal Tercatat</p>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Catat proposal penawaran untuk melacak status persetujuan CEO Ade, masa berlaku,
            lampiran dokumen, serta respons klien.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {proposals.map((prop) => {
            const isOpen = expandedId === prop.id;
            return (
              <article
                key={prop.id}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
              >
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-sm font-bold text-[#0A192F]">
                        {prop.title}
                      </h3>
                      <span className="text-[11px] font-semibold text-slate-500">
                        · {prop.customerName} · {prop.service}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-1">
                      Pengajuan: {prop.submissionDate} · Berlaku s/d: {prop.validUntil || '-'} ·{' '}
                      {prop.attachments.length} lampiran · {prop.history.length} riwayat
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono tabular-nums text-sm font-bold text-[#0A192F]">
                      {formatIDR(prop.value)}
                    </span>

                    <select
                      aria-label={`Ubah status proposal ${prop.title}`}
                      value={prop.status}
                      onChange={(e) =>
                        onUpdateProposal(prop.id, {
                          status: e.target.value as ProposalStatus,
                        })
                      }
                      className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-semibold text-[#0A192F]"
                    >
                      {PROPOSAL_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>

                    {prop.status !== 'Disetujui CEO' &&
                      prop.status !== 'Terkirim' &&
                      prop.status !== 'Disetujui Klien' && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateProposal(prop.id, {
                              status: 'Disetujui CEO',
                              historyNote: 'Disetujui oleh CEO Ade untuk dikirim manual ke klien.',
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#16A34A] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Setujui CEO</span>
                        </button>
                      )}

                    <button
                      type="button"
                      onClick={() => setExpandedId(isOpen ? null : prop.id)}
                      className="px-3 py-1.5 rounded-md border border-slate-200 text-xs font-semibold text-[#0A192F] hover:bg-slate-50 cursor-pointer"
                    >
                      {isOpen ? 'Tutup Detail' : 'Lampiran & Riwayat'}
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteProposal(prop.id)}
                      aria-label={`Hapus proposal ${prop.title}`}
                      className="p-1.5 rounded-md text-slate-400 hover:text-[#DC2626] hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {prop.notes && (
                  <p className="text-xs text-slate-600 border-t border-slate-100 pt-2">
                    {prop.notes}
                  </p>
                )}

                {isOpen && (
                  <div className="border-t border-slate-200 pt-4 grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Attachments */}
                    <div className="space-y-3">
                      <h4 className="text-xs font-bold text-[#0A192F] flex items-center gap-1.5">
                        <Paperclip className="w-3.5 h-3.5" />
                        <span>Lampiran Dokumen ({prop.attachments.length})</span>
                      </h4>

                      {prop.attachments.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          Belum ada dokumen terlampir.
                        </p>
                      ) : (
                        <ul className="space-y-2 text-xs">
                          {prop.attachments.map((att) => (
                            <li
                              key={att.id}
                              className="p-2.5 rounded-lg border border-slate-200 bg-[#F4F6F9] flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-[#0A192F] truncate">
                                  {att.name}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  {att.externalUrl
                                    ? 'Tautan Eksternal'
                                    : `${Math.max(1, Math.round(att.sizeBytes / 1024))} KB`}{' '}
                                  · {formatDateTime(att.uploadedAt)}
                                  {att.note ? ` · ${att.note}` : ''}
                                </p>
                              </div>
                              {isSafeHttpUrl(att.externalUrl) ? (
                                <a
                                  href={att.externalUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-slate-200 text-[11px] font-semibold text-[#0A192F]"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  <span>Buka</span>
                                </a>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDownloadFile(prop.id, att.id, att.name)
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-slate-200 text-[11px] font-semibold text-[#0A192F] cursor-pointer"
                                >
                                  <Download className="w-3 h-3" />
                                  <span>Unduh</span>
                                </button>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}

                      <form
                        onSubmit={(e) => handleAttach(e, prop.id)}
                        className="p-3 rounded-lg border border-slate-200 space-y-2.5 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setAttMode('url')}
                            className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                              attMode === 'url'
                                ? 'bg-[#0A192F] text-[#FACC15]'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            Tautan Dokumen (URL)
                          </button>
                          <button
                            type="button"
                            onClick={() => setAttMode('file')}
                            className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                              attMode === 'file'
                                ? 'bg-[#0A192F] text-[#FACC15]'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            Unggah Berkas (Maks 500 KB)
                          </button>
                        </div>

                        <input
                          type="text"
                          required
                          value={attName}
                          onChange={(e) => setAttName(e.target.value)}
                          placeholder="Nama dokumen (mis. Proposal_Cuanza_v1.pdf)"
                          className="w-full px-2.5 py-1.5 rounded border border-slate-300"
                        />

                        {attMode === 'url' ? (
                          <input
                            type="url"
                            required
                            value={attUrl}
                            onChange={(e) => setAttUrl(e.target.value)}
                            placeholder="https://drive.google.com/..."
                            className="w-full px-2.5 py-1.5 rounded border border-slate-300"
                          />
                        ) : (
                          <input
                            type="file"
                            accept=".pdf,.doc,.docx,.xlsx,.txt"
                            onChange={(e) => setAttFile(e.target.files?.[0] || null)}
                            className="w-full text-[11px]"
                          />
                        )}

                        <input
                          type="text"
                          value={attNote}
                          onChange={(e) => setAttNote(e.target.value)}
                          placeholder="Catatan versi lampiran (opsional)"
                          className="w-full px-2.5 py-1.5 rounded border border-slate-300"
                        />

                        <button
                          type="submit"
                          disabled={attUploading}
                          className="px-3 py-1.5 rounded bg-[#0A192F] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                        >
                          {attUploading ? 'Mengunggah...' : 'Tambah Lampiran'}
                        </button>
                      </form>
                    </div>

                    {/* History */}
                    <div className="space-y-3">
                      <h4 className="text-xs font-bold text-[#0A192F] flex items-center gap-1.5">
                        <History className="w-3.5 h-3.5" />
                        <span>Riwayat Proposal ({prop.history.length})</span>
                      </h4>

                      <ul className="divide-y divide-slate-100 text-xs max-h-56 overflow-y-auto">
                        {prop.history.map((h) => (
                          <li key={h.id} className="py-2 space-y-0.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-[#0A192F]">{h.status}</span>
                              <span className="font-mono tabular-nums text-[11px] text-slate-400">
                                {formatDateTime(h.timestamp)}
                              </span>
                            </div>
                            <p className="text-slate-600">{h.note}</p>
                          </li>
                        ))}
                      </ul>

                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={historyNote}
                          onChange={(e) => setHistoryNote(e.target.value)}
                          placeholder="Tambah catatan riwayat negosiasi/revisi..."
                          className="flex-1 px-2.5 py-1.5 text-xs rounded border border-slate-300"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            if (!historyNote.trim()) return;
                            await onUpdateProposal(prop.id, { historyNote });
                            setHistoryNote('');
                          }}
                          className="px-3 py-1.5 rounded bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#0A192F] cursor-pointer"
                        >
                          Catat
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
