import { jsPDF } from 'jspdf';
import type {
  BiComputedMetrics,
  ExecutiveReviewRecord,
  ManagementReportRecord,
} from '../types.ts';

function sanitizeCsvCell(value: unknown): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  const safeFormula = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safeFormula.replace(/"/g, '""')}"`;
}

function formatIDR(value: number): string {
  return `Rp ${Math.round(value).toLocaleString('id-ID')}`;
}

function formatDate(iso: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

function pdfSafeText(text: string): string {
  return String(text ?? '')
    .replace(/→/g, '->')
    .replace(/·/g, '-')
    .replace(/—/g, '-')
    .replace(/–/g, '-')
    .replace(/•/g, '-');
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function exportBiMetricsToExcelCsv(
  metrics: BiComputedMetrics,
  reportTitle = 'Laporan Performa Pemasaran & Business Intelligence Cuanza',
  narrative?: {
    executiveSummary?: string;
    challenges?: string[];
    recommendations?: string[];
    nextPeriodActions?: string[];
  }
): void {
  const rows: unknown[][] = [];

  rows.push(['CUANZA CMO - BUSINESS INTELLIGENCE & LAPORAN MANAJEMEN']);
  rows.push(['Judul Laporan', reportTitle]);
  rows.push(['Periode Pelaporan', metrics.periodLabel]);
  rows.push(['Pembaruan Data Terakhir', formatDate(metrics.lastUpdatedAt)]);
  rows.push([]);

  if (narrative?.executiveSummary) {
    rows.push(['RINGKASAN EKSEKUTIF']);
    rows.push([narrative.executiveSummary]);
    rows.push([]);
  }

  rows.push(['INDIKATOR KINERJA UTAMA (KPI AKTUAL)']);
  rows.push(['Metrik', 'Nilai']);
  rows.push(['Total Prospek', metrics.executiveKpis.totalLeads]);
  rows.push(['Prospek Baru / Riset', metrics.executiveKpis.newLeads]);
  rows.push(['Prospek Terkualifikasi', metrics.executiveKpis.qualifiedLeads]);
  rows.push(['Pertemuan Terjadwal / Tercapai', metrics.executiveKpis.meetingsCount]);
  rows.push(['Proposal Terkirim / Aktif', metrics.executiveKpis.proposalsCount]);
  rows.push(['Deal Berhasil (Won)', metrics.executiveKpis.wonDeals]);
  rows.push(['Deal Tidak Lanjut (Lost)', metrics.executiveKpis.lostDeals]);
  rows.push(['Tingkat Kualifikasi (%)', metrics.executiveKpis.qualificationRatePercent]);
  rows.push(['Tingkat Closing Keseluruhan (%)', metrics.executiveKpis.overallClosingRatePercent]);
  rows.push([]);

  rows.push(['PEMISAHAN PENDAPATAN & PROYEKSI (TIDAK MENCAMPUR PIPELINE KE PENDAPATAN TERTAGIH)']);
  rows.push(['Kategori Keuangan', 'Nilai (IDR)']);
  rows.push(['Pendapatan Tertagih (Kas Masuk Aktual)', metrics.revenue.collectedRevenue]);
  rows.push(['Pendapatan Terkontrak (Deal Won)', metrics.revenue.contractedRevenue]);
  rows.push(['Nilai Proposal Aktif', metrics.revenue.proposalValue]);
  rows.push(['Weighted Pipeline', metrics.revenue.weightedPipeline]);
  rows.push(['Proyeksi Total (Terkontrak + Weighted)', metrics.revenue.forecastTotal]);
  rows.push([]);

  rows.push(['FUNNEL PROSPEK & TINGKAT KONVERSI']);
  rows.push([
    'Tahap',
    'Jumlah Saat Ini',
    'Kumulatif Mencapai Tahap',
    'Konversi dari Tahap Sebelumnya (%)',
    'Drop-Off (Jumlah)',
    'Drop-Off (%)',
    'Rekomendasi Perbaikan',
  ]);
  for (const step of metrics.funnel.steps) {
    rows.push([
      step.stage,
      step.currentCount,
      step.cumulativeReached,
      step.conversionFromPrevPercent,
      step.dropOffCount,
      step.dropOffPercent,
      step.improvementHint,
    ]);
  }
  rows.push([]);

  rows.push(['ANALISIS KANAL AKUISISI']);
  rows.push([
    'Kanal',
    'Prospek',
    'Terkualifikasi',
    'Pertemuan',
    'Deal Berhasil',
    'Pendapatan Terkontrak (IDR)',
    'Pendapatan Tertagih (IDR)',
    'Rasio Kualifikasi (%)',
    'Rasio Closing (%)',
  ]);
  for (const ch of metrics.channels) {
    rows.push([
      ch.channel,
      ch.leads,
      ch.qualifiedLeads,
      ch.meetings,
      ch.wonDeals,
      ch.contractedRevenue,
      ch.collectedRevenue,
      ch.qualificationRatePercent,
      ch.closingRatePercent,
    ]);
  }
  rows.push([]);

  rows.push(['PERFORMA KAMPANYE']);
  rows.push([
    'Kampanye',
    'Kanal',
    'Produk',
    'Status',
    'Anggaran (IDR)',
    'Biaya Aktual (IDR)',
    'Prospek',
    'Terkualifikasi',
    'Deal Berhasil',
    'Pendapatan Terkontrak (IDR)',
    'CPL (IDR)',
    'CPQL (IDR)',
    'CAC (IDR)',
    'ROI (%)',
    'Catatan Data',
  ]);
  for (const c of metrics.campaigns) {
    rows.push([
      c.campaign.name,
      c.campaign.channel,
      c.campaign.product,
      c.campaign.status,
      c.campaign.budget,
      c.campaign.actualSpend ?? 'Belum diisi',
      c.leads,
      c.qualifiedLeads,
      c.wonDeals,
      c.contractedRevenue,
      c.cpl ?? 'Data tidak memadai',
      c.cpql ?? 'Data tidak memadai',
      c.cac ?? 'Data tidak memadai',
      c.roiPercent ?? 'Data tidak memadai',
      c.dataNote,
    ]);
  }
  rows.push([]);

  rows.push(['PERBANDINGAN B2B VS B2C']);
  rows.push([
    'Segmen',
    'Prospek',
    'Terkualifikasi',
    'Pertemuan',
    'Proposal',
    'Deal Berhasil',
    'Closing Rate (%)',
    'Rata-rata Nilai Deal (IDR)',
    'Rata-rata Siklus (Hari)',
    'Pendapatan Terkontrak (IDR)',
    'Pendapatan Tertagih (IDR)',
    'Weighted Pipeline (IDR)',
  ]);
  for (const seg of [metrics.b2bVsB2c.b2b, metrics.b2bVsB2c.b2c]) {
    rows.push([
      seg.segment,
      seg.leads,
      seg.qualifiedLeads,
      seg.meetings,
      seg.proposals,
      seg.wonDeals,
      seg.closingRatePercent,
      seg.averageDealValue,
      seg.averageSalesCycleDays ?? 'Belum memadai',
      seg.contractedRevenue,
      seg.collectedRevenue,
      seg.weightedPipeline,
    ]);
  }
  rows.push([]);

  rows.push(['EFEKTIVITAS KEMITRAAN & BAGI HASIL']);
  rows.push([
    'Nama Mitra',
    'Prospek',
    'Terkualifikasi',
    'Pertemuan',
    'Deal Berhasil',
    'Pendapatan Terkontrak (IDR)',
    'Pendapatan Tertagih (IDR)',
    'Kewajiban Bagi Hasil (IDR)',
    'Kontribusi Bersih (IDR)',
    'Efektivitas (%)',
  ]);
  for (const p of metrics.partnerships) {
    rows.push([
      p.partnerName,
      p.leads,
      p.qualifiedLeads,
      p.meetings,
      p.wonDeals,
      p.contractedRevenue,
      p.collectedRevenue,
      p.revenueShareObligation,
      p.netContribution,
      p.effectivenessPercent,
    ]);
  }

  if (narrative?.challenges?.length || narrative?.recommendations?.length) {
    rows.push([]);
    rows.push(['TANTANGAN, REKOMENDASI & RENCANA AKSI']);
    for (const ch of narrative.challenges ?? []) {
      rows.push(['Tantangan', ch]);
    }
    for (const rec of narrative.recommendations ?? []) {
      rows.push(['Rekomendasi', rec]);
    }
    for (const act of narrative.nextPeriodActions ?? []) {
      rows.push(['Aksi Periode Berikutnya', act]);
    }
  }

  const csv =
    '\uFEFF' +
    rows.map((r) => r.map(sanitizeCsvCell).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const dateStamp = new Date().toISOString().slice(0, 10);
  triggerBlobDownload(blob, `cuanza-bi-laporan-${dateStamp}.csv`);
}

export function exportManagementReportToExcelCsv(report: ManagementReportRecord): void {
  exportBiMetricsToExcelCsv(report.snapshot, report.title, {
    executiveSummary: report.executiveSummary,
    challenges: report.challenges,
    recommendations: report.recommendations,
    nextPeriodActions: report.nextPeriodActions,
  });
}

export function exportBiMetricsToPdf(
  metrics: BiComputedMetrics,
  title = 'Laporan Performa Pemasaran & Business Intelligence',
  narrative?: {
    reportType?: string;
    approvalStatus?: string;
    executiveSummary?: string;
    challenges?: string[];
    recommendations?: string[];
    nextPeriodActions?: string[];
  }
): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const maxWidth = pageWidth - margin * 2;
  let y = 18;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 16) {
      doc.addPage();
      y = 18;
    }
  };

  const addSectionTitle = (label: string) => {
    ensureSpace(12);
    y += 3;
    doc.setFillColor(10, 25, 47);
    doc.rect(margin, y - 4, maxWidth, 7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(250, 204, 21);
    doc.text(pdfSafeText(label), margin + 2.5, y + 0.8);
    y += 7;
    doc.setTextColor(15, 23, 42);
  };

  const addParagraph = (text: string, fontSize = 9.5, isBold = false) => {
    doc.setFont('helvetica', isBold ? 'bold' : 'normal');
    doc.setFontSize(fontSize);
    const lines = doc.splitTextToSize(pdfSafeText(text), maxWidth) as string[];
    ensureSpace(lines.length * 4.5 + 2);
    doc.text(lines, margin, y);
    y += lines.length * 4.5 + 1.5;
  };

  // Header Banner
  doc.setFillColor(10, 25, 47);
  doc.rect(0, 0, pageWidth, 28, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(250, 204, 21);
  doc.text('CUANZA CMO - BUSINESS INTELLIGENCE', margin, 11);
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  doc.text(pdfSafeText(title).slice(0, 88), margin, 18);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(
    pdfSafeText(
      `Periode: ${metrics.periodLabel} | Data Terakhir: ${formatDate(metrics.lastUpdatedAt)}`
    ),
    margin,
    24
  );

  y = 35;
  doc.setTextColor(15, 23, 42);

  if (narrative?.reportType || narrative?.approvalStatus) {
    addParagraph(
      `Jenis Laporan: ${narrative.reportType || 'Eksekutif'} | Status Persetujuan: ${narrative.approvalStatus || 'Snapshot Live'}`,
      9,
      true
    );
  }

  if (metrics.dataSufficiencyWarnings.length > 0) {
    addSectionTitle('CATATAN KECUKUPAN DATA');
    for (const w of metrics.dataSufficiencyWarnings) {
      addParagraph(`- ${w}`, 9);
    }
  }

  if (narrative?.executiveSummary) {
    addSectionTitle('RINGKASAN EKSEKUTIF');
    addParagraph(narrative.executiveSummary, 9.5);
  }

  addSectionTitle('RINGKASAN KPI & PEMISAHAN PENDAPATAN AKTUAL VS PIPELINE');
  const k = metrics.executiveKpis;
  addParagraph(
    `Total Prospek: ${k.totalLeads} | Baru/Riset: ${k.newLeads} | Terkualifikasi: ${k.qualifiedLeads} (${k.qualificationRatePercent}%) | Pertemuan: ${k.meetingsCount} | Proposal: ${k.proposalsCount}`,
    9
  );
  addParagraph(
    `Deal Berhasil (Won): ${k.wonDeals} (${k.overallClosingRatePercent}%) | Tidak Lanjut (Lost): ${k.lostDeals}`,
    9
  );
  addParagraph(
    `Pendapatan Tertagih (Kas Masuk): ${formatIDR(k.collectedRevenue)} | Pendapatan Terkontrak (Won): ${formatIDR(k.contractedRevenue)}`,
    9.5,
    true
  );
  addParagraph(
    `Nilai Proposal Aktif: ${formatIDR(k.proposalValue)} | Weighted Pipeline: ${formatIDR(k.weightedPipeline)} | Proyeksi Total: ${formatIDR(k.forecastTotal)}`,
    9
  );

  addSectionTitle('FUNNEL PROSPEK & DROP-OFF');
  addParagraph(
    `Drop-Off Terbesar: ${metrics.funnel.biggestDropOffLabel} (${metrics.funnel.biggestDropOffPercent}%)`,
    9,
    true
  );
  for (const step of metrics.funnel.steps) {
    addParagraph(
      `- ${step.stage}: Saat ini ${step.currentCount} | Kumulatif ${step.cumulativeReached} | Konversi ${step.conversionFromPrevPercent}% | Drop-off ${step.dropOffPercent}%`,
      8.5
    );
  }

  addSectionTitle('PERFORMA KANAL & B2B VS B2C');
  const activeChannels = metrics.channels.filter((c) => c.leads > 0);
  if (activeChannels.length === 0) {
    addParagraph('Belum ada kanal dengan prospek tercatat pada periode ini.', 9);
  } else {
    for (const ch of activeChannels) {
      addParagraph(
        `- ${ch.channel}: ${ch.leads} prospek, ${ch.qualifiedLeads} terkualifikasi, ${ch.wonDeals} won, Terkontrak ${formatIDR(ch.contractedRevenue)}, Tertagih ${formatIDR(ch.collectedRevenue)} (Closing ${ch.closingRatePercent}%)`,
        8.5
      );
    }
  }
  const { b2b, b2c, allocationRecommendation } = metrics.b2bVsB2c;
  addParagraph(
    `B2B: ${b2b.leads} prospek, ${b2b.wonDeals} won (${b2b.closingRatePercent}%), Avg Deal ${formatIDR(b2b.averageDealValue)}, Terkontrak ${formatIDR(b2b.contractedRevenue)}`,
    8.5
  );
  addParagraph(
    `B2C: ${b2c.leads} prospek, ${b2c.wonDeals} won (${b2c.closingRatePercent}%), Avg Deal ${formatIDR(b2c.averageDealValue)}, Terkontrak ${formatIDR(b2c.contractedRevenue)}`,
    8.5
  );
  addParagraph(`Rekomendasi Alokasi: ${allocationRecommendation}`, 8.5);

  if (metrics.partnerships.length > 0) {
    addSectionTitle('KONTRIBUSI KEMITRAAN');
    for (const p of metrics.partnerships) {
      addParagraph(
        `- ${p.partnerName}: ${p.leads} prospek, ${p.wonDeals} won, Terkontrak ${formatIDR(p.contractedRevenue)}, Bagi Hasil ${formatIDR(p.revenueShareObligation)}, Net ${formatIDR(p.netContribution)}`,
        8.5
      );
    }
  }

  if (narrative?.challenges?.length) {
    addSectionTitle('TANTANGAN UTAMA');
    for (const item of narrative.challenges) {
      addParagraph(`- ${item}`, 9);
    }
  }
  if (narrative?.recommendations?.length) {
    addSectionTitle('REKOMENDASI STRATEGIS');
    for (const item of narrative.recommendations) {
      addParagraph(`- ${item}`, 9);
    }
  }
  if (narrative?.nextPeriodActions?.length) {
    addSectionTitle('RENCANA AKSI PERIODE BERIKUTNYA');
    for (const item of narrative.nextPeriodActions) {
      addParagraph(`- ${item}`, 9);
    }
  }

  const dateStamp = new Date().toISOString().slice(0, 10);
  doc.save(`cuanza-laporan-bi-${dateStamp}.pdf`);
}

export function exportManagementReportToPdf(report: ManagementReportRecord): void {
  exportBiMetricsToPdf(report.snapshot, report.title, {
    reportType: report.reportType,
    approvalStatus: report.approvalStatus,
    executiveSummary: report.executiveSummary,
    challenges: report.challenges,
    recommendations: report.recommendations,
    nextPeriodActions: report.nextPeriodActions,
  });
}

export function exportExecutiveReviewToExcelCsv(
  review: ExecutiveReviewRecord
): void {
  const rows: unknown[][] = [];
  const s = review.snapshotSummary;

  rows.push(['CUANZA CMO - TINJAUAN EKSEKUTIF & LAPORAN BERKALA']);
  rows.push(['Judul Laporan', review.title]);
  rows.push(['Jenis Periode', review.cadence]);
  rows.push(['Periode Pelaporan', review.periodLabel]);
  rows.push(['Rentang Tanggal', `${review.periodStart} s/d ${review.periodEnd}`]);
  rows.push(['Tanggal Dibuat', formatDate(review.generatedAt)]);
  rows.push(['Mode Pembuatan', review.generationMode]);
  rows.push(['Status Persetujuan CEO', review.approvalStatus]);
  rows.push([]);

  rows.push(['DATA AKTUAL TERVERIFIKASI']);
  rows.push(['Metrik', 'Nilai']);
  rows.push(['Total Prospek', s.totalLeads]);
  rows.push(['Prospek Terkualifikasi', s.qualifiedLeads]);
  rows.push(['Peluang Aktif', s.activeOpportunities]);
  rows.push(['Pertemuan Tercatat', s.meetingsCount]);
  rows.push(['Proposal Aktif', s.proposalsCount]);
  rows.push(['Deal Berhasil (Won)', s.wonDeals]);
  rows.push(['Deal Tidak Lanjut (Lost)', s.lostDeals]);
  rows.push(['Follow-Up Terlambat', s.overdueFollowUps]);
  rows.push(['Pendapatan Terkontrak (IDR)', s.actualRevenue]);
  rows.push(['Pendapatan Tertagih (IDR)', s.collectedRevenue]);
  rows.push(['Weighted Pipeline (IDR)', s.weightedPipeline]);
  rows.push(['Kemitraan Baru / Riset', s.partnershipNew]);
  rows.push(['Kemitraan Negosiasi / Proposal', s.partnershipNegotiation]);
  rows.push(['Kemitraan Ditandatangani', s.partnershipSigned]);
  rows.push(['Prospek dari Mitra', s.partnerGeneratedLeads]);
  rows.push(['Kampanye Aktif', s.activeCampaigns]);
  rows.push(['Jangkauan Sosial (Claude Import)', s.socialReach]);
  rows.push(['Prospek Sosial (Claude Import)', s.socialLeads]);
  rows.push([]);

  rows.push(['INDIKATOR KESEHATAN BISNIS']);
  rows.push(['Dimensi', 'Status', 'Nilai Metrik', 'Aturan Ambang Batas', 'Bukti']);
  for (const h of review.healthIndicatorsSnapshot) {
    rows.push([h.label, h.status, h.metricValue, h.thresholdRule, h.evidence]);
  }
  rows.push([]);

  rows.push(['RINGKASAN EKSEKUTIF AI']);
  rows.push(['Kondisi Bisnis', review.executiveSummary.businessCondition]);
  rows.push(['Progres Pendapatan', review.executiveSummary.revenueProgress]);
  for (const ach of review.executiveSummary.achievements) {
    rows.push(['Pencapaian', ach]);
  }
  for (const ch of review.executiveSummary.challenges) {
    rows.push(['Tantangan', ch]);
  }
  rows.push([]);

  rows.push(['ANALISIS PERFORMA']);
  rows.push(['Performa Pemasaran', review.marketingPerformanceSummary]);
  rows.push(['Performa Penjualan', review.salesPerformanceSummary]);
  rows.push(['Performa Kemitraan', review.partnershipPerformanceSummary]);
  for (const opp of review.businessOpportunities) {
    rows.push(['Peluang Bisnis', opp]);
  }
  rows.push([]);

  rows.push(['3 REKOMENDASI PRIORITAS MINGGU DEPAN']);
  rows.push([
    'Prioritas',
    'Alasan Berbasis Data',
    'Hasil yang Diharapkan',
    'Tindakan Konkret',
    'Penanggung Jawab',
    'Tenggat',
  ]);
  for (const rec of review.strategicRecommendations) {
    rows.push([
      rec.priority,
      rec.rationale,
      rec.expectedOutcome,
      rec.action,
      rec.responsiblePerson,
      rec.deadline,
    ]);
  }
  rows.push([]);

  rows.push(['INTEGRITAS DATA (FAKTA VS INTERPRETASI VS ASUMSI)']);
  for (const vf of review.verifiedData) {
    rows.push(['Fakta Terverifikasi', vf]);
  }
  rows.push(['Interpretasi AI', review.interpretation]);
  for (const asmp of review.assumptions) {
    rows.push(['Asumsi', asmp]);
  }

  const csv =
    '\uFEFF' + rows.map((r) => r.map(sanitizeCsvCell).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(
    blob,
    `cuanza-review-${review.cadence.toLowerCase()}-${review.periodEnd || new Date().toISOString().slice(0, 10)}.csv`
  );
}

export function exportExecutiveReviewToPdf(review: ExecutiveReviewRecord): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const maxWidth = pageWidth - margin * 2;
  let y = 18;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 16) {
      doc.addPage();
      y = 18;
    }
  };

  const addSectionTitle = (label: string) => {
    ensureSpace(12);
    y += 3;
    doc.setFillColor(10, 25, 47);
    doc.rect(margin, y - 4, maxWidth, 7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(250, 204, 21);
    doc.text(pdfSafeText(label), margin + 2.5, y + 0.8);
    y += 7;
    doc.setTextColor(15, 23, 42);
  };

  const addParagraph = (text: string, fontSize = 9, isBold = false) => {
    doc.setFont('helvetica', isBold ? 'bold' : 'normal');
    doc.setFontSize(fontSize);
    const lines = doc.splitTextToSize(pdfSafeText(text), maxWidth) as string[];
    ensureSpace(lines.length * 4.3 + 2);
    doc.text(lines, margin, y);
    y += lines.length * 4.3 + 1.5;
  };

  doc.setFillColor(10, 25, 47);
  doc.rect(0, 0, pageWidth, 30, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(250, 204, 21);
  doc.text(`CUANZA CMO - TINJAUAN EKSEKUTIF (${review.cadence.toUpperCase()})`, margin, 11);
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  doc.text(pdfSafeText(review.title).slice(0, 88), margin, 18);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(
    pdfSafeText(
      `Periode: ${review.periodLabel} (${review.periodStart} s/d ${review.periodEnd}) | Dibuat: ${formatDate(review.generatedAt)} | Mode: ${review.generationMode}`
    ),
    margin,
    25
  );

  y = 36;
  const s = review.snapshotSummary;
  addParagraph(
    `Status Persetujuan CEO: ${review.approvalStatus}${review.ceoNote ? ` (${review.ceoNote})` : ''}`,
    9,
    true
  );

  addSectionTitle('1. DATA AKTUAL TERVERIFIKASI');
  addParagraph(
    `Prospek: ${s.totalLeads} (Terkualifikasi: ${s.qualifiedLeads}) | Peluang Aktif: ${s.activeOpportunities} | Pertemuan: ${s.meetingsCount} | Proposal: ${s.proposalsCount}`,
    9
  );
  addParagraph(
    `Deal Berhasil: ${s.wonDeals} | Tidak Lanjut: ${s.lostDeals} | Follow-Up Terlambat: ${s.overdueFollowUps}`,
    9
  );
  addParagraph(
    `Pendapatan Terkontrak: ${formatIDR(s.actualRevenue)} | Tertagih: ${formatIDR(s.collectedRevenue)} | Weighted Pipeline: ${formatIDR(s.weightedPipeline)}`,
    9,
    true
  );
  addParagraph(
    `Kemitraan: ${s.partnershipNew} baru, ${s.partnershipNegotiation} negosiasi, ${s.partnershipSigned} ditandatangani, ${s.partnerGeneratedLeads} prospek mitra | Kampanye Aktif: ${s.activeCampaigns} | Sosial: ${s.socialReach} reach / ${s.socialLeads} prospek`,
    8.5
  );

  addSectionTitle('2. RINGKASAN EKSEKUTIF CMO');
  addParagraph(`Kondisi Bisnis: ${review.executiveSummary.businessCondition}`, 9);
  addParagraph(`Progres Pendapatan: ${review.executiveSummary.revenueProgress}`, 9);
  for (const a of review.executiveSummary.achievements) {
    addParagraph(`+ Pencapaian: ${a}`, 8.5);
  }
  for (const c of review.executiveSummary.challenges) {
    addParagraph(`! Tantangan: ${c}`, 8.5);
  }

  addSectionTitle('3. PERFORMA PEMASARAN, PENJUALAN & KEMITRAAN');
  addParagraph(`Pemasaran: ${review.marketingPerformanceSummary}`, 8.8);
  addParagraph(`Penjualan: ${review.salesPerformanceSummary}`, 8.8);
  addParagraph(`Kemitraan: ${review.partnershipPerformanceSummary}`, 8.8);

  if (review.businessOpportunities.length > 0) {
    addSectionTitle('4. PELUANG BISNIS');
    for (const o of review.businessOpportunities) {
      addParagraph(`- ${o}`, 8.8);
    }
  }

  addSectionTitle('5. TIGA REKOMENDASI PRIORITAS MINGGU DEPAN');
  for (const rec of review.strategicRecommendations) {
    addParagraph(
      `[${rec.priority}] ${rec.action} (PJ: ${rec.responsiblePerson} | Tenggat: ${rec.deadline})`,
      9,
      true
    );
    addParagraph(`  Alasan: ${rec.rationale} | Hasil diharapkan: ${rec.expectedOutcome}`, 8.5);
  }

  addSectionTitle('6. INDIKATOR KESEHATAN BISNIS');
  for (const h of review.healthIndicatorsSnapshot) {
    addParagraph(`- ${h.label}: ${h.status} (${h.metricValue}) - ${h.evidence}`, 8.3);
  }

  addSectionTitle('7. FAKTA, INTERPRETASI & ASUMSI');
  for (const vf of review.verifiedData) {
    addParagraph(`- Fakta: ${vf}`, 8.3);
  }
  addParagraph(`Interpretasi AI: ${review.interpretation}`, 8.5);
  for (const asmp of review.assumptions) {
    addParagraph(`- Asumsi: ${asmp}`, 8.3);
  }

  doc.save(
    `cuanza-review-${review.cadence.toLowerCase()}-${review.periodEnd || new Date().toISOString().slice(0, 10)}.pdf`
  );
}
