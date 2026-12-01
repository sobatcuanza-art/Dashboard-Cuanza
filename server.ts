import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  checkAuthRateLimit,
  claimOwnerPasscode,
  clearAuthFailures,
  getAllowedOwnerEmail,
  recordAuthFailure,
  requireOwnerAuth,
  requiresFirstRunSetup,
  verifyOwnerLogin,
  verifySessionToken,
  type AuthenticatedRequest,
} from './server/auth.ts';
import {
  AnthropicApiError,
  generateSocialDraftsWithClaude,
  isAnthropicConfigured,
} from './server/anthropic.ts';
import {
  GeminiServiceError,
  answerBiExecutiveQuestion,
  answerCeoAssistantQuestion,
  analyzeSocialPerformanceFeedback,
  discoverLeadsWithGrounding,
  generateCmoDomainReport,
  generateCmoStrategyAnalysis,
  generateExecutiveCmoReview,
  generateLeadRecommendation,
  generateLeadSalesAssistant,
  generateLostDealPeriodicAnalysis,
  generateManagementReportNarrative,
  generateMarketingBriefForClaude,
  isGeminiConfigured,
  testServerGeminiConnectivity,
} from './server/gemini.ts';
import {
  ALL_PIPELINE_STAGES,
  buildDashboardSummary,
  defaultProbabilityForStage,
  normalizeOrgKey,
  readStore,
  writeStore,
} from './server/store.ts';
import {
  ALL_LEAD_SOURCES,
  computeBiMetrics,
  defaultBiFilters,
} from './src/utils/biAnalytics.ts';
import {
  computeBusinessHealthIndicators,
  computeBusinessPerformance,
  computeExecutiveSnapshotForPeriod,
} from './src/utils/executiveAnalytics.ts';
import {
  normalizeDateIso,
  normalizeFormat,
  normalizeHashtags,
  normalizePlatform,
} from './src/utils/socialWorkflowFormats.ts';
import type {
  BiFilterState,
  BiInsightRecord,
  CampaignRecord,
  CampaignStatus,
  CeoApprovalStatus,
  CeoAssistantRecord,
  CmoDomainId,
  CmoReportRecord,
  ContactVerificationSource,
  CustomerSegment,
  ExecutiveReportCadence,
  ExecutiveReviewRecord,
  FollowUpRecord,
  GeminiSocialFeedbackRecord,
  LeadCategory,
  LeadPriority,
  LeadRecord,
  LeadSearchCriteria,
  LeadSearchRecord,
  LeadSourceChannel,
  LostDealAnalysisRecord,
  LostReason,
  ManagementReportRecord,
  MarketingBriefRecord,
  PipelineStage,
  PriorityTask,
  ProposalAttachment,
  ProposalRecord,
  ProposalStatus,
  SocialContentDraftRecord,
  SocialContentFormat,
  SocialContentStatus,
  SocialPerformanceRecord,
  SocialPlatform,
  StrategyBriefRecord,
  StrategyMode,
} from './src/types.ts';

const PORT = 3000;
const ATTACH_DIR = path.resolve(process.cwd(), 'data', 'attachments');
const VALID_CATEGORIES: LeadCategory[] = ['training', 'consultation', 'partnership'];
const VALID_STRATEGY_MODES: StrategyMode[] = [
  'business_analysis',
  'marketing_strategy',
  'monthly_plan',
  'segment_analysis',
  'campaign_strategy',
  'opportunity_evaluation',
];
const VALID_DOMAINS: CmoDomainId[] = [
  'market_intelligence',
  'b2b_partnership',
  'training_strategy',
  'b2c_consultation',
  'performance_analysis',
];
const VALID_APPROVAL_STATUSES: CeoApprovalStatus[] = [
  'Menunggu Persetujuan CEO',
  'Disetujui CEO',
  'Perlu Revisi',
];
const VALID_STAGES: PipelineStage[] = ALL_PIPELINE_STAGES;
const VALID_PRIORITIES: LeadPriority[] = ['Tinggi', 'Sedang', 'Rendah'];
const VALID_CONTACT_SOURCES: ContactVerificationSource[] = [
  'Publik Terverifikasi',
  'Disediakan CEO',
  'Belum Terverifikasi',
];
const VALID_LOST_REASONS: LostReason[] = [
  'Harga',
  'Waktu / Timing',
  'Tidak Ada Anggaran',
  'Tidak Ada Respons',
  'Kompetitor',
  'Ketidaksesuaian Produk',
  'Lainnya',
];
const VALID_PROPOSAL_STATUSES: ProposalStatus[] = [
  'Draf',
  'Menunggu Persetujuan CEO',
  'Disetujui CEO',
  'Terkirim',
  'Ditinjau Klien',
  'Disetujui Klien',
  'Ditolak',
  'Kedaluwarsa',
];
const VALID_FOLLOWUP_OUTCOMES: FollowUpRecord['outcome'][] = [
  'Positif / Lanjut',
  'Menunggu Respons',
  'Jadwal Ulang',
  'Tidak Lanjut',
];
const ALLOWED_ATTACHMENT_MIMES = new Set([
  'application/pdf',
  'text/plain',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

const VALID_SEGMENTS: CustomerSegment[] = ['B2B', 'B2C'];
const VALID_CAMPAIGN_STATUSES: CampaignStatus[] = [
  'Direncanakan',
  'Aktif',
  'Jeda',
  'Selesai',
];

function sanitizeBiFilters(raw: unknown): BiFilterState {
  const defaults = defaultBiFilters();
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Record<string, unknown>;
  const safeStr = (val: unknown, fallback: string, maxLen = 60) =>
    typeof val === 'string' && val.trim() ? val.trim().slice(0, maxLen) : fallback;

  return {
    dateFrom: typeof obj.dateFrom === 'string' ? obj.dateFrom.trim().slice(0, 10) : '',
    dateTo: typeof obj.dateTo === 'string' ? obj.dateTo.trim().slice(0, 10) : '',
    month: safeStr(obj.month, 'all', 20),
    quarter: safeStr(obj.quarter, 'all', 20),
    year: safeStr(obj.year, 'all', 10),
    product: safeStr(obj.product, 'all', 160),
    segment:
      obj.segment === 'B2B' || obj.segment === 'B2C' ? obj.segment : 'all',
    leadSource:
      typeof obj.leadSource === 'string' &&
      ALL_LEAD_SOURCES.includes(obj.leadSource as LeadSourceChannel)
        ? (obj.leadSource as LeadSourceChannel)
        : 'all',
    campaignId: safeStr(obj.campaignId, 'all', 80),
  };
}

function isValidHttpUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string' || !raw.trim()) return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const VALID_EXECUTIVE_CADENCES: ExecutiveReportCadence[] = [
  'Mingguan',
  'Bulanan',
  'Kuartalan',
];

function getJakartaTimeParts(now = new Date()): {
  dateKey: string;
  isMonday: boolean;
  hour: number;
} {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
    weekday: 'short',
  });
  const parts = fmt.formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const dateKey = `${get('year')}-${get('month')}-${get('day')}`;
  const hour = Number(get('hour')) || 0;
  const weekday = get('weekday').toLowerCase();
  return {
    dateKey,
    isMonday: weekday.startsWith('mon'),
    hour,
  };
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function defaultPeriodForCadence(
  cadence: ExecutiveReportCadence,
  refDateKey: string
): { periodStart: string; periodEnd: string; periodLabel: string } {
  if (cadence === 'Mingguan') {
    const start = shiftDateKey(refDateKey, -6);
    return {
      periodStart: start,
      periodEnd: refDateKey,
      periodLabel: `Mingguan (${start} s/d ${refDateKey})`,
    };
  }
  if (cadence === 'Bulanan') {
    const start = `${refDateKey.slice(0, 7)}-01`;
    return {
      periodStart: start,
      periodEnd: refDateKey,
      periodLabel: `Bulanan (${start} s/d ${refDateKey})`,
    };
  }
  const y = Number(refDateKey.slice(0, 4));
  const m = Number(refDateKey.slice(5, 7));
  const qStartMonth = Math.floor((m - 1) / 3) * 3 + 1;
  const start = `${y}-${String(qStartMonth).padStart(2, '0')}-01`;
  return {
    periodStart: start,
    periodEnd: refDateKey,
    periodLabel: `Kuartalan Q${Math.ceil(m / 3)} ${y} (${start} s/d ${refDateKey})`,
  };
}

function buildDeterministicExecutiveReview(params: {
  cadence: ExecutiveReportCadence;
  periodLabel: string;
  periodStart: string;
  periodEnd: string;
  snapshot: ReturnType<typeof computeExecutiveSnapshotForPeriod>;
  healthIndicators: ReturnType<typeof computeBusinessHealthIndicators>;
}): Pick<
  ExecutiveReviewRecord,
  | 'title'
  | 'executiveSummary'
  | 'marketingPerformanceSummary'
  | 'salesPerformanceSummary'
  | 'partnershipPerformanceSummary'
  | 'businessOpportunities'
  | 'strategicRecommendations'
  | 'verifiedData'
  | 'interpretation'
  | 'assumptions'
> {
  const { cadence, periodLabel, periodStart, periodEnd, snapshot, healthIndicators } = params;
  return {
    title: `Laporan ${cadence} Data Terverifikasi Cuanza (${periodLabel})`,
    executiveSummary: {
      businessCondition: `Pada periode ${periodStart} s/d ${periodEnd}, sistem mencatat ${snapshot.totalLeads} prospek (${snapshot.qualifiedLeads} terkualifikasi) dan ${snapshot.activeOpportunities} peluang aktif di pipeline.`,
      achievements: [
        `Pendapatan aktual terkontrak: Rp ${snapshot.actualRevenue.toLocaleString('id-ID')} (${snapshot.wonDeals} deal Berhasil).`,
        `Pendapatan tertagih terverifikasi: Rp ${snapshot.collectedRevenue.toLocaleString('id-ID')}.`,
        `Weighted pipeline terpisah: Rp ${snapshot.weightedPipeline.toLocaleString('id-ID')}.`,
      ],
      challenges: [
        `${snapshot.overdueFollowUps} prospek memiliki jadwal tindak lanjut yang melewati hari ini.`,
        `${snapshot.lostDeals} prospek tercatat Tidak Lanjut pada periode evaluasi ini.`,
      ],
      revenueProgress: `Terkontrak Rp ${snapshot.actualRevenue.toLocaleString('id-ID')} · Tertagih Rp ${snapshot.collectedRevenue.toLocaleString('id-ID')} · Weighted Pipeline Rp ${snapshot.weightedPipeline.toLocaleString('id-ID')} (tidak digabung sebagai pendapatan aktual).`,
    },
    marketingPerformanceSummary: `Terdapat ${snapshot.activeCampaigns} kampanye aktif, ${snapshot.totalLeads} prospek tercatat, serta metrik sosial yang diimpor mencapai jangkauan ${snapshot.socialReach.toLocaleString('id-ID')} dan ${snapshot.socialLeads} prospek sosial.`,
    salesPerformanceSummary: `Pipeline mencatat ${snapshot.activeOpportunities} peluang aktif, ${snapshot.meetingsCount} pertemuan, ${snapshot.proposalsCount} proposal, ${snapshot.wonDeals} Berhasil, ${snapshot.lostDeals} Tidak Lanjut, dan ${snapshot.overdueFollowUps} tindak lanjut terlambat.`,
    partnershipPerformanceSummary: `Kemitraan mencatat ${snapshot.partnershipNew} peluang baru, ${snapshot.partnershipNegotiation} tahap negosiasi/proposal, ${snapshot.partnershipSigned} ditandatangani, dan ${snapshot.partnerGeneratedLeads} prospek berasal dari kanal mitra.`,
    businessOpportunities: [
      `Fokuskan tindak lanjut pada ${snapshot.activeOpportunities} peluang aktif yang bernilai tertimbang Rp ${snapshot.weightedPipeline.toLocaleString('id-ID')}.`,
      ...healthIndicators
        .filter((h) => h.status !== 'Sehat')
        .slice(0, 2)
        .map((h) => `Perbaikan indikator ${h.label}: ${h.evidence}`),
    ],
    strategicRecommendations: [
      {
        priority: 'Prioritas 1: Selesaikan Tindak Lanjut Mendesak',
        rationale: `Terdapat ${snapshot.overdueFollowUps} prospek terlambat ditindaklanjuti pada antrean CRM.`,
        expectedOutcome: 'Menjaga momentum konversi ke tahap pertemuan dan proposal.',
        action: 'Hubungi seluruh prospek terlambat di Pusat Prioritas CEO dan perbarui tanggal tindak lanjut.',
        responsiblePerson: 'CEO Ade / Tim Penjualan',
        deadline: shiftDateKey(periodEnd, 2),
      },
      {
        priority: 'Prioritas 2: Konversi Proposal & Negosiasi Terbuka',
        rationale: `Terdapat ${snapshot.proposalsCount} proposal dan weighted pipeline Rp ${snapshot.weightedPipeline.toLocaleString('id-ID')}.`,
        expectedOutcome: 'Mempercepat penutupan kesepakatan menjadi pendapatan terkontrak.',
        action: 'Review penawaran dengan nilai tertinggi dan siapkan langkah penutupan bersama pengambil keputusan.',
        responsiblePerson: 'CEO Ade',
        deadline: shiftDateKey(periodEnd, 5),
      },
      {
        priority: 'Prioritas 3: Lengkapi Data Kampanye & Kemitraan',
        rationale: 'Sebagian indikator bisnis memerlukan catatan biaya aktual kampanye dan pembaruan mitra.',
        expectedOutcome: 'Indikator efisiensi pemasaran dan kontribusi mitra lebih akurat.',
        action: 'Perbarui belanja aktual kampanye aktif dan progres negosiasi mitra strategis.',
        responsiblePerson: 'Tim Pemasaran & Kemitraan',
        deadline: shiftDateKey(periodEnd, 7),
      },
    ],
    verifiedData: [
      `Periode data: ${periodStart} s/d ${periodEnd}`,
      `Total prospek: ${snapshot.totalLeads}, terkualifikasi: ${snapshot.qualifiedLeads}, aktif: ${snapshot.activeOpportunities}`,
      `Pendapatan aktual terkontrak: Rp ${snapshot.actualRevenue.toLocaleString('id-ID')}; tertagih: Rp ${snapshot.collectedRevenue.toLocaleString('id-ID')}; weighted pipeline: Rp ${snapshot.weightedPipeline.toLocaleString('id-ID')}`,
    ],
    interpretation:
      'Laporan ini disusun secara deterministik langsung dari catatan sistem (mode ringkasan non-AI). Aktifkan opsi analisis AI Gemini saat membuat laporan untuk mendapatkan sintesis strategis mendalam.',
    assumptions: [
      'Analisis AI Gemini dinonaktifkan pada pembuatan laporan ini sehingga tidak ada interpretasi AI tambahan.',
    ],
  };
}

let weeklyAutomationRunning = false;

async function runWeeklyAutomationJob(params: {
  forceTest: boolean;
  actorName: string;
}): Promise<{
  executed: boolean;
  status: 'success' | 'skipped' | 'error';
  message: string;
  report?: ExecutiveReviewRecord;
}> {
  if (weeklyAutomationRunning) {
    return {
      executed: false,
      status: 'skipped',
      message: 'Proses jadwal mingguan sedang berjalan.',
    };
  }
  weeklyAutomationRunning = true;
  try {
    const store = readStore();
    const { dateKey, isMonday, hour } = getJakartaTimeParts();

    if (!params.forceTest) {
      if (!store.weeklyAutomation.enabled) {
        return {
          executed: false,
          status: 'skipped',
          message: 'Otomasi laporan mingguan dalam status nonaktif.',
        };
      }
      if (!isMonday || hour < store.weeklyAutomation.hourLocal) {
        return {
          executed: false,
          status: 'skipped',
          message: 'Belum memasuki jadwal Senin pagi WIB.',
        };
      }
      if (store.weeklyAutomation.lastScheduledDateKey === dateKey) {
        return {
          executed: false,
          status: 'skipped',
          message: `Laporan terjadwal untuk Senin ${dateKey} sudah pernah dijalankan.`,
        };
      }
    }

    const attemptAt = new Date().toISOString();
    store.weeklyAutomation.lastAttemptAt = attemptAt;
    if (!params.forceTest) {
      store.weeklyAutomation.lastScheduledDateKey = dateKey;
    }

    if (!isGeminiConfigured()) {
      const msg =
        'GEMINI_API_KEY belum terpasang di server sehingga generasi laporan AI mingguan otomatis dilewati (tidak dibuat secara palsu).';
      store.weeklyAutomation.lastStatus = 'skipped';
      store.weeklyAutomation.lastStatusMessage = msg;
      writeStore(store);
      return { executed: true, status: 'skipped', message: msg };
    }

    const summary = buildDashboardSummary(store);
    const period = defaultPeriodForCadence('Mingguan', dateKey);
    const snapshot = computeExecutiveSnapshotForPeriod(
      summary,
      period.periodStart,
      period.periodEnd
    );
    const healthIndicators = computeBusinessHealthIndicators(summary);
    const { productLines, monthlyComparison, quarterlyComparison } =
      computeBusinessPerformance(summary.leads, period.periodStart, period.periodEnd);

    const generated = await generateExecutiveCmoReview({
      cadence: 'Mingguan',
      periodLabel: period.periodLabel,
      periodStart: period.periodStart,
      periodEnd: period.periodEnd,
      snapshot,
      healthIndicators,
      productLines,
      monthlyComparison,
      quarterlyComparison,
      dashboardData: summary,
    });

    const now = new Date().toISOString();
    const report: ExecutiveReviewRecord = {
      id: crypto.randomUUID(),
      cadence: 'Mingguan',
      periodLabel: period.periodLabel,
      periodStart: period.periodStart,
      periodEnd: period.periodEnd,
      generatedAt: now,
      generationMode: 'Terjadwal Senin Pagi',
      ...generated,
      snapshotSummary: snapshot,
      healthIndicatorsSnapshot: healthIndicators,
      approvalStatus: 'Menunggu Persetujuan CEO',
      ceoNote: '',
    };

    store.executiveReviews.push(report);
    store.weeklyAutomation.lastStatus = 'success';
    store.weeklyAutomation.lastSuccessAt = now;
    store.weeklyAutomation.lastGeneratedReportId = report.id;
    store.weeklyAutomation.lastStatusMessage = `Berhasil membuat Tinjauan Mingguan CMO otomatis pada ${dateKey} WIB (${params.forceTest ? 'uji pemicu manual' : 'jadwal Senin pagi'}).`;
    store.activities.push({
      id: crypto.randomUUID(),
      title: `Otomasi Senin Pagi: ${report.title} disimpan (Menunggu Persetujuan CEO)`,
      category: 'Umum',
      actor: params.actorName,
      status: 'Menunggu',
      createdAt: now,
    });
    writeStore(store);

    return {
      executed: true,
      status: 'success',
      message: store.weeklyAutomation.lastStatusMessage,
      report,
    };
  } catch (error) {
    const errMsg =
      error instanceof Error
        ? error.message
        : 'Terjadi kesalahan saat membuat laporan mingguan otomatis.';
    try {
      const store = readStore();
      store.weeklyAutomation.lastAttemptAt = new Date().toISOString();
      store.weeklyAutomation.lastStatus = 'error';
      store.weeklyAutomation.lastStatusMessage = `Gagal membuat laporan otomatis: ${errMsg}`;
      writeStore(store);
    } catch {
      // ignore store write error in catch
    }
    return {
      executed: true,
      status: 'error',
      message: errMsg,
    };
  } finally {
    weeklyAutomationRunning = false;
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  const getClientIpKey = (req: express.Request): string =>
    (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);

  // Public auth status check
  app.get('/api/auth/status', (req, res) => {
    const authHeader = req.headers.authorization;
    let user = null;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      user = verifySessionToken(authHeader.slice('Bearer '.length).trim());
    }

    res.json({
      requiresSetup: requiresFirstRunSetup(),
      authenticated: user !== null,
      ownerEmail: getAllowedOwnerEmail(),
      user,
      geminiConfigured: isGeminiConfigured(),
      anthropicConfigured: isAnthropicConfigured(),
    });
  });

  // First-run owner claim (locked once claimed or when ADMIN_PASSCODE env is set)
  app.post('/api/auth/setup', (req, res) => {
    const ipKey = getClientIpKey(req);
    const limit = checkAuthRateLimit(ipKey);
    if (!limit.allowed) {
      res.status(429).json({
        error: `Terlalu banyak percobaan otorisasi. Coba kembali dalam ${limit.retryAfterMinutes} menit.`,
      });
      return;
    }

    const { email, name, passcode } = req.body ?? {};
    if (typeof email !== 'string' || typeof passcode !== 'string') {
      res.status(400).json({ error: 'Email dan kata sandi wajib diisi.' });
      return;
    }

    const result = claimOwnerPasscode(
      email,
      typeof name === 'string' ? name : 'Chief Marketing Officer',
      passcode
    );
    if (!result.ok) {
      recordAuthFailure(ipKey);
      res.status(result.status).json({ error: result.message });
      return;
    }

    clearAuthFailures(ipKey);
    res.status(201).json({
      token: result.token,
      user: result.user,
    });
  });

  // Owner sign-in
  app.post('/api/auth/login', (req, res) => {
    const ipKey = getClientIpKey(req);
    const limit = checkAuthRateLimit(ipKey);
    if (!limit.allowed) {
      res.status(429).json({
        error: `Terlalu banyak percobaan login gagal. Coba kembali dalam ${limit.retryAfterMinutes} menit.`,
      });
      return;
    }

    const { email, passcode } = req.body ?? {};
    if (typeof email !== 'string' || typeof passcode !== 'string') {
      res.status(400).json({ error: 'Email dan kata sandi wajib diisi.' });
      return;
    }

    const result = verifyOwnerLogin(email, passcode);
    if (!result.ok) {
      recordAuthFailure(ipKey);
      res.status(result.status).json({ error: result.message });
      return;
    }

    clearAuthFailures(ipKey);
    res.json({
      token: result.token,
      user: result.user,
    });
  });

  // Protected: Dashboard summary
  app.get('/api/dashboard', requireOwnerAuth, (_req, res) => {
    const store = readStore();
    res.json(buildDashboardSummary(store));
  });

  // Protected: Discover Leads via Gemini + Google Search Grounding
  app.post('/api/leads/discover', requireOwnerAuth, async (req: AuthenticatedRequest, res) => {
    if (!isGeminiConfigured()) {
      res.status(400).json({
        error:
          'GEMINI_API_KEY belum terpasang atau tidak valid pada panel Settings > Secrets. Atur kunci API Gemini untuk menjalankan pencarian prospek.',
      });
      return;
    }

    const { generatorType, criteria } = req.body ?? {};
    if (!VALID_CATEGORIES.includes(generatorType)) {
      res.status(400).json({ error: 'Jenis generator prospek tidak valid.' });
      return;
    }

    const rawCriteria = (
      criteria && typeof criteria === 'object' ? criteria : {}
    ) as Partial<LeadSearchCriteria>;
    const safeCriteria: LeadSearchCriteria = {
      targetIndustry: String(rawCriteria.targetIndustry || '').trim().slice(0, 120),
      organizationType: String(rawCriteria.organizationType || '').trim().slice(0, 120),
      location: String(rawCriteria.location || 'Indonesia').trim().slice(0, 100),
      productService: String(rawCriteria.productService || '').trim().slice(0, 140),
      organizationSize: String(rawCriteria.organizationSize || '').trim().slice(0, 80),
      keywords: String(rawCriteria.keywords || '').trim().slice(0, 200),
    };

    if (
      !safeCriteria.targetIndustry &&
      !safeCriteria.organizationType &&
      !safeCriteria.productService &&
      !safeCriteria.keywords
    ) {
      res.status(400).json({
        error:
          'Mohon isi minimal satu kriteria pencarian (industri target, jenis organisasi, layanan, atau kata kunci).',
      });
      return;
    }

    try {
      const store = readStore();
      const existingOrgNames = store.leads.map((l) => l.organization);

      const discovered = await discoverLeadsWithGrounding({
        generatorType,
        criteria: safeCriteria,
        existingOrgNames,
      });

      const searchRecord: LeadSearchRecord = {
        id: crypto.randomUUID(),
        generatorType,
        criteria: safeCriteria,
        researchedAt: discovered.researchedAt,
        sourceLinks: discovered.sourceLinks,
        verifiedFacts: discovered.verifiedFacts,
        assumptions: discovered.assumptions,
        candidates: discovered.candidates,
      };

      store.leadSearches.push(searchRecord);
      store.activities.push({
        id: crypto.randomUUID(),
        title: `Riset prospek (${generatorType}): ${discovered.candidates.length} kandidat ditemukan`,
        category: generatorType,
        actor: req.ownerUser?.name || 'CMO Gemini',
        status: 'Selesai',
        createdAt: discovered.researchedAt,
      });
      writeStore(store);

      res.status(201).json({
        searchRecord,
        dashboard: buildDashboardSummary(store),
      });
    } catch (error) {
      console.error('[POST /api/leads/discover] Error:', error);
      if (error instanceof GeminiServiceError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }
      const message =
        error instanceof Error
          ? error.message
          : 'Gagal melakukan pencarian prospek dengan Gemini.';
      res.status(502).json({ error: message });
    }
  });

  // Protected: Delete a saved search history record
  app.delete('/api/leads/searches/:id', requireOwnerAuth, (req, res) => {
    const { id } = req.params;
    const store = readStore();
    const idx = store.leadSearches.findIndex((s) => s.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Riwayat pencarian tidak ditemukan.' });
      return;
    }
    store.leadSearches.splice(idx, 1);
    writeStore(store);
    res.json(buildDashboardSummary(store));
  });

  // Protected: Create lead (with duplicate prevention)
  app.post('/api/leads', requireOwnerAuth, (req: AuthenticatedRequest, res) => {
    const body = req.body ?? {};
    const {
      organization,
      contactName,
      contactVerificationSource,
      verifiedEmail,
      verifiedPhone,
      category,
      segment,
      leadSource,
      campaignId,
      partnerName,
      stage,
      priority,
      estimatedValue,
      closingProbability,
      expectedClosingDate,
      actualRevenue,
      collectedRevenue,
      partnerRevenueShare,
      salesOwner,
      notes,
      website,
      publicContact,
      industry,
      organizationType,
      location,
      organizationSize,
      potentialNeeds,
      recommendedSolution,
      sourceLabel,
      sourceUrl,
      researchDate,
      verificationStatus,
      followUpDate,
      lostReason,
      lostReasonNotes,
      verifiedFacts,
      assumptions,
      leadScore,
      aiRecommendation,
    } = body;

    if (typeof organization !== 'string' || organization.trim().length < 2) {
      res.status(400).json({ error: 'Nama perusahaan/instansi minimal 2 karakter.' });
      return;
    }
    if (typeof contactName !== 'string' || contactName.trim().length < 2) {
      res.status(400).json({ error: 'Nama kontak minimal 2 karakter.' });
      return;
    }
    if (!VALID_CATEGORIES.includes(category)) {
      res.status(400).json({ error: 'Kategori prospek tidak valid.' });
      return;
    }
    const safeStage: PipelineStage = VALID_STAGES.includes(stage) ? stage : 'Baru';
    if (safeStage === 'Tidak Lanjut' && !VALID_LOST_REASONS.includes(lostReason)) {
      res.status(400).json({
        error: 'Alasan tidak lanjut wajib dipilih ketika status prospek adalah Tidak Lanjut.',
      });
      return;
    }

    const safePriority: LeadPriority = VALID_PRIORITIES.includes(priority)
      ? priority
      : leadScore && typeof leadScore.totalScore === 'number' && leadScore.totalScore >= 75
        ? 'Tinggi'
        : 'Sedang';

    const numericValue = Number(estimatedValue ?? 0);
    if (!Number.isFinite(numericValue) || numericValue < 0) {
      res.status(400).json({ error: 'Estimasi nilai harus berupa angka non-negatif.' });
      return;
    }

    const rawProb =
      closingProbability !== undefined && closingProbability !== ''
        ? Number(closingProbability)
        : defaultProbabilityForStage(safeStage);
    const safeProbability = Number.isFinite(rawProb)
      ? Math.max(0, Math.min(100, Math.round(rawProb)))
      : defaultProbabilityForStage(safeStage);

    const rawActual = Number(actualRevenue ?? (safeStage === 'Berhasil' ? numericValue : 0));
    const safeActualRevenue =
      safeStage === 'Berhasil' && Number.isFinite(rawActual) && rawActual >= 0
        ? Math.round(rawActual)
        : 0;

    const rawCollected = Number(collectedRevenue ?? 0);
    if (!Number.isFinite(rawCollected) || rawCollected < 0) {
      res.status(400).json({ error: 'Pendapatan tertagih harus berupa angka non-negatif.' });
      return;
    }
    const safeCollectedRevenue =
      safeStage === 'Berhasil' ? Math.round(rawCollected) : 0;

    const rawPartnerShare = Number(partnerRevenueShare ?? 0);
    if (!Number.isFinite(rawPartnerShare) || rawPartnerShare < 0) {
      res.status(400).json({ error: 'Nilai bagi hasil mitra harus berupa angka non-negatif.' });
      return;
    }
    const safePartnerShare = Math.round(rawPartnerShare);

    const safeSegment: CustomerSegment = VALID_SEGMENTS.includes(segment)
      ? segment
      : category === 'consultation'
        ? 'B2C'
        : 'B2B';
    const safeLeadSource: LeadSourceChannel = ALL_LEAD_SOURCES.includes(leadSource)
      ? leadSource
      : category === 'partnership'
        ? 'Kemitraan'
        : 'Direct Outreach';

    const store = readStore();
    const safeCampaignId =
      typeof campaignId === 'string' &&
      campaignId.trim() &&
      store.campaigns.some((c) => c.id === campaignId.trim())
        ? campaignId.trim()
        : undefined;

    const candidateKey = normalizeOrgKey(
      organization,
      typeof website === 'string' ? website : undefined
    );
    const duplicate = store.leads.find(
      (l) => normalizeOrgKey(l.organization, l.website) === candidateKey
    );
    if (duplicate) {
      res.status(409).json({
        error: `Prospek "${duplicate.organization}" sudah terdaftar di Manajemen Prospek (duplikasi dicegah).`,
      });
      return;
    }

    const now = new Date().toISOString();
    const safeContactSource: ContactVerificationSource = VALID_CONTACT_SOURCES.includes(
      contactVerificationSource
    )
      ? contactVerificationSource
      : 'Belum Terverifikasi';

    const newLead: LeadRecord = {
      id: crypto.randomUUID(),
      organization: organization.trim().slice(0, 140),
      contactName: contactName.trim().slice(0, 120),
      contactVerificationSource: safeContactSource,
      verifiedEmail:
        typeof verifiedEmail === 'string' ? verifiedEmail.trim().slice(0, 140) : '',
      verifiedPhone:
        typeof verifiedPhone === 'string' ? verifiedPhone.trim().slice(0, 60) : '',
      category,
      segment: safeSegment,
      leadSource: safeLeadSource,
      campaignId: safeCampaignId,
      partnerName:
        typeof partnerName === 'string' && partnerName.trim()
          ? partnerName.trim().slice(0, 140)
          : undefined,
      stage: safeStage,
      priority: safePriority,
      estimatedValue: Math.round(numericValue),
      closingProbability: safeProbability,
      expectedClosingDate:
        typeof expectedClosingDate === 'string'
          ? expectedClosingDate.trim().slice(0, 30)
          : '',
      actualRevenue: safeActualRevenue,
      collectedRevenue: safeCollectedRevenue,
      partnerRevenueShare: safePartnerShare,
      salesOwner:
        typeof salesOwner === 'string' && salesOwner.trim()
          ? salesOwner.trim().slice(0, 80)
          : req.ownerUser?.name || 'CEO Ade',
      notes: typeof notes === 'string' ? notes.trim().slice(0, 1000) : '',
      website: typeof website === 'string' ? website.trim().slice(0, 240) : '',
      publicContact:
        typeof publicContact === 'string' ? publicContact.trim().slice(0, 200) : '',
      industry: typeof industry === 'string' ? industry.trim().slice(0, 120) : '',
      organizationType:
        typeof organizationType === 'string'
          ? organizationType.trim().slice(0, 120)
          : '',
      location: typeof location === 'string' ? location.trim().slice(0, 120) : '',
      organizationSize:
        typeof organizationSize === 'string'
          ? organizationSize.trim().slice(0, 100)
          : '',
      potentialNeeds:
        typeof potentialNeeds === 'string' ? potentialNeeds.trim().slice(0, 500) : '',
      recommendedSolution:
        typeof recommendedSolution === 'string'
          ? recommendedSolution.trim().slice(0, 240)
          : '',
      sourceLabel:
        typeof sourceLabel === 'string' && sourceLabel.trim()
          ? sourceLabel.trim().slice(0, 100)
          : 'Input Manual CRM',
      sourceUrl: typeof sourceUrl === 'string' ? sourceUrl.trim().slice(0, 300) : '',
      researchDate:
        typeof researchDate === 'string' && researchDate ? researchDate : now,
      verificationStatus:
        verificationStatus === 'Terverifikasi Sumber Web'
          ? 'Terverifikasi Sumber Web'
          : 'Perlu Verifikasi Manual',
      followUpDate:
        typeof followUpDate === 'string' ? followUpDate.trim().slice(0, 30) : '',
      followUpHistory: [],
      lostReason: safeStage === 'Tidak Lanjut' ? lostReason : undefined,
      lostReasonNotes:
        safeStage === 'Tidak Lanjut' && typeof lostReasonNotes === 'string'
          ? lostReasonNotes.trim().slice(0, 500)
          : '',
      lostAt: safeStage === 'Tidak Lanjut' ? now : undefined,
      verifiedFacts: Array.isArray(verifiedFacts) ? verifiedFacts.map(String) : [],
      assumptions: Array.isArray(assumptions) ? assumptions.map(String) : [],
      leadScore: leadScore && typeof leadScore === 'object' ? leadScore : undefined,
      aiRecommendation:
        aiRecommendation && typeof aiRecommendation === 'object'
          ? {
              ...aiRecommendation,
              approvalStatus: 'Menunggu Persetujuan CEO',
              ceoNote: '',
            }
          : undefined,
      createdAt: now,
      updatedAt: now,
    };

    store.leads.push(newLead);
    store.activities.push({
      id: crypto.randomUUID(),
      title: `Prospek baru disimpan: ${newLead.organization} (${safeStage})`,
      category: newLead.category,
      actor: req.ownerUser?.name || 'CEO Ade',
      status: 'Selesai',
      leadId: newLead.id,
      createdAt: now,
    });
    writeStore(store);

    res.status(201).json(buildDashboardSummary(store));
  });

  // Protected: Update lead details, stage, priority, forecast, lost reason, notes, follow-up
  app.patch('/api/leads/:id', requireOwnerAuth, (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const body = req.body ?? {};
    const store = readStore();
    const target = store.leads.find((l) => l.id === id);
    if (!target) {
      res.status(404).json({ error: 'Data prospek tidak ditemukan.' });
      return;
    }

    const changes: string[] = [];

    if (body.stage !== undefined) {
      if (!VALID_STAGES.includes(body.stage)) {
        res.status(400).json({ error: 'Tahap pipeline tidak valid.' });
        return;
      }
      if (body.stage === 'Tidak Lanjut') {
        const nextReason = body.lostReason ?? target.lostReason;
        if (!VALID_LOST_REASONS.includes(nextReason)) {
          res.status(400).json({
            error:
              'Alasan kegagalan wajib diisi saat menandai prospek sebagai Tidak Lanjut.',
          });
          return;
        }
        target.lostReason = nextReason;
        target.lostAt = target.lostAt || new Date().toISOString();
        if (body.closingProbability === undefined) {
          target.closingProbability = 0;
        }
      } else {
        target.lostReason = undefined;
        target.lostReasonNotes = '';
        target.lostAt = undefined;
      }

      if (target.stage !== body.stage) {
        changes.push(`tahap -> ${body.stage}`);
        target.stage = body.stage;
        if (body.closingProbability === undefined) {
          target.closingProbability = defaultProbabilityForStage(body.stage);
        }
        if (body.stage === 'Berhasil') {
          if (body.actualRevenue === undefined && target.actualRevenue === 0) {
            target.actualRevenue = target.estimatedValue;
          }
        } else {
          if (body.actualRevenue === undefined) {
            target.actualRevenue = 0;
          }
          target.collectedRevenue = 0;
        }
      }
    }

    if (body.lostReason !== undefined && target.stage === 'Tidak Lanjut') {
      if (!VALID_LOST_REASONS.includes(body.lostReason)) {
        res.status(400).json({ error: 'Alasan tidak lanjut tidak valid.' });
        return;
      }
      target.lostReason = body.lostReason;
    }
    if (typeof body.lostReasonNotes === 'string') {
      target.lostReasonNotes = body.lostReasonNotes.trim().slice(0, 500);
    }

    if (body.priority !== undefined) {
      if (!VALID_PRIORITIES.includes(body.priority)) {
        res.status(400).json({ error: 'Prioritas prospek tidak valid.' });
        return;
      }
      if (target.priority !== body.priority) {
        changes.push(`prioritas -> ${body.priority}`);
        target.priority = body.priority;
      }
    }

    if (body.estimatedValue !== undefined) {
      const val = Number(body.estimatedValue);
      if (!Number.isFinite(val) || val < 0) {
        res.status(400).json({ error: 'Estimasi nilai harus non-negatif.' });
        return;
      }
      target.estimatedValue = Math.round(val);
    }

    if (body.closingProbability !== undefined) {
      const prob = Number(body.closingProbability);
      if (!Number.isFinite(prob) || prob < 0 || prob > 100) {
        res.status(400).json({ error: 'Probabilitas closing harus antara 0–100%.' });
        return;
      }
      target.closingProbability = Math.round(prob);
    }

    if (body.actualRevenue !== undefined) {
      const rev = Number(body.actualRevenue);
      if (!Number.isFinite(rev) || rev < 0) {
        res.status(400).json({ error: 'Pendapatan aktual harus non-negatif.' });
        return;
      }
      target.actualRevenue = Math.round(rev);
    }

    if (body.collectedRevenue !== undefined) {
      const col = Number(body.collectedRevenue);
      if (!Number.isFinite(col) || col < 0) {
        res.status(400).json({ error: 'Pendapatan tertagih harus non-negatif.' });
        return;
      }
      target.collectedRevenue = target.stage === 'Berhasil' ? Math.round(col) : 0;
    } else if (target.stage !== 'Berhasil') {
      target.collectedRevenue = 0;
    }

    if (body.partnerRevenueShare !== undefined) {
      const share = Number(body.partnerRevenueShare);
      if (!Number.isFinite(share) || share < 0) {
        res.status(400).json({ error: 'Bagi hasil mitra harus non-negatif.' });
        return;
      }
      target.partnerRevenueShare = Math.round(share);
    }

    if (body.segment !== undefined) {
      if (!VALID_SEGMENTS.includes(body.segment)) {
        res.status(400).json({ error: 'Segmen pelanggan harus B2B atau B2C.' });
        return;
      }
      target.segment = body.segment;
    }

    if (body.leadSource !== undefined) {
      if (!ALL_LEAD_SOURCES.includes(body.leadSource)) {
        res.status(400).json({ error: 'Sumber prospek / kanal tidak valid.' });
        return;
      }
      target.leadSource = body.leadSource;
    }

    if (body.campaignId !== undefined) {
      if (typeof body.campaignId === 'string' && body.campaignId.trim()) {
        const exists = store.campaigns.some((c) => c.id === body.campaignId.trim());
        target.campaignId = exists ? body.campaignId.trim() : undefined;
      } else {
        target.campaignId = undefined;
      }
    }

    if (typeof body.partnerName === 'string') {
      target.partnerName = body.partnerName.trim().slice(0, 140) || undefined;
    }

    if (typeof body.expectedClosingDate === 'string') {
      target.expectedClosingDate = body.expectedClosingDate.trim().slice(0, 30);
    }
    if (typeof body.salesOwner === 'string' && body.salesOwner.trim()) {
      target.salesOwner = body.salesOwner.trim().slice(0, 80);
    }
    if (
      body.contactVerificationSource !== undefined &&
      VALID_CONTACT_SOURCES.includes(body.contactVerificationSource)
    ) {
      target.contactVerificationSource = body.contactVerificationSource;
    }
    if (typeof body.verifiedEmail === 'string') {
      target.verifiedEmail = body.verifiedEmail.trim().slice(0, 140);
    }
    if (typeof body.verifiedPhone === 'string') {
      target.verifiedPhone = body.verifiedPhone.trim().slice(0, 60);
    }

    if (typeof body.organization === 'string' && body.organization.trim().length >= 2) {
      target.organization = body.organization.trim().slice(0, 140);
    }
    if (typeof body.contactName === 'string' && body.contactName.trim().length >= 2) {
      target.contactName = body.contactName.trim().slice(0, 120);
    }
    if (typeof body.notes === 'string') {
      target.notes = body.notes.trim().slice(0, 1000);
    }
    if (typeof body.followUpDate === 'string') {
      target.followUpDate = body.followUpDate.trim().slice(0, 30);
      changes.push('jadwal tindak lanjut diperbarui');
    }
    if (typeof body.website === 'string') {
      target.website = body.website.trim().slice(0, 240);
    }
    if (typeof body.publicContact === 'string') {
      target.publicContact = body.publicContact.trim().slice(0, 200);
    }
    if (typeof body.industry === 'string') {
      target.industry = body.industry.trim().slice(0, 120);
    }
    if (typeof body.location === 'string') {
      target.location = body.location.trim().slice(0, 120);
    }
    if (typeof body.organizationSize === 'string') {
      target.organizationSize = body.organizationSize.trim().slice(0, 100);
    }
    if (typeof body.potentialNeeds === 'string') {
      target.potentialNeeds = body.potentialNeeds.trim().slice(0, 500);
    }
    if (typeof body.recommendedSolution === 'string') {
      target.recommendedSolution = body.recommendedSolution.trim().slice(0, 240);
    }
    if (typeof body.sourceLabel === 'string' && body.sourceLabel.trim()) {
      target.sourceLabel = body.sourceLabel.trim().slice(0, 100);
    }

    const now = new Date().toISOString();
    target.updatedAt = now;

    store.activities.push({
      id: crypto.randomUUID(),
      title:
        changes.length > 0
          ? `Prospek ${target.organization} diperbarui (${changes.join(', ')})`
          : `Detail prospek ${target.organization} diperbarui`,
      category: target.category,
      actor: req.ownerUser?.name || 'CEO Ade',
      status: target.stage === 'Berhasil' ? 'Selesai' : 'Berjalan',
      leadId: target.id,
      createdAt: now,
    });
    writeStore(store);

    res.json(buildDashboardSummary(store));
  });

  // Protected: Record follow-up result and next action date
  app.post('/api/leads/:id/follow-up', requireOwnerAuth, (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const { resultSummary, nextFollowUpDate, outcome, nextStage, lostReason, lostReasonNotes } =
      req.body ?? {};
    if (typeof resultSummary !== 'string' || resultSummary.trim().length < 3) {
      res.status(400).json({ error: 'Ringkasan hasil tindak lanjut minimal 3 karakter.' });
      return;
    }
    if (!VALID_FOLLOWUP_OUTCOMES.includes(outcome)) {
      res.status(400).json({ error: 'Hasil tindak lanjut tidak valid.' });
      return;
    }

    const store = readStore();
    const target = store.leads.find((l) => l.id === id);
    if (!target) {
      res.status(404).json({ error: 'Data prospek tidak ditemukan.' });
      return;
    }

    if (nextStage !== undefined && nextStage !== '') {
      if (!VALID_STAGES.includes(nextStage)) {
        res.status(400).json({ error: 'Tahap pipeline tujuan tidak valid.' });
        return;
      }
      if (nextStage === 'Tidak Lanjut' && !VALID_LOST_REASONS.includes(lostReason)) {
        res.status(400).json({
          error: 'Alasan kegagalan wajib diisi saat menandai Tidak Lanjut.',
        });
        return;
      }
      target.stage = nextStage;
      target.closingProbability = defaultProbabilityForStage(nextStage);
      if (nextStage === 'Tidak Lanjut') {
        target.lostReason = lostReason;
        target.lostReasonNotes =
          typeof lostReasonNotes === 'string' ? lostReasonNotes.trim().slice(0, 500) : '';
        target.lostAt = target.lostAt || new Date().toISOString();
        target.closingProbability = 0;
        target.actualRevenue = 0;
        target.collectedRevenue = 0;
      } else {
        target.lostReason = undefined;
        target.lostReasonNotes = '';
        target.lostAt = undefined;
        if (nextStage === 'Berhasil') {
          if (target.actualRevenue === 0) {
            target.actualRevenue = target.estimatedValue;
          }
        } else {
          target.actualRevenue = 0;
          target.collectedRevenue = 0;
        }
      }
    }

    const now = new Date().toISOString();
    const cleanNextDate =
      typeof nextFollowUpDate === 'string' ? nextFollowUpDate.trim().slice(0, 30) : '';

    target.followUpDate = cleanNextDate;
    target.followUpHistory.push({
      id: crypto.randomUUID(),
      recordedAt: now,
      resultSummary: resultSummary.trim().slice(0, 600),
      nextFollowUpDate: cleanNextDate,
      outcome,
      actor: req.ownerUser?.name || 'CEO Ade',
    });
    target.updatedAt = now;

    store.activities.push({
      id: crypto.randomUUID(),
      title: `Tindak lanjut ${target.organization} (${outcome}): ${resultSummary.trim().slice(0, 90)}`,
      category: target.category,
      actor: req.ownerUser?.name || 'CEO Ade',
      status: 'Selesai',
      leadId: target.id,
      createdAt: now,
    });
    writeStore(store);

    res.status(201).json(buildDashboardSummary(store));
  });

  // Protected: AI Sales Assistant for a saved lead
  app.post('/api/leads/:id/sales-assistant', requireOwnerAuth, async (req: AuthenticatedRequest, res) => {
    if (!isGeminiConfigured()) {
      res.status(400).json({
        error: 'GEMINI_API_KEY belum terpasang pada panel Settings > Secrets.',
      });
      return;
    }
    const { id } = req.params;
    const store = readStore();
    const target = store.leads.find((l) => l.id === id);
    if (!target) {
      res.status(404).json({ error: 'Data prospek tidak ditemukan.' });
      return;
    }

    try {
      const relatedProposals = store.proposals.filter(
        (p) =>
          p.leadId === target.id ||
          p.customerName.toLowerCase() === target.organization.toLowerCase()
      );
      const advice = await generateLeadSalesAssistant(target, relatedProposals);
      target.salesAssistant = advice;
      target.updatedAt = advice.generatedAt;

      store.activities.push({
        id: crypto.randomUUID(),
        title: `Asisten Penjualan AI menyusun strategi closing & mitigasi risiko untuk ${target.organization}`,
        category: target.category,
        actor: 'CMO Gemini',
        status: 'Selesai',
        leadId: target.id,
        createdAt: advice.generatedAt,
      });
      writeStore(store);

      res.json(buildDashboardSummary(store));
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Gagal menjalankan Asisten Penjualan AI.';
      res.status(502).json({ error: message });
    }
  });

  // Protected: Generate AI Recommendation & Outreach Draft for a saved lead
  app.post('/api/leads/:id/recommend', requireOwnerAuth, async (req: AuthenticatedRequest, res) => {
    if (!isGeminiConfigured()) {
      res.status(400).json({
        error: 'GEMINI_API_KEY belum terpasang pada panel Settings > Secrets.',
      });
      return;
    }

    const { id } = req.params;
    const store = readStore();
    const target = store.leads.find((l) => l.id === id);
    if (!target) {
      res.status(404).json({ error: 'Data prospek tidak ditemukan.' });
      return;
    }

    try {
      const generated = await generateLeadRecommendation(target);
      const now = new Date().toISOString();
      target.leadScore = generated.leadScore;
      target.aiRecommendation = generated.aiRecommendation;
      target.updatedAt = now;

      store.activities.push({
        id: crypto.randomUUID(),
        title: `Rekomendasi & draf pendekatan AI dibuat untuk ${target.organization} (Menunggu Persetujuan CEO)`,
        category: target.category,
        actor: req.ownerUser?.name || 'CMO Gemini',
        status: 'Menunggu',
        leadId: target.id,
        createdAt: now,
      });
      writeStore(store);

      res.json(buildDashboardSummary(store));
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Gagal menghasilkan rekomendasi AI untuk prospek.';
      res.status(502).json({ error: message });
    }
  });

  // Protected: CEO Approval for Lead Outreach Draft
  app.patch('/api/leads/:id/draft-approval', requireOwnerAuth, (req, res) => {
    const { id } = req.params;
    const { approvalStatus, ceoNote } = req.body ?? {};
    if (!VALID_APPROVAL_STATUSES.includes(approvalStatus)) {
      res.status(400).json({ error: 'Status persetujuan CEO tidak valid.' });
      return;
    }

    const store = readStore();
    const target = store.leads.find((l) => l.id === id);
    if (!target || !target.aiRecommendation) {
      res.status(404).json({ error: 'Draf rekomendasi prospek tidak ditemukan.' });
      return;
    }

    const now = new Date().toISOString();
    target.aiRecommendation.approvalStatus = approvalStatus;
    target.aiRecommendation.ceoNote =
      typeof ceoNote === 'string' ? ceoNote.trim().slice(0, 500) : '';
    if (approvalStatus === 'Disetujui CEO') {
      target.aiRecommendation.approvedAt = now;
    }
    target.updatedAt = now;

    store.activities.push({
      id: crypto.randomUUID(),
      title: `Keputusan CEO Ade atas draf ${target.organization}: ${approvalStatus}`,
      category: target.category,
      actor: 'CEO Ade',
      status: approvalStatus === 'Disetujui CEO' ? 'Selesai' : 'Berjalan',
      leadId: target.id,
      createdAt: now,
    });
    writeStore(store);

    res.json(buildDashboardSummary(store));
  });

  // Protected: Delete lead
  app.delete('/api/leads/:id', requireOwnerAuth, (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const store = readStore();
    const existingIndex = store.leads.findIndex((l) => l.id === id);
    if (existingIndex === -1) {
      res.status(404).json({ error: 'Data prospek tidak ditemukan.' });
      return;
    }
    const [removed] = store.leads.splice(existingIndex, 1);
    store.activities.push({
      id: crypto.randomUUID(),
      title: `Prospek dihapus: ${removed.organization}`,
      category: removed.category,
      actor: req.ownerUser?.name || 'CEO Ade',
      status: 'Selesai',
      createdAt: new Date().toISOString(),
    });
    writeStore(store);
    res.json(buildDashboardSummary(store));
  });

  // Protected: Proposals Tracker CRUD + Attachments + History
  app.post('/api/proposals', requireOwnerAuth, (req: AuthenticatedRequest, res) => {
    const {
      leadId,
      title,
      customerName,
      service,
      value,
      submissionDate,
      validUntil,
      status,
      notes,
    } = req.body ?? {};

    if (typeof title !== 'string' || title.trim().length < 3) {
      res.status(400).json({ error: 'Judul proposal minimal 3 karakter.' });
      return;
    }
    if (typeof customerName !== 'string' || customerName.trim().length < 2) {
      res.status(400).json({ error: 'Nama pelanggan/organisasi wajib diisi.' });
      return;
    }
    const numericVal = Number(value ?? 0);
    if (!Number.isFinite(numericVal) || numericVal < 0) {
      res.status(400).json({ error: 'Nilai proposal harus non-negatif.' });
      return;
    }

    const safeStatus: ProposalStatus = VALID_PROPOSAL_STATUSES.includes(status)
      ? status
      : 'Draf';
    const now = new Date().toISOString();
    const proposal: ProposalRecord = {
      id: crypto.randomUUID(),
      leadId: typeof leadId === 'string' && leadId.trim() ? leadId.trim() : undefined,
      title: title.trim().slice(0, 160),
      customerName: customerName.trim().slice(0, 140),
      service:
        typeof service === 'string' && service.trim()
          ? service.trim().slice(0, 160)
          : 'Solusi Kesehatan Finansial Cuanza',
      value: Math.round(numericVal),
      submissionDate:
        typeof submissionDate === 'string' && submissionDate.trim()
          ? submissionDate.trim().slice(0, 30)
          : now.slice(0, 10),
      validUntil:
        typeof validUntil === 'string' ? validUntil.trim().slice(0, 30) : '',
      status: safeStatus,
      notes: typeof notes === 'string' ? notes.trim().slice(0, 1000) : '',
      ceoApprovedAt: safeStatus === 'Disetujui CEO' ? now : undefined,
      attachments: [],
      history: [
        {
          id: crypto.randomUUID(),
          timestamp: now,
          status: safeStatus,
          note: 'Proposal dibuat di Pelacak Proposal CRM.',
          actor: req.ownerUser?.name || 'CEO Ade',
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    const store = readStore();
    store.proposals.push(proposal);
    store.activities.push({
      id: crypto.randomUUID(),
      title: `Proposal baru dicatat: ${proposal.title} (${proposal.customerName})`,
      category: 'Umum',
      actor: req.ownerUser?.name || 'CEO Ade',
      status: 'Berjalan',
      leadId: proposal.leadId,
      createdAt: now,
    });
    writeStore(store);
    res.status(201).json(buildDashboardSummary(store));
  });

  app.patch('/api/proposals/:id', requireOwnerAuth, (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const { title, customerName, service, value, submissionDate, validUntil, status, notes, historyNote } =
      req.body ?? {};
    const store = readStore();
    const target = store.proposals.find((p) => p.id === id);
    if (!target) {
      res.status(404).json({ error: 'Proposal tidak ditemukan.' });
      return;
    }

    const now = new Date().toISOString();
    let statusChanged = false;

    if (typeof title === 'string' && title.trim().length >= 3) {
      target.title = title.trim().slice(0, 160);
    }
    if (typeof customerName === 'string' && customerName.trim().length >= 2) {
      target.customerName = customerName.trim().slice(0, 140);
    }
    if (typeof service === 'string') {
      target.service = service.trim().slice(0, 160);
    }
    if (value !== undefined) {
      const val = Number(value);
      if (!Number.isFinite(val) || val < 0) {
        res.status(400).json({ error: 'Nilai proposal harus non-negatif.' });
        return;
      }
      target.value = Math.round(val);
    }
    if (typeof submissionDate === 'string') {
      target.submissionDate = submissionDate.trim().slice(0, 30);
    }
    if (typeof validUntil === 'string') {
      target.validUntil = validUntil.trim().slice(0, 30);
    }
    if (typeof notes === 'string') {
      target.notes = notes.trim().slice(0, 1000);
    }
    if (status !== undefined) {
      if (!VALID_PROPOSAL_STATUSES.includes(status)) {
        res.status(400).json({ error: 'Status proposal tidak valid.' });
        return;
      }
      if (target.status !== status) {
        statusChanged = true;
        target.status = status;
        if (status === 'Disetujui CEO') {
          target.ceoApprovedAt = now;
        }
      }
    }

    if (statusChanged || (typeof historyNote === 'string' && historyNote.trim())) {
      target.history.push({
        id: crypto.randomUUID(),
        timestamp: now,
        status: target.status,
        note:
          typeof historyNote === 'string' && historyNote.trim()
            ? historyNote.trim().slice(0, 400)
            : `Status proposal diperbarui menjadi ${target.status}.`,
        actor: req.ownerUser?.name || 'CEO Ade',
      });
    }

    target.updatedAt = now;
    store.activities.push({
      id: crypto.randomUUID(),
      title: `Proposal ${target.title} diperbarui (${target.status})`,
      category: 'Umum',
      actor: req.ownerUser?.name || 'CEO Ade',
      status: target.status === 'Disetujui Klien' ? 'Selesai' : 'Berjalan',
      leadId: target.leadId,
      createdAt: now,
    });
    writeStore(store);
    res.json(buildDashboardSummary(store));
  });

  app.post('/api/proposals/:id/attachments', requireOwnerAuth, (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const { name, externalUrl, mimeType, contentBase64, note } = req.body ?? {};
    const store = readStore();
    const target = store.proposals.find((p) => p.id === id);
    if (!target) {
      res.status(404).json({ error: 'Proposal tidak ditemukan.' });
      return;
    }

    if (typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'Nama lampiran wajib diisi.' });
      return;
    }

    const now = new Date().toISOString();
    const safeDisplayName = path.basename(name.trim()).slice(0, 120);
    const attachmentId = crypto.randomUUID();
    let attachment: ProposalAttachment;

    if (externalUrl) {
      if (!isValidHttpUrl(externalUrl)) {
        res.status(400).json({ error: 'URL lampiran harus menggunakan skema http/https yang valid.' });
        return;
      }
      attachment = {
        id: attachmentId,
        name: safeDisplayName,
        mimeType: 'text/uri-list',
        sizeBytes: 0,
        externalUrl: externalUrl.trim().slice(0, 400),
        uploadedAt: now,
        note: typeof note === 'string' ? note.trim().slice(0, 300) : '',
      };
    } else if (typeof contentBase64 === 'string' && contentBase64.length > 0) {
      const safeMime = typeof mimeType === 'string' ? mimeType.trim() : '';
      if (!ALLOWED_ATTACHMENT_MIMES.has(safeMime)) {
        res.status(400).json({
          error: 'Format dokumen yang diizinkan hanya PDF, DOCX, XLSX, atau TXT.',
        });
        return;
      }
      const buffer = Buffer.from(contentBase64, 'base64');
      if (buffer.length === 0 || buffer.length > 512 * 1024) {
        res.status(400).json({ error: 'Ukuran berkas lampiran maksimal 500 KB.' });
        return;
      }
      if (!fs.existsSync(ATTACH_DIR)) {
        fs.mkdirSync(ATTACH_DIR, { recursive: true });
      }
      const ext = path.extname(safeDisplayName).replace(/[^a-zA-Z0-9.]/g, '').slice(0, 10) || '.bin';
      const storedFileName = `${attachmentId}${ext}`;
      const resolvedPath = path.resolve(ATTACH_DIR, storedFileName);
      if (!resolvedPath.startsWith(ATTACH_DIR + path.sep)) {
        res.status(400).json({ error: 'Nama berkas tidak valid.' });
        return;
      }
      fs.writeFileSync(resolvedPath, buffer);
      attachment = {
        id: attachmentId,
        name: safeDisplayName,
        mimeType: safeMime,
        sizeBytes: buffer.length,
        storedFileName,
        uploadedAt: now,
        note: typeof note === 'string' ? note.trim().slice(0, 300) : '',
      };
    } else {
      res.status(400).json({
        error: 'Berikan tautan dokumen (URL) atau unggah berkas dokumen yang valid.',
      });
      return;
    }

    target.attachments.push(attachment);
    target.history.push({
      id: crypto.randomUUID(),
      timestamp: now,
      status: target.status,
      note: `Lampiran ditambahkan: ${attachment.name}`,
      actor: req.ownerUser?.name || 'CEO Ade',
    });
    target.updatedAt = now;
    writeStore(store);

    res.status(201).json(buildDashboardSummary(store));
  });

  app.get('/api/proposals/:id/attachments/:attId', requireOwnerAuth, (req, res) => {
    const { id, attId } = req.params;
    const store = readStore();
    const target = store.proposals.find((p) => p.id === id);
    const attachment = target?.attachments.find((a) => a.id === attId);
    if (!target || !attachment || !attachment.storedFileName) {
      res.status(404).json({ error: 'Berkas lampiran tidak ditemukan.' });
      return;
    }

    const resolvedPath = path.resolve(ATTACH_DIR, path.basename(attachment.storedFileName));
    if (!resolvedPath.startsWith(ATTACH_DIR + path.sep) || !fs.existsSync(resolvedPath)) {
      res.status(404).json({ error: 'Berkas lampiran tidak tersedia di penyimpanan.' });
      return;
    }

    const safeDownloadName = attachment.name.replace(/[\r\n"\\]/g, '').slice(0, 120) || 'lampiran';
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', attachment.mimeType || 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${safeDownloadName}"`
    );
    res.sendFile(resolvedPath);
  });

  app.delete('/api/proposals/:id', requireOwnerAuth, (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const store = readStore();
    const idx = store.proposals.findIndex((p) => p.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Proposal tidak ditemukan.' });
      return;
    }
    const [removed] = store.proposals.splice(idx, 1);
    for (const att of removed.attachments) {
      if (att.storedFileName) {
        const resolved = path.resolve(ATTACH_DIR, path.basename(att.storedFileName));
        if (resolved.startsWith(ATTACH_DIR + path.sep) && fs.existsSync(resolved)) {
          fs.unlinkSync(resolved);
        }
      }
    }
    store.activities.push({
      id: crypto.randomUUID(),
      title: `Proposal dihapus: ${removed.title}`,
      category: 'Umum',
      actor: req.ownerUser?.name || 'CEO Ade',
      status: 'Selesai',
      createdAt: new Date().toISOString(),
    });
    writeStore(store);
    res.json(buildDashboardSummary(store));
  });

  // Protected: Periodic AI Analysis of Lost Deals
  app.post('/api/crm/lost-deals/analyze', requireOwnerAuth, async (req: AuthenticatedRequest, res) => {
    if (!isGeminiConfigured()) {
      res.status(400).json({
        error: 'GEMINI_API_KEY belum terpasang pada panel Settings > Secrets.',
      });
      return;
    }
    const store = readStore();
    const lostLeads = store.leads.filter((l) => l.stage === 'Tidak Lanjut');
    if (lostLeads.length === 0) {
      res.status(400).json({
        error: 'Belum ada peluang berstatus Tidak Lanjut untuk dianalisis secara periodik.',
      });
      return;
    }

    try {
      const generated = await generateLostDealPeriodicAnalysis(lostLeads);
      const record: LostDealAnalysisRecord = {
        id: crypto.randomUUID(),
        ...generated,
      };
      store.lostDealAnalyses.push(record);
      store.activities.push({
        id: crypto.randomUUID(),
        title: `Analisis periodik deal tidak lanjut dibuat (${record.totalLostDeals} peluang)`,
        category: 'Umum',
        actor: req.ownerUser?.name || 'CMO Gemini',
        status: 'Selesai',
        createdAt: record.analyzedAt,
      });
      writeStore(store);
      res.status(201).json(buildDashboardSummary(store));
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Gagal menganalisis peluang Tidak Lanjut dengan Gemini.';
      res.status(502).json({ error: message });
    }
  });

  // Protected: Create priority task
  app.post('/api/tasks', requireOwnerAuth, (req: AuthenticatedRequest, res) => {
    const { title, module, dueDate, priority } = req.body ?? {};
    if (typeof title !== 'string' || title.trim().length < 2) {
      res.status(400).json({ error: 'Judul tugas minimal 2 karakter.' });
      return;
    }

    const safePriority = VALID_PRIORITIES.includes(priority) ? priority : 'Sedang';
    const now = new Date().toISOString();
    const newTask: PriorityTask = {
      id: crypto.randomUUID(),
      title: title.trim().slice(0, 140),
      module: typeof module === 'string' && module.trim() ? module.trim().slice(0, 60) : 'Ringkasan Eksekutif',
      dueDate: typeof dueDate === 'string' && dueDate.trim() ? dueDate.trim().slice(0, 30) : now.slice(0, 10),
      priority: safePriority,
      completed: false,
      createdAt: now,
    };

    const store = readStore();
    store.tasks.push(newTask);
    store.activities.push({
      id: crypto.randomUUID(),
      title: `Tugas prioritas baru: ${newTask.title}`,
      category: 'Umum',
      actor: req.ownerUser?.name || 'Pemilik & CMO',
      status: 'Menunggu',
      createdAt: now,
    });
    writeStore(store);

    res.status(201).json(buildDashboardSummary(store));
  });

  // Protected: Toggle priority task completion
  app.patch('/api/tasks/:id', requireOwnerAuth, (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const { completed } = req.body ?? {};
    if (typeof completed !== 'boolean') {
      res.status(400).json({ error: 'Status penyelesaian tugas tidak valid.' });
      return;
    }

    const store = readStore();
    const task = store.tasks.find((t) => t.id === id);
    if (!task) {
      res.status(404).json({ error: 'Tugas tidak ditemukan.' });
      return;
    }

    task.completed = completed;
    store.activities.push({
      id: crypto.randomUUID(),
      title: `${completed ? 'Menyelesaikan' : 'Membuka kembali'} tugas: ${task.title}`,
      category: 'Umum',
      actor: req.ownerUser?.name || 'Pemilik & CMO',
      status: completed ? 'Selesai' : 'Berjalan',
      createdAt: new Date().toISOString(),
    });
    writeStore(store);

    res.json(buildDashboardSummary(store));
  });

  // Protected: Delete task
  app.delete('/api/tasks/:id', requireOwnerAuth, (req, res) => {
    const { id } = req.params;
    const store = readStore();
    const idx = store.tasks.findIndex((t) => t.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Tugas tidak ditemukan.' });
      return;
    }
    store.tasks.splice(idx, 1);
    writeStore(store);
    res.json(buildDashboardSummary(store));
  });

  // Protected: Server-side Gemini API connectivity check
  app.post('/api/ai/status-check', requireOwnerAuth, async (_req, res) => {
    if (!isGeminiConfigured()) {
      res.status(400).json({
        error: 'GEMINI_API_KEY belum terpasang pada panel Settings > Secrets.',
      });
      return;
    }

    try {
      const result = await testServerGeminiConnectivity();
      res.json(result);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Gagal menghubungi layanan Gemini API.';
      res.status(502).json({ error: message });
    }
  });

  // Protected: Generate CMO Strategy Analysis via server-side Gemini API
  app.post('/api/ai/cmo-strategy', requireOwnerAuth, async (req: AuthenticatedRequest, res) => {
    if (!isGeminiConfigured()) {
      res.status(400).json({
        error: 'GEMINI_API_KEY belum terpasang pada panel Settings > Secrets.',
      });
      return;
    }

    const { mode, prompt, focusSegment } = req.body ?? {};
    if (!VALID_STRATEGY_MODES.includes(mode)) {
      res.status(400).json({ error: 'Mode analisis strategi tidak valid.' });
      return;
    }
    if (typeof prompt !== 'string' || prompt.trim().length < 8) {
      res.status(400).json({
        error: 'Masukkan arahan atau pertanyaan strategis minimal 8 karakter.',
      });
      return;
    }

    const safePrompt = prompt.trim().slice(0, 2000);
    const safeSegment =
      typeof focusSegment === 'string' && focusSegment.trim()
        ? focusSegment.trim().slice(0, 120)
        : 'Semua Segmen (B2B & B2C)';

    try {
      const store = readStore();
      const dashboardData = buildDashboardSummary(store);

      const analysis = await generateCmoStrategyAnalysis({
        mode,
        prompt: safePrompt,
        focusSegment: safeSegment,
        dashboardData,
      });

      const now = new Date().toISOString();
      const record: StrategyBriefRecord = {
        id: crypto.randomUUID(),
        mode,
        prompt: safePrompt,
        focusSegment: safeSegment,
        analysis,
        approvalStatus: 'Menunggu Persetujuan CEO',
        ceoNote: '',
        createdAt: now,
      };

      store.strategyBriefs.push(record);
      store.activities.push({
        id: crypto.randomUUID(),
        title: `Brief CMO dibuat (Menunggu Persetujuan CEO): ${analysis.headline}`,
        category: 'Umum',
        actor: req.ownerUser?.name || 'CMO Gemini',
        status: 'Menunggu',
        createdAt: now,
      });
      writeStore(store);

      res.status(201).json({
        brief: record,
        dashboard: buildDashboardSummary(store),
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Gagal menghasilkan analisis CMO dari Gemini API.';
      res.status(502).json({ error: message });
    }
  });

  // Protected: CEO Approval for Strategy Brief
  app.patch('/api/ai/cmo-strategy/:id/approval', requireOwnerAuth, (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const { approvalStatus, ceoNote } = req.body ?? {};
    if (!VALID_APPROVAL_STATUSES.includes(approvalStatus)) {
      res.status(400).json({ error: 'Status persetujuan CEO tidak valid.' });
      return;
    }

    const store = readStore();
    const target = store.strategyBriefs.find((b) => b.id === id);
    if (!target) {
      res.status(404).json({ error: 'Brief strategi tidak ditemukan.' });
      return;
    }

    const now = new Date().toISOString();
    target.approvalStatus = approvalStatus;
    target.ceoNote = typeof ceoNote === 'string' ? ceoNote.trim().slice(0, 500) : '';
    if (approvalStatus === 'Disetujui CEO') {
      target.approvedAt = now;
    }

    store.activities.push({
      id: crypto.randomUUID(),
      title: `Keputusan CEO (${approvalStatus}): ${target.analysis.headline}`,
      category: 'Umum',
      actor: 'CEO Ade',
      status: approvalStatus === 'Disetujui CEO' ? 'Selesai' : 'Berjalan',
      createdAt: now,
    });
    writeStore(store);
    res.json(buildDashboardSummary(store));
  });

  // Protected: Delete saved CMO Strategy Brief
  app.delete('/api/ai/cmo-strategy/:id', requireOwnerAuth, (req, res) => {
    const { id } = req.params;
    const store = readStore();
    const idx = store.strategyBriefs.findIndex((b) => b.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Brief strategi tidak ditemukan.' });
      return;
    }
    store.strategyBriefs.splice(idx, 1);
    writeStore(store);
    res.json(buildDashboardSummary(store));
  });

  // Protected: Generate Grounded CMO Domain Report (Market Intelligence, B2B/Partnership, Training, B2C/Consultation, Performance)
  app.post('/api/ai/cmo-report', requireOwnerAuth, async (req: AuthenticatedRequest, res) => {
    if (!isGeminiConfigured()) {
      res.status(400).json({
        error: 'GEMINI_API_KEY belum terpasang pada panel Settings > Secrets.',
      });
      return;
    }

    const { domain, query, focusArea, useSearchGrounding } = req.body ?? {};
    if (!VALID_DOMAINS.includes(domain)) {
      res.status(400).json({ error: 'Domain intelijen CMO tidak valid.' });
      return;
    }
    if (typeof query !== 'string' || query.trim().length < 6) {
      res.status(400).json({
        error: 'Masukkan topik riset atau arahan minimal 6 karakter.',
      });
      return;
    }

    const safeQuery = query.trim().slice(0, 2000);
    const safeFocus =
      typeof focusArea === 'string' && focusArea.trim()
        ? focusArea.trim().slice(0, 140)
        : 'Pasar Indonesia (B2B & B2C)';
    const enableSearch =
      domain === 'performance_analysis' ? false : Boolean(useSearchGrounding);

    try {
      const store = readStore();
      const dashboardData = buildDashboardSummary(store);

      const generated = await generateCmoDomainReport({
        domain,
        query: safeQuery,
        focusArea: safeFocus,
        useSearchGrounding: enableSearch,
        dashboardData,
      });

      const record: CmoReportRecord = {
        id: crypto.randomUUID(),
        domain,
        query: safeQuery,
        focusArea: safeFocus,
        researchedAt: generated.researchedAt,
        useSearchGrounding: enableSearch,
        sourceLinks: generated.sourceLinks,
        approvalStatus: 'Menunggu Persetujuan CEO',
        ceoNote: '',
        report: generated.report,
      };

      store.cmoReports.push(record);
      store.activities.push({
        id: crypto.randomUUID(),
        title: `Laporan CMO dibuat (Menunggu Persetujuan CEO): ${generated.report.title}`,
        category:
          domain === 'training_strategy'
            ? 'training'
            : domain === 'b2c_consultation'
              ? 'consultation'
              : domain === 'b2b_partnership'
                ? 'partnership'
                : 'Umum',
        actor: req.ownerUser?.name || 'CMO Gemini',
        status: 'Menunggu',
        createdAt: generated.researchedAt,
      });
      writeStore(store);

      res.status(201).json({
        report: record,
        dashboard: buildDashboardSummary(store),
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Gagal menghasilkan laporan CMO dari Gemini API.';
      res.status(502).json({ error: message });
    }
  });

  // Protected: CEO Approval for CMO Domain Report
  app.patch('/api/ai/cmo-report/:id/approval', requireOwnerAuth, (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const { approvalStatus, ceoNote } = req.body ?? {};
    if (!VALID_APPROVAL_STATUSES.includes(approvalStatus)) {
      res.status(400).json({ error: 'Status persetujuan CEO tidak valid.' });
      return;
    }

    const store = readStore();
    const target = store.cmoReports.find((r) => r.id === id);
    if (!target) {
      res.status(404).json({ error: 'Laporan CMO tidak ditemukan.' });
      return;
    }

    const now = new Date().toISOString();
    target.approvalStatus = approvalStatus;
    target.ceoNote = typeof ceoNote === 'string' ? ceoNote.trim().slice(0, 500) : '';
    if (approvalStatus === 'Disetujui CEO') {
      target.approvedAt = now;
    }

    store.activities.push({
      id: crypto.randomUUID(),
      title: `Keputusan CEO (${approvalStatus}): ${target.report.title}`,
      category: 'Umum',
      actor: 'CEO Ade',
      status: approvalStatus === 'Disetujui CEO' ? 'Selesai' : 'Berjalan',
      createdAt: now,
    });
    writeStore(store);
    res.json(buildDashboardSummary(store));
  });

  // Protected: Delete CMO Domain Report
  app.delete('/api/ai/cmo-report/:id', requireOwnerAuth, (req, res) => {
    const { id } = req.params;
    const store = readStore();
    const idx = store.cmoReports.findIndex((r) => r.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Laporan CMO tidak ditemukan.' });
      return;
    }
    store.cmoReports.splice(idx, 1);
    writeStore(store);
    res.json(buildDashboardSummary(store));
  });

  // Protected: Campaigns CRUD
  app.post('/api/campaigns', requireOwnerAuth, (req: AuthenticatedRequest, res) => {
    const {
      name,
      objective,
      audience,
      product,
      channel,
      segment,
      startDate,
      endDate,
      budget,
      actualSpend,
      status,
      notes,
    } = req.body ?? {};

    if (typeof name !== 'string' || name.trim().length < 3) {
      res.status(400).json({ error: 'Nama kampanye minimal 3 karakter.' });
      return;
    }
    if (!ALL_LEAD_SOURCES.includes(channel)) {
      res.status(400).json({ error: 'Kanal kampanye tidak valid.' });
      return;
    }
    const safeSegment: CampaignRecord['segment'] =
      segment === 'B2B' || segment === 'B2C' || segment === 'Keduanya'
        ? segment
        : 'Keduanya';
    const safeStatus: CampaignStatus = VALID_CAMPAIGN_STATUSES.includes(status)
      ? status
      : 'Direncanakan';

    const numBudget = Number(budget ?? 0);
    if (!Number.isFinite(numBudget) || numBudget < 0) {
      res.status(400).json({ error: 'Anggaran kampanye harus non-negatif.' });
      return;
    }

    let safeActualSpend: number | null = null;
    if (actualSpend !== null && actualSpend !== undefined && actualSpend !== '') {
      const parsedSpend = Number(actualSpend);
      if (!Number.isFinite(parsedSpend) || parsedSpend < 0) {
        res.status(400).json({ error: 'Biaya aktual kampanye harus non-negatif.' });
        return;
      }
      safeActualSpend = Math.round(parsedSpend);
    }

    const now = new Date().toISOString();
    const record: CampaignRecord = {
      id: crypto.randomUUID(),
      name: name.trim().slice(0, 140),
      objective:
        typeof objective === 'string' ? objective.trim().slice(0, 240) : '',
      audience: typeof audience === 'string' ? audience.trim().slice(0, 180) : '',
      product:
        typeof product === 'string' && product.trim()
          ? product.trim().slice(0, 160)
          : 'Solusi Kesehatan Finansial Cuanza',
      channel,
      segment: safeSegment,
      startDate: typeof startDate === 'string' ? startDate.trim().slice(0, 20) : '',
      endDate: typeof endDate === 'string' ? endDate.trim().slice(0, 20) : '',
      budget: Math.round(numBudget),
      actualSpend: safeActualSpend,
      status: safeStatus,
      notes: typeof notes === 'string' ? notes.trim().slice(0, 800) : '',
      createdAt: now,
      updatedAt: now,
    };

    const store = readStore();
    store.campaigns.push(record);
    store.activities.push({
      id: crypto.randomUUID(),
      title: `Kampanye baru dibuat: ${record.name} (${record.channel})`,
      category: 'Umum',
      actor: req.ownerUser?.name || 'CEO Ade',
      status: record.status === 'Selesai' ? 'Selesai' : 'Berjalan',
      createdAt: now,
    });
    writeStore(store);

    res.status(201).json(buildDashboardSummary(store));
  });

  app.patch('/api/campaigns/:id', requireOwnerAuth, (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const body = req.body ?? {};
    const store = readStore();
    const target = store.campaigns.find((c) => c.id === id);
    if (!target) {
      res.status(404).json({ error: 'Kampanye tidak ditemukan.' });
      return;
    }

    if (typeof body.name === 'string' && body.name.trim().length >= 3) {
      target.name = body.name.trim().slice(0, 140);
    }
    if (typeof body.objective === 'string') {
      target.objective = body.objective.trim().slice(0, 240);
    }
    if (typeof body.audience === 'string') {
      target.audience = body.audience.trim().slice(0, 180);
    }
    if (typeof body.product === 'string' && body.product.trim()) {
      target.product = body.product.trim().slice(0, 160);
    }
    if (body.channel !== undefined) {
      if (!ALL_LEAD_SOURCES.includes(body.channel)) {
        res.status(400).json({ error: 'Kanal kampanye tidak valid.' });
        return;
      }
      target.channel = body.channel;
    }
    if (
      body.segment === 'B2B' ||
      body.segment === 'B2C' ||
      body.segment === 'Keduanya'
    ) {
      target.segment = body.segment;
    }
    if (typeof body.startDate === 'string') {
      target.startDate = body.startDate.trim().slice(0, 20);
    }
    if (typeof body.endDate === 'string') {
      target.endDate = body.endDate.trim().slice(0, 20);
    }
    if (body.budget !== undefined) {
      const b = Number(body.budget);
      if (!Number.isFinite(b) || b < 0) {
        res.status(400).json({ error: 'Anggaran harus non-negatif.' });
        return;
      }
      target.budget = Math.round(b);
    }
    if (body.actualSpend !== undefined) {
      if (body.actualSpend === null || body.actualSpend === '') {
        target.actualSpend = null;
      } else {
        const s = Number(body.actualSpend);
        if (!Number.isFinite(s) || s < 0) {
          res.status(400).json({ error: 'Biaya aktual harus non-negatif.' });
          return;
        }
        target.actualSpend = Math.round(s);
      }
    }
    if (body.status !== undefined) {
      if (!VALID_CAMPAIGN_STATUSES.includes(body.status)) {
        res.status(400).json({ error: 'Status kampanye tidak valid.' });
        return;
      }
      target.status = body.status;
    }
    if (typeof body.notes === 'string') {
      target.notes = body.notes.trim().slice(0, 800);
    }

    const now = new Date().toISOString();
    target.updatedAt = now;
    store.activities.push({
      id: crypto.randomUUID(),
      title: `Kampanye diperbarui: ${target.name} (${target.status})`,
      category: 'Umum',
      actor: req.ownerUser?.name || 'CEO Ade',
      status: target.status === 'Selesai' ? 'Selesai' : 'Berjalan',
      createdAt: now,
    });
    writeStore(store);

    res.json(buildDashboardSummary(store));
  });

  app.delete('/api/campaigns/:id', requireOwnerAuth, (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const store = readStore();
    const idx = store.campaigns.findIndex((c) => c.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Kampanye tidak ditemukan.' });
      return;
    }
    const [removed] = store.campaigns.splice(idx, 1);
    for (const lead of store.leads) {
      if (lead.campaignId === id) {
        lead.campaignId = undefined;
      }
    }
    store.activities.push({
      id: crypto.randomUUID(),
      title: `Kampanye dihapus: ${removed.name}`,
      category: 'Umum',
      actor: req.ownerUser?.name || 'CEO Ade',
      status: 'Selesai',
      createdAt: new Date().toISOString(),
    });
    writeStore(store);
    res.json(buildDashboardSummary(store));
  });

  // Protected: AI Business Intelligence Q&A (strictly grounded on actual DB metrics)
  app.post('/api/bi/ask', requireOwnerAuth, async (req: AuthenticatedRequest, res) => {
    if (!isGeminiConfigured()) {
      res.status(400).json({
        error: 'GEMINI_API_KEY belum terpasang pada panel Settings > Secrets.',
      });
      return;
    }

    const { question, filters } = req.body ?? {};
    if (typeof question !== 'string' || question.trim().length < 6) {
      res.status(400).json({
        error: 'Masukkan pertanyaan Business Intelligence minimal 6 karakter.',
      });
      return;
    }

    const safeQuestion = question.trim().slice(0, 1000);
    const safeFilters = sanitizeBiFilters(filters);

    try {
      const store = readStore();
      const metrics = computeBiMetrics({
        leads: store.leads,
        proposals: store.proposals,
        campaigns: store.campaigns,
        filters: safeFilters,
      });

      const answer = await answerBiExecutiveQuestion({
        question: safeQuestion,
        metrics,
      });

      const insight: BiInsightRecord = {
        id: crypto.randomUUID(),
        question: safeQuestion,
        periodLabel: metrics.periodLabel,
        filtersSnapshot: safeFilters,
        verifiedData: answer.verifiedData,
        interpretation: answer.interpretation,
        assumptions: answer.assumptions,
        recommendations: answer.recommendations,
        answeredAt: answer.answeredAt,
      };

      store.biInsights.push(insight);
      store.activities.push({
        id: crypto.randomUUID(),
        title: `Analisis BI Gemini: ${safeQuestion.slice(0, 80)}`,
        category: 'Umum',
        actor: req.ownerUser?.name || 'CMO Gemini',
        status: 'Selesai',
        createdAt: insight.answeredAt,
      });
      writeStore(store);

      res.status(201).json({
        insight,
        dashboard: buildDashboardSummary(store),
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Gagal menjalankan analisis Business Intelligence dengan Gemini.';
      res.status(502).json({ error: message });
    }
  });

  app.delete('/api/bi/insights/:id', requireOwnerAuth, (req, res) => {
    const { id } = req.params;
    const store = readStore();
    const idx = store.biInsights.findIndex((item) => item.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Riwayat analisis BI tidak ditemukan.' });
      return;
    }
    store.biInsights.splice(idx, 1);
    writeStore(store);
    res.json(buildDashboardSummary(store));
  });

  // Protected: Generate Monthly / Quarterly Management Report
  app.post('/api/bi/reports', requireOwnerAuth, async (req: AuthenticatedRequest, res) => {
    const { reportType, title, filters, includeAiSummary } = req.body ?? {};
    if (reportType !== 'Bulanan' && reportType !== 'Kuartalan') {
      res.status(400).json({ error: 'Jenis laporan harus Bulanan atau Kuartalan.' });
      return;
    }

    const wantAi = includeAiSummary !== false;
    if (wantAi && !isGeminiConfigured()) {
      res.status(400).json({
        error: 'GEMINI_API_KEY belum terpasang untuk menyusun narasi AI. Nonaktifkan opsi narasi AI atau pasang kunci di Settings.',
      });
      return;
    }

    const safeFilters = sanitizeBiFilters(filters);
    const store = readStore();
    const snapshot = computeBiMetrics({
      leads: store.leads,
      proposals: store.proposals,
      campaigns: store.campaigns,
      filters: safeFilters,
    });

    try {
      const now = new Date().toISOString();
      const safeTitle =
        typeof title === 'string' && title.trim().length >= 3
          ? title.trim().slice(0, 160)
          : `Laporan Manajemen ${reportType} — ${snapshot.periodLabel}`;

      let narrative: Pick<
        ManagementReportRecord,
        | 'executiveSummary'
        | 'challenges'
        | 'recommendations'
        | 'nextPeriodActions'
        | 'verifiedFacts'
        | 'assumptions'
      >;

      if (wantAi) {
        narrative = await generateManagementReportNarrative({
          reportType,
          metrics: snapshot,
        });
      } else {
        narrative = {
          executiveSummary: `Ringkasan angka aktual ${reportType.toLowerCase()} untuk periode ${snapshot.periodLabel}: ${snapshot.executiveKpis.totalLeads} prospek tercatat, ${snapshot.executiveKpis.wonDeals} deal Berhasil dengan pendapatan terkontrak Rp ${snapshot.executiveKpis.contractedRevenue.toLocaleString('id-ID')} dan pendapatan tertagih Rp ${snapshot.executiveKpis.collectedRevenue.toLocaleString('id-ID')} (di luar weighted pipeline Rp ${snapshot.executiveKpis.weightedPipeline.toLocaleString('id-ID')}).`,
          challenges:
            snapshot.dataSufficiencyWarnings.length > 0
              ? snapshot.dataSufficiencyWarnings
              : ['Evaluasi drop-off pada transisi funnel utama.'],
          recommendations: snapshot.funnel.recommendations,
          nextPeriodActions: [
            'Lakukan validasi pendapatan tertagih dan tindak lanjut prospek prioritas tinggi.',
            'Lengkapi biaya aktual kampanye agar metrik CPL, CAC, dan ROI dapat dihitung akurat.',
          ],
          verifiedFacts: [
            `Total Prospek: ${snapshot.executiveKpis.totalLeads}, Terkualifikasi: ${snapshot.executiveKpis.qualifiedLeads}, Deal Berhasil: ${snapshot.executiveKpis.wonDeals}.`,
            `Pendapatan Tertagih: Rp ${snapshot.executiveKpis.collectedRevenue.toLocaleString('id-ID')} | Terkontrak: Rp ${snapshot.executiveKpis.contractedRevenue.toLocaleString('id-ID')}.`,
          ],
          assumptions: [
            'Laporan dibuat menggunakan ringkasan deterministik tanpa narasi AI tambahan.',
          ],
        };
      }

      const record: ManagementReportRecord = {
        id: crypto.randomUUID(),
        reportType,
        title: safeTitle,
        periodLabel: snapshot.periodLabel,
        filtersSnapshot: safeFilters,
        lastDataUpdatedAt: snapshot.lastUpdatedAt,
        generatedAt: now,
        executiveSummary: narrative.executiveSummary,
        challenges: narrative.challenges,
        recommendations: narrative.recommendations,
        nextPeriodActions: narrative.nextPeriodActions,
        verifiedFacts: narrative.verifiedFacts,
        assumptions: narrative.assumptions,
        snapshot,
        approvalStatus: 'Menunggu Persetujuan CEO',
        ceoNote: '',
      };

      store.managementReports.push(record);
      store.activities.push({
        id: crypto.randomUUID(),
        title: `Laporan Manajemen ${reportType} dibuat: ${record.title}`,
        category: 'Umum',
        actor: req.ownerUser?.name || 'CEO Ade',
        status: 'Menunggu',
        createdAt: now,
      });
      writeStore(store);

      res.status(201).json({
        report: record,
        dashboard: buildDashboardSummary(store),
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Gagal menyusun Laporan Manajemen dengan Gemini.';
      res.status(502).json({ error: message });
    }
  });

  app.patch('/api/bi/reports/:id/approval', requireOwnerAuth, (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const { approvalStatus, ceoNote } = req.body ?? {};
    if (!VALID_APPROVAL_STATUSES.includes(approvalStatus)) {
      res.status(400).json({ error: 'Status persetujuan CEO tidak valid.' });
      return;
    }

    const store = readStore();
    const target = store.managementReports.find((r) => r.id === id);
    if (!target) {
      res.status(404).json({ error: 'Laporan manajemen tidak ditemukan.' });
      return;
    }

    const now = new Date().toISOString();
    target.approvalStatus = approvalStatus;
    target.ceoNote = typeof ceoNote === 'string' ? ceoNote.trim().slice(0, 500) : '';
    if (approvalStatus === 'Disetujui CEO') {
      target.approvedAt = now;
    }

    store.activities.push({
      id: crypto.randomUUID(),
      title: `Keputusan CEO (${approvalStatus}): ${target.title}`,
      category: 'Umum',
      actor: 'CEO Ade',
      status: approvalStatus === 'Disetujui CEO' ? 'Selesai' : 'Berjalan',
      createdAt: now,
    });
    writeStore(store);
    res.json(buildDashboardSummary(store));
  });

  app.delete('/api/bi/reports/:id', requireOwnerAuth, (req, res) => {
    const { id } = req.params;
    const store = readStore();
    const idx = store.managementReports.findIndex((r) => r.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Laporan manajemen tidak ditemukan.' });
      return;
    }
    store.managementReports.splice(idx, 1);
    writeStore(store);
    res.json(buildDashboardSummary(store));
  });

  // =========================================================================
  // SOCIAL WORKFLOW: GEMINI CMO <-> CLAUDE SOCIAL MEDIA MANAGER <-> CEO ADE
  // =========================================================================

  const VALID_SOCIAL_STATUSES: SocialContentStatus[] = [
    'Draf',
    'Diajukan Persetujuan',
    'Perlu Revisi',
    'Disetujui',
    'Terjadwal',
    'Dipublikasikan',
    'Diarsipkan',
  ];

  const generateCampaignCode = () => {
    const now = new Date();
    const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const hex = crypto.randomBytes(2).toString('hex').toUpperCase();
    return `CMP-${ym}-${hex}`;
  };

  // Protected: Generate Marketing Brief via Gemini CMO
  app.post('/api/social-workflow/briefs/generate', requireOwnerAuth, async (req: AuthenticatedRequest, res) => {
    if (!isGeminiConfigured()) {
      res.status(400).json({
        error: 'GEMINI_API_KEY belum terpasang pada panel Settings > Secrets.',
      });
      return;
    }

    const {
      existingCampaignId,
      campaignName,
      goalInput,
      targetSegment,
      productService,
      budgetHint,
      preferredPlatforms,
    } = req.body ?? {};

    if (typeof campaignName !== 'string' || campaignName.trim().length < 3) {
      res.status(400).json({ error: 'Nama kampanye minimal 3 karakter.' });
      return;
    }
    if (typeof goalInput !== 'string' || goalInput.trim().length < 6) {
      res.status(400).json({ error: 'Arahan atau tujuan kampanye minimal 6 karakter.' });
      return;
    }

    const safeSegment: CustomerSegment | 'Keduanya' =
      targetSegment === 'B2B' || targetSegment === 'B2C' || targetSegment === 'Keduanya'
        ? targetSegment
        : 'Keduanya';
    const safeProduct =
      typeof productService === 'string' && productService.trim()
        ? productService.trim().slice(0, 140)
        : 'Solusi Kesehatan Finansial Cuanza';
    const safePlatforms: SocialPlatform[] = Array.isArray(preferredPlatforms)
      ? Array.from(new Set(preferredPlatforms.map((p) => normalizePlatform(p))))
      : ['Instagram', 'TikTok', 'LinkedIn'];

    try {
      const store = readStore();
      let campaignId =
        typeof existingCampaignId === 'string' &&
        existingCampaignId.trim() &&
        store.campaigns.some((c) => c.id === existingCampaignId.trim())
          ? existingCampaignId.trim()
          : '';

      if (!campaignId) {
        campaignId = generateCampaignCode();
      }

      const generated = await generateMarketingBriefForClaude({
        campaignId,
        campaignName: campaignName.trim().slice(0, 140),
        goalInput: goalInput.trim().slice(0, 1500),
        targetSegment: safeSegment,
        productService: safeProduct,
        budgetHint: typeof budgetHint === 'string' ? budgetHint.trim().slice(0, 240) : '',
        preferredPlatforms: safePlatforms,
        dashboardData: buildDashboardSummary(store),
      });

      const now = new Date().toISOString();
      if (!store.campaigns.some((c) => c.id === campaignId)) {
        const primaryChannel: LeadSourceChannel =
          generated.platforms[0] === 'Instagram' ||
          generated.platforms[0] === 'TikTok' ||
          generated.platforms[0] === 'Facebook' ||
          generated.platforms[0] === 'LinkedIn'
            ? generated.platforms[0]
            : 'Instagram';
        store.campaigns.push({
          id: campaignId,
          name: generated.campaignName,
          objective: generated.marketingObjective.slice(0, 240),
          audience: generated.targetAudience.slice(0, 180),
          product: generated.cuanzaService.slice(0, 160),
          channel: primaryChannel,
          segment: safeSegment,
          startDate: now.slice(0, 10),
          endDate: '',
          budget: 0,
          actualSpend: null,
          status: 'Direncanakan',
          notes: `Terhubung otomatis dengan Marketing Brief (${campaignId}).`,
          createdAt: now,
          updatedAt: now,
        });
      }

      const prevMaxVersion = store.marketingBriefs
        .filter((b) => b.campaignId === campaignId)
        .reduce((max, b) => Math.max(max, b.version), 0);

      const brief: MarketingBriefRecord = {
        id: crypto.randomUUID(),
        campaignId,
        version: prevMaxVersion + 1,
        ...generated,
        createdBy: 'Gemini CMO',
        createdAt: now,
        updatedAt: now,
      };

      store.marketingBriefs.push(brief);
      store.activities.push({
        id: crypto.randomUUID(),
        title: `Marketing Brief v${brief.version} dibuat oleh Gemini CMO (${brief.campaignId})`,
        category: 'Umum',
        actor: 'CMO Gemini',
        status: 'Selesai',
        createdAt: now,
      });
      writeStore(store);

      res.status(201).json({
        brief,
        dashboard: buildDashboardSummary(store),
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Gagal menyusun Marketing Brief dengan Gemini.';
      res.status(502).json({ error: message });
    }
  });

  // Protected: Create Manual Marketing Brief or Revision
  app.post('/api/social-workflow/briefs', requireOwnerAuth, (req: AuthenticatedRequest, res) => {
    const body = req.body ?? {};
    const campaignName = String(body.campaignName ?? '').trim();
    if (campaignName.length < 3) {
      res.status(400).json({ error: 'Nama kampanye minimal 3 karakter.' });
      return;
    }

    const store = readStore();
    let campaignId =
      typeof body.existingCampaignId === 'string' &&
      body.existingCampaignId.trim() &&
      store.campaigns.some((c) => c.id === body.existingCampaignId.trim())
        ? body.existingCampaignId.trim()
        : '';

    if (!campaignId) {
      campaignId = generateCampaignCode();
    }

    const safeSegment: CustomerSegment | 'Keduanya' =
      body.segment === 'B2B' || body.segment === 'B2C' || body.segment === 'Keduanya'
        ? body.segment
        : 'Keduanya';
    const platforms: SocialPlatform[] =
      Array.isArray(body.platforms) && body.platforms.length > 0
        ? Array.from(
            new Set<SocialPlatform>(
              body.platforms.map((p: unknown) => normalizePlatform(p))
            )
          )
        : ['Instagram'];
    const formats: SocialContentFormat[] =
      Array.isArray(body.formats) && body.formats.length > 0
        ? Array.from(
            new Set<SocialContentFormat>(
              body.formats.map((f: unknown) => normalizeFormat(f))
            )
          )
        : ['Carousel'];

    const now = new Date().toISOString();
    if (!store.campaigns.some((c) => c.id === campaignId)) {
      const primaryChannel: LeadSourceChannel =
        platforms[0] === 'Instagram' ||
        platforms[0] === 'TikTok' ||
        platforms[0] === 'Facebook' ||
        platforms[0] === 'LinkedIn'
          ? platforms[0]
          : 'Instagram';
      store.campaigns.push({
        id: campaignId,
        name: campaignName.slice(0, 140),
        objective: String(body.marketingObjective ?? '').trim().slice(0, 240),
        audience: String(body.targetAudience ?? '').trim().slice(0, 180),
        product: String(body.cuanzaService ?? 'Solusi Kesehatan Finansial').trim().slice(0, 160),
        channel: primaryChannel,
        segment: safeSegment,
        startDate: now.slice(0, 10),
        endDate: '',
        budget: 0,
        actualSpend: null,
        status: 'Direncanakan',
        notes: `Dibuat dari brief manual (${campaignId}).`,
        createdAt: now,
        updatedAt: now,
      });
    }

    const prevMaxVersion = store.marketingBriefs
      .filter((b) => b.campaignId === campaignId)
      .reduce((max, b) => Math.max(max, b.version), 0);

    const brief: MarketingBriefRecord = {
      id: crypto.randomUUID(),
      campaignId,
      version: prevMaxVersion + 1,
      campaignName: campaignName.slice(0, 160),
      businessObjective: String(body.businessObjective ?? '').trim(),
      marketingObjective: String(body.marketingObjective ?? '').trim(),
      segment: safeSegment,
      targetAudience: String(body.targetAudience ?? '').trim(),
      customerProblem: String(body.customerProblem ?? '').trim(),
      desiredOutcome: String(body.desiredOutcome ?? '').trim(),
      cuanzaService: String(body.cuanzaService ?? 'Financial Checkup').trim(),
      valueProposition: String(body.valueProposition ?? '').trim(),
      positioning: String(body.positioning ?? '').trim(),
      keyMessage: String(body.keyMessage ?? '').trim(),
      theme: String(body.theme ?? '').trim(),
      platforms,
      formats,
      cta: String(body.cta ?? '').trim(),
      timeline: String(body.timeline ?? '').trim(),
      successMetrics: Array.isArray(body.successMetrics)
        ? body.successMetrics.map(String).filter(Boolean)
        : typeof body.successMetrics === 'string'
          ? body.successMetrics.split(/\n|,/).map((s: string) => s.trim()).filter(Boolean)
          : [],
      budgetRecommendation: String(body.budgetRecommendation ?? '').trim(),
      claudeInstructions: String(body.claudeInstructions ?? '').trim(),
      verifiedFacts: [],
      assumptions: [],
      createdBy: 'Manual CEO',
      createdAt: now,
      updatedAt: now,
    };

    store.marketingBriefs.push(brief);
    store.activities.push({
      id: crypto.randomUUID(),
      title: `Brief Manual v${brief.version} dibuat (${brief.campaignId})`,
      category: 'Umum',
      actor: req.ownerUser?.name || 'CEO Ade',
      status: 'Selesai',
      createdAt: now,
    });
    writeStore(store);

    res.status(201).json({
      brief,
      dashboard: buildDashboardSummary(store),
    });
  });

  app.delete('/api/social-workflow/briefs/:id', requireOwnerAuth, (req, res) => {
    const { id } = req.params;
    const store = readStore();
    const idx = store.marketingBriefs.findIndex((b) => b.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Marketing Brief tidak ditemukan.' });
      return;
    }
    store.marketingBriefs.splice(idx, 1);
    writeStore(store);
    res.json(buildDashboardSummary(store));
  });

  // Protected: Import Claude Social Media Content (JSON, Markdown, or Manual)
  app.post('/api/social-workflow/drafts/import', requireOwnerAuth, (req: AuthenticatedRequest, res) => {
    const { importSource, items, initialStatus } = req.body ?? {};
    const validSource =
      importSource === 'JSON' ||
      importSource === 'Markdown' ||
      importSource === 'Manual' ||
      importSource === 'Anthropic API'
        ? importSource
        : 'Manual';

    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'Minimal 1 item konten wajib disediakan untuk diimpor.' });
      return;
    }
    if (items.length > 200) {
      res.status(400).json({ error: 'Maksimal 200 item konten per batch impor.' });
      return;
    }

    const store = readStore();
    const now = new Date().toISOString();
    const safeInitialStatus: SocialContentStatus =
      initialStatus === 'Diajukan Persetujuan' ? 'Diajukan Persetujuan' : 'Draf';

    const createdDrafts: SocialContentDraftRecord[] = [];

    for (let i = 0; i < items.length; i += 1) {
      const item = items[i] as Record<string, unknown>;
      const campaignId = String(item?.campaignId ?? '').trim();
      if (!campaignId) {
        res.status(400).json({
          error: `Item #${i + 1} tidak memiliki Campaign ID yang valid.`,
        });
        return;
      }

      // Match brief strictly by campaignId (latest version or explicit briefId)
      const matchingBriefs = store.marketingBriefs
        .filter((b) => b.campaignId === campaignId)
        .sort((a, b) => b.version - a.version);
      const explicitBrief =
        typeof item.briefId === 'string' && item.briefId.trim()
          ? matchingBriefs.find((b) => b.id === item.briefId)
          : undefined;
      const linkedBrief = explicitBrief ?? matchingBriefs[0];

      if (!linkedBrief) {
        res.status(400).json({
          error: `Campaign ID "${campaignId}" pada item #${i + 1} belum memiliki Marketing Brief terdaftar. Buat atau pilih Marketing Brief terlebih dahulu.`,
        });
        return;
      }

      const title = String(item.title ?? '').trim();
      if (title.length < 3) {
        res.status(400).json({
          error: `Judul konten pada item #${i + 1} minimal 3 karakter.`,
        });
        return;
      }

      const carouselSlides = Array.isArray(item.carouselSlides)
        ? item.carouselSlides.map((s) => String(s).trim()).filter(Boolean)
        : [];

      const draft: SocialContentDraftRecord = {
        id: crypto.randomUUID(),
        campaignId,
        briefId: linkedBrief.id,
        briefVersion: linkedBrief.version,
        importSource: validSource,
        title: title.slice(0, 180),
        platform: normalizePlatform(item.platform),
        format: normalizeFormat(item.format),
        caption: String(item.caption ?? '').trim().slice(0, 5000),
        carouselSlides,
        videoScript: String(item.videoScript ?? '').trim().slice(0, 5000),
        visualDirection: String(item.visualDirection ?? '').trim().slice(0, 2000),
        hashtags: normalizeHashtags(item.hashtags),
        cta: String(item.cta ?? '').trim().slice(0, 300),
        proposedPublishDate: normalizeDateIso(item.proposedPublishDate),
        proposedPublishTime:
          typeof item.proposedPublishTime === 'string' && item.proposedPublishTime.trim()
            ? item.proposedPublishTime.trim().slice(0, 10)
            : undefined,
        status: safeInitialStatus,
        revisionVersion: 1,
        ceoNote: '',
        approvalHistory: [
          {
            id: crypto.randomUUID(),
            timestamp: now,
            fromStatus: 'Draf',
            toStatus: safeInitialStatus,
            actor: req.ownerUser?.name || 'CEO Ade',
            note: `Konten diimpor (${validSource}) dan ditautkan ke Brief v${linkedBrief.version} (${campaignId}).`,
            revisionVersion: 1,
          },
        ],
        createdAt: now,
        updatedAt: now,
      };

      createdDrafts.push(draft);
    }

    store.socialDrafts.push(...createdDrafts);
    store.activities.push({
      id: crypto.randomUUID(),
      title: `${createdDrafts.length} draf konten Claude diimpor (${validSource})`,
      category: 'Umum',
      actor: req.ownerUser?.name || 'CEO Ade',
      status: safeInitialStatus === 'Diajukan Persetujuan' ? 'Menunggu' : 'Berjalan',
      createdAt: now,
    });
    writeStore(store);

    res.status(201).json({
      drafts: createdDrafts,
      dashboard: buildDashboardSummary(store),
    });
  });

  // Protected: Optional Server-Side Claude API Draft Generation
  app.post('/api/social-workflow/claude-generate', requireOwnerAuth, async (req: AuthenticatedRequest, res) => {
    const { briefId, platform, format, count, startDate } = req.body ?? {};
    if (typeof briefId !== 'string' || !briefId.trim()) {
      res.status(400).json({ error: 'Pilih Marketing Brief terlebih dahulu.' });
      return;
    }

    const store = readStore();
    const brief = store.marketingBriefs.find((b) => b.id === briefId.trim());
    if (!brief) {
      res.status(404).json({ error: 'Marketing Brief tidak ditemukan.' });
      return;
    }

    try {
      const result = await generateSocialDraftsWithClaude({
        brief,
        platform: normalizePlatform(platform || brief.platforms[0]),
        format: normalizeFormat(format || brief.formats[0]),
        count: Number(count ?? 2),
        startDate: typeof startDate === 'string' ? startDate : undefined,
      });

      const now = new Date().toISOString();
      const createdDrafts: SocialContentDraftRecord[] = result.drafts.map((item) => ({
        id: crypto.randomUUID(),
        campaignId: brief.campaignId,
        briefId: brief.id,
        briefVersion: brief.version,
        importSource: 'Anthropic API',
        title: item.title.slice(0, 180),
        platform: item.platform,
        format: item.format,
        caption: item.caption.slice(0, 5000),
        carouselSlides: item.carouselSlides,
        videoScript: item.videoScript.slice(0, 5000),
        visualDirection: item.visualDirection.slice(0, 2000),
        hashtags: item.hashtags,
        cta: item.cta.slice(0, 300),
        proposedPublishDate: item.proposedPublishDate,
        proposedPublishTime: item.proposedPublishTime,
        status: 'Draf',
        revisionVersion: 1,
        ceoNote: '',
        approvalHistory: [
          {
            id: crypto.randomUUID(),
            timestamp: now,
            fromStatus: 'Draf',
            toStatus: 'Draf',
            actor: `Claude API (${result.model})`,
            note: `Dihasilkan otomatis dari Marketing Brief v${brief.version} (${brief.campaignId}). Menunggu tinjauan CEO Ade.`,
            revisionVersion: 1,
          },
        ],
        createdAt: now,
        updatedAt: now,
      }));

      store.socialDrafts.push(...createdDrafts);
      store.activities.push({
        id: crypto.randomUUID(),
        title: `${createdDrafts.length} draf konten dihasilkan via Claude API (${brief.campaignId})`,
        category: 'Umum',
        actor: 'Claude Social Media Manager',
        status: 'Menunggu',
        createdAt: now,
      });
      writeStore(store);

      res.status(201).json({
        model: result.model,
        drafts: createdDrafts,
        dashboard: buildDashboardSummary(store),
      });
    } catch (error) {
      if (error instanceof AnthropicApiError) {
        res.status(error.status).json({ error: error.message, code: error.code });
        return;
      }
      res.status(502).json({
        error:
          error instanceof Error
            ? error.message
            : 'Gagal menghasilkan konten dengan Claude API.',
      });
    }
  });

  // Protected: Review & Edit Draft Content (Revision Tracking)
  app.patch('/api/social-workflow/drafts/:id', requireOwnerAuth, (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const body = req.body ?? {};
    const store = readStore();
    const draft = store.socialDrafts.find((d) => d.id === id);
    if (!draft) {
      res.status(404).json({ error: 'Draf konten tidak ditemukan.' });
      return;
    }

    if (typeof body.title === 'string' && body.title.trim().length >= 3) {
      draft.title = body.title.trim().slice(0, 180);
    }
    if (body.platform !== undefined) {
      draft.platform = normalizePlatform(body.platform);
    }
    if (body.format !== undefined) {
      draft.format = normalizeFormat(body.format);
    }
    if (typeof body.caption === 'string') {
      draft.caption = body.caption.trim().slice(0, 5000);
    }
    if (Array.isArray(body.carouselSlides)) {
      draft.carouselSlides = body.carouselSlides.map((s: unknown) => String(s).trim()).filter(Boolean);
    }
    if (typeof body.videoScript === 'string') {
      draft.videoScript = body.videoScript.trim().slice(0, 5000);
    }
    if (typeof body.visualDirection === 'string') {
      draft.visualDirection = body.visualDirection.trim().slice(0, 2000);
    }
    if (body.hashtags !== undefined) {
      draft.hashtags = normalizeHashtags(body.hashtags);
    }
    if (typeof body.cta === 'string') {
      draft.cta = body.cta.trim().slice(0, 300);
    }
    if (typeof body.proposedPublishDate === 'string' && body.proposedPublishDate.trim()) {
      draft.proposedPublishDate = normalizeDateIso(body.proposedPublishDate);
    }
    if (typeof body.proposedPublishTime === 'string') {
      draft.proposedPublishTime = body.proposedPublishTime.trim().slice(0, 10) || undefined;
    }

    const now = new Date().toISOString();
    const prevStatus = draft.status;
    let nextStatus = prevStatus;
    let bumped = false;

    if (prevStatus === 'Perlu Revisi' || prevStatus === 'Disetujui') {
      draft.revisionVersion += 1;
      bumped = true;
      if (prevStatus === 'Disetujui') {
        nextStatus = 'Draf';
        draft.status = 'Draf';
        draft.approvedBy = undefined;
        draft.approvedAt = undefined;
      }
    }

    draft.approvalHistory.push({
      id: crypto.randomUUID(),
      timestamp: now,
      fromStatus: prevStatus,
      toStatus: nextStatus,
      actor: req.ownerUser?.name || 'CEO Ade',
      note:
        typeof body.editNote === 'string' && body.editNote.trim()
          ? body.editNote.trim().slice(0, 300)
          : bumped
            ? `Konten diperbarui (Revisi v${draft.revisionVersion}).`
            : 'Isi atau jadwal konten diperbarui.',
      revisionVersion: draft.revisionVersion,
    });
    draft.updatedAt = now;

    writeStore(store);
    res.json(buildDashboardSummary(store));
  });

  // Protected: Approval Workflow Status Transition (CEO Ade Approval Gate)
  app.patch('/api/social-workflow/drafts/:id/status', requireOwnerAuth, (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const { status, ceoNote } = req.body ?? {};
    if (!VALID_SOCIAL_STATUSES.includes(status)) {
      res.status(400).json({ error: 'Status alur kerja konten tidak valid.' });
      return;
    }

    const store = readStore();
    const draft = store.socialDrafts.find((d) => d.id === id);
    if (!draft) {
      res.status(404).json({ error: 'Draf konten tidak ditemukan.' });
      return;
    }

    const nextStatus = status as SocialContentStatus;
    const ownerEmail = getAllowedOwnerEmail().toLowerCase();
    const actorEmail = (req.ownerUser?.email || '').toLowerCase();
    const isCeoAde = actorEmail === ownerEmail;

    if (
      (nextStatus === 'Disetujui' ||
        nextStatus === 'Terjadwal' ||
        nextStatus === 'Dipublikasikan') &&
      !isCeoAde
    ) {
      res.status(403).json({
        error: 'Hanya CEO Ade yang berwenang menyetujui, menjadwalkan, atau menandai konten dipublikasikan.',
      });
      return;
    }

    if (
      (nextStatus === 'Terjadwal' || nextStatus === 'Dipublikasikan') &&
      draft.status !== 'Disetujui' &&
      draft.status !== 'Terjadwal'
    ) {
      res.status(400).json({
        error:
          'Konten wajib berstatus "Disetujui" oleh CEO Ade terlebih dahulu sebelum dijadwalkan atau ditandai dipublikasikan.',
      });
      return;
    }

    const cleanNote = typeof ceoNote === 'string' ? ceoNote.trim().slice(0, 500) : '';
    if (nextStatus === 'Perlu Revisi' && cleanNote.length < 3) {
      res.status(400).json({
        error: 'Masukkan catatan revisi untuk Claude minimal 3 karakter saat memilih "Perlu Revisi".',
      });
      return;
    }

    const now = new Date().toISOString();
    const fromStatus = draft.status;
    draft.status = nextStatus;
    if (cleanNote) {
      draft.ceoNote = cleanNote;
    }
    if (nextStatus === 'Disetujui') {
      draft.approvedBy = req.ownerUser?.name || 'CEO Ade';
      draft.approvedAt = now;
    }

    draft.approvalHistory.push({
      id: crypto.randomUUID(),
      timestamp: now,
      fromStatus,
      toStatus: nextStatus,
      actor: req.ownerUser?.name || 'CEO Ade',
      note:
        cleanNote ||
        (nextStatus === 'Dipublikasikan'
          ? 'Ditandai dipublikasikan secara manual oleh CEO Ade (tidak ada publikasi otomatis).'
          : `Status diubah dari ${fromStatus} ke ${nextStatus}.`),
      revisionVersion: draft.revisionVersion,
    });
    draft.updatedAt = now;

    store.activities.push({
      id: crypto.randomUUID(),
      title: `Status konten "${draft.title.slice(0, 50)}" -> ${nextStatus}`,
      category: 'Umum',
      actor: req.ownerUser?.name || 'CEO Ade',
      status:
        nextStatus === 'Disetujui' || nextStatus === 'Dipublikasikan'
          ? 'Selesai'
          : 'Berjalan',
      createdAt: now,
    });
    writeStore(store);

    res.json(buildDashboardSummary(store));
  });

  app.delete('/api/social-workflow/drafts/:id', requireOwnerAuth, (req, res) => {
    const { id } = req.params;
    const store = readStore();
    const idx = store.socialDrafts.findIndex((d) => d.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Draf konten tidak ditemukan.' });
      return;
    }
    store.socialDrafts.splice(idx, 1);
    writeStore(store);
    res.json(buildDashboardSummary(store));
  });

  // Protected: Import Actual Social Performance Metrics (Manual or CSV/JSON batch)
  app.post('/api/social-workflow/performance', requireOwnerAuth, (req: AuthenticatedRequest, res) => {
    const { rows } = req.body ?? {};
    if (!Array.isArray(rows) || rows.length === 0) {
      res.status(400).json({ error: 'Minimal 1 baris metrik performa wajib diisi.' });
      return;
    }
    if (rows.length > 200) {
      res.status(400).json({ error: 'Maksimal 200 baris metrik performa per batch impor.' });
      return;
    }

    const store = readStore();
    const now = new Date().toISOString();
    const createdRows: SocialPerformanceRecord[] = [];

    const toInt = (val: unknown) => {
      const n = Number(val ?? 0);
      return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
    };

    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i] as Record<string, unknown>;
      const campaignId = String(row?.campaignId ?? '').trim();
      if (!campaignId) {
        res.status(400).json({
          error: `Baris #${i + 1} tidak memiliki Campaign ID.`,
        });
        return;
      }

      const validCampaign =
        store.marketingBriefs.some((b) => b.campaignId === campaignId) ||
        store.campaigns.some((c) => c.id === campaignId);
      if (!validCampaign) {
        res.status(400).json({
          error: `Campaign ID "${campaignId}" pada baris #${i + 1} belum terdaftar di brief atau kampanye.`,
        });
        return;
      }

      const contentDraftId =
        typeof row.contentDraftId === 'string' &&
        row.contentDraftId.trim() &&
        store.socialDrafts.some((d) => d.id === row.contentDraftId)
          ? row.contentDraftId.trim()
          : undefined;

      createdRows.push({
        id: crypto.randomUUID(),
        campaignId,
        contentDraftId,
        platform: normalizePlatform(row.platform),
        reportingPeriod:
          String(row.reportingPeriod ?? 'Periode Terbaru').trim().slice(0, 60) ||
          'Periode Terbaru',
        reach: toInt(row.reach),
        impressions: toInt(row.impressions),
        views: toInt(row.views),
        likes: toInt(row.likes),
        comments: toInt(row.comments),
        shares: toInt(row.shares),
        saves: toInt(row.saves),
        clicks: toInt(row.clicks),
        leads: toInt(row.leads),
        attributableRevenue: toInt(row.attributableRevenue),
        notes: String(row.notes ?? '').trim().slice(0, 500),
        importedAt: now,
      });
    }

    store.socialPerformance.push(...createdRows);
    store.activities.push({
      id: crypto.randomUUID(),
      title: `${createdRows.length} catatan performa media sosial diimpor`,
      category: 'Umum',
      actor: req.ownerUser?.name || 'CEO Ade',
      status: 'Selesai',
      createdAt: now,
    });
    writeStore(store);

    res.status(201).json({
      importedCount: createdRows.length,
      dashboard: buildDashboardSummary(store),
    });
  });

  app.delete('/api/social-workflow/performance/:id', requireOwnerAuth, (req, res) => {
    const { id } = req.params;
    const store = readStore();
    const idx = store.socialPerformance.findIndex((p) => p.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Catatan performa sosial tidak ditemukan.' });
      return;
    }
    store.socialPerformance.splice(idx, 1);
    writeStore(store);
    res.json(buildDashboardSummary(store));
  });

  // Protected: Gemini Feedback Loop Analysis on Imported Social Metrics
  app.post('/api/social-workflow/feedback', requireOwnerAuth, async (req: AuthenticatedRequest, res) => {
    if (!isGeminiConfigured()) {
      res.status(400).json({
        error: 'GEMINI_API_KEY belum terpasang pada panel Settings > Secrets.',
      });
      return;
    }

    const scopeRaw = typeof req.body?.campaignId === 'string' ? req.body.campaignId.trim() : 'ALL';
    const campaignScope: string | 'ALL' = scopeRaw && scopeRaw !== 'ALL' ? scopeRaw : 'ALL';

    const store = readStore();
    const scopedMetrics =
      campaignScope === 'ALL'
        ? store.socialPerformance
        : store.socialPerformance.filter((m) => m.campaignId === campaignScope);

    if (scopedMetrics.length === 0) {
      res.status(400).json({
        error:
          'Belum ada metrik performa media sosial aktual yang diimpor untuk cakupan ini. Impor metrik performa terlebih dahulu agar Gemini CMO menganalisis data nyata.',
      });
      return;
    }

    const scopedDrafts =
      campaignScope === 'ALL'
        ? store.socialDrafts
        : store.socialDrafts.filter((d) => d.campaignId === campaignScope);
    const scopedBriefs =
      campaignScope === 'ALL'
        ? store.marketingBriefs
        : store.marketingBriefs.filter((b) => b.campaignId === campaignScope);

    try {
      const analysis = await analyzeSocialPerformanceFeedback({
        campaignScope,
        briefs: scopedBriefs,
        drafts: scopedDrafts,
        metrics: scopedMetrics,
      });

      const now = new Date().toISOString();
      const record: GeminiSocialFeedbackRecord = {
        id: crypto.randomUUID(),
        campaignId: campaignScope,
        analyzedAt: now,
        ...analysis,
      };

      store.geminiSocialFeedback.push(record);
      store.activities.push({
        id: crypto.randomUUID(),
        title: `Gemini CMO menyelesaikan evaluasi umpan balik konten sosial (${campaignScope})`,
        category: 'Umum',
        actor: 'CMO Gemini',
        status: 'Selesai',
        createdAt: now,
      });
      writeStore(store);

      res.status(201).json({
        feedback: record,
        dashboard: buildDashboardSummary(store),
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Gagal menjalankan evaluasi umpan balik Gemini.';
      res.status(502).json({ error: message });
    }
  });

  app.delete('/api/social-workflow/feedback/:id', requireOwnerAuth, (req, res) => {
    const { id } = req.params;
    const store = readStore();
    const idx = store.geminiSocialFeedback.findIndex((f) => f.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Riwayat evaluasi umpan balik tidak ditemukan.' });
      return;
    }
    store.geminiSocialFeedback.splice(idx, 1);
    writeStore(store);
    res.json(buildDashboardSummary(store));
  });

  // Protected: Generate CMO Executive Review (Mingguan / Bulanan / Kuartalan)
  app.post('/api/executive/reviews', requireOwnerAuth, async (req: AuthenticatedRequest, res) => {
    const { cadence, periodStart, periodEnd, includeAi } = req.body ?? {};
    const safeCadence: ExecutiveReportCadence = VALID_EXECUTIVE_CADENCES.includes(cadence)
      ? cadence
      : 'Mingguan';
    const wantAi = includeAi !== false;

    if (wantAi && !isGeminiConfigured()) {
      res.status(400).json({
        error: 'GEMINI_API_KEY belum terpasang. Matikan opsi Analisis AI atau pasang API key di panel Settings > Secrets.',
      });
      return;
    }

    const { dateKey } = getJakartaTimeParts();
    const defaults = defaultPeriodForCadence(safeCadence, dateKey);
    const cleanStart =
      typeof periodStart === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(periodStart.trim())
        ? periodStart.trim()
        : defaults.periodStart;
    const cleanEnd =
      typeof periodEnd === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(periodEnd.trim())
        ? periodEnd.trim()
        : defaults.periodEnd;

    if (cleanStart > cleanEnd) {
      res.status(400).json({ error: 'Tanggal mulai periode tidak boleh lebih besar dari tanggal akhir.' });
      return;
    }

    const periodLabel = `${safeCadence} (${cleanStart} s/d ${cleanEnd})`;

    try {
      const store = readStore();
      const summary = buildDashboardSummary(store);
      const snapshot = computeExecutiveSnapshotForPeriod(summary, cleanStart, cleanEnd);
      const healthIndicators = computeBusinessHealthIndicators(summary);
      const { productLines, monthlyComparison, quarterlyComparison } =
        computeBusinessPerformance(summary.leads, cleanStart, cleanEnd);

      const narrative = wantAi
        ? await generateExecutiveCmoReview({
            cadence: safeCadence,
            periodLabel,
            periodStart: cleanStart,
            periodEnd: cleanEnd,
            snapshot,
            healthIndicators,
            productLines,
            monthlyComparison,
            quarterlyComparison,
            dashboardData: summary,
          })
        : buildDeterministicExecutiveReview({
            cadence: safeCadence,
            periodLabel,
            periodStart: cleanStart,
            periodEnd: cleanEnd,
            snapshot,
            healthIndicators,
          });

      const now = new Date().toISOString();
      const review: ExecutiveReviewRecord = {
        id: crypto.randomUUID(),
        cadence: safeCadence,
        periodLabel,
        periodStart: cleanStart,
        periodEnd: cleanEnd,
        generatedAt: now,
        generationMode: 'Manual',
        ...narrative,
        snapshotSummary: snapshot,
        healthIndicatorsSnapshot: healthIndicators,
        approvalStatus: 'Menunggu Persetujuan CEO',
        ceoNote: '',
      };

      store.executiveReviews.push(review);
      store.activities.push({
        id: crypto.randomUUID(),
        title: `Laporan ${safeCadence} CMO dibuat: ${review.title}`,
        category: 'Umum',
        actor: wantAi ? 'CMO Gemini' : req.ownerUser?.name || 'CEO Ade',
        status: 'Menunggu',
        createdAt: now,
      });
      writeStore(store);

      res.status(201).json({
        review,
        dashboard: buildDashboardSummary(store),
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Gagal menyusun Tinjauan Eksekutif CMO.';
      res.status(502).json({ error: message });
    }
  });

  app.patch('/api/executive/reviews/:id/approval', requireOwnerAuth, (req, res) => {
    const { id } = req.params;
    const { approvalStatus, ceoNote } = req.body ?? {};
    if (!VALID_APPROVAL_STATUSES.includes(approvalStatus)) {
      res.status(400).json({ error: 'Status persetujuan CEO tidak valid.' });
      return;
    }

    const store = readStore();
    const target = store.executiveReviews.find((r) => r.id === id);
    if (!target) {
      res.status(404).json({ error: 'Laporan Tinjauan CMO tidak ditemukan.' });
      return;
    }

    const now = new Date().toISOString();
    target.approvalStatus = approvalStatus;
    target.ceoNote = typeof ceoNote === 'string' ? ceoNote.trim().slice(0, 600) : '';
    if (approvalStatus === 'Disetujui CEO') {
      target.approvedAt = now;
    }

    store.activities.push({
      id: crypto.randomUUID(),
      title: `Keputusan CEO Ade atas "${target.title}": ${approvalStatus}`,
      category: 'Umum',
      actor: 'CEO Ade',
      status: approvalStatus === 'Disetujui CEO' ? 'Selesai' : 'Berjalan',
      createdAt: now,
    });
    writeStore(store);
    res.json(buildDashboardSummary(store));
  });

  app.delete('/api/executive/reviews/:id', requireOwnerAuth, (req, res) => {
    const { id } = req.params;
    const store = readStore();
    const idx = store.executiveReviews.findIndex((r) => r.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Laporan Tinjauan CMO tidak ditemukan.' });
      return;
    }
    store.executiveReviews.splice(idx, 1);
    writeStore(store);
    res.json(buildDashboardSummary(store));
  });

  // Protected: AI CEO Assistant Q&A
  app.post('/api/executive/assistant', requireOwnerAuth, async (req, res) => {
    if (!isGeminiConfigured()) {
      res.status(400).json({
        error: 'GEMINI_API_KEY belum terpasang pada panel Settings > Secrets.',
      });
      return;
    }

    const { question } = req.body ?? {};
    if (typeof question !== 'string' || question.trim().length < 5) {
      res.status(400).json({ error: 'Pertanyaan CEO minimal 5 karakter.' });
      return;
    }

    try {
      const store = readStore();
      const summary = buildDashboardSummary(store);
      const { dateKey } = getJakartaTimeParts();
      const periodLabel = `Seluruh Data Aktual s/d ${dateKey}`;
      const snapshot = computeExecutiveSnapshotForPeriod(summary);
      const healthIndicators = computeBusinessHealthIndicators(summary);
      const { productLines } = computeBusinessPerformance(summary.leads);

      const answer = await answerCeoAssistantQuestion({
        question: question.trim().slice(0, 600),
        periodLabel,
        snapshot,
        healthIndicators,
        productLines,
        dashboardData: summary,
      });

      const now = new Date().toISOString();
      const record: CeoAssistantRecord = {
        id: crypto.randomUUID(),
        question: question.trim().slice(0, 600),
        askedAt: now,
        periodLabel,
        ...answer,
      };

      store.ceoAssistantHistory.push(record);
      store.activities.push({
        id: crypto.randomUUID(),
        title: `Asisten CEO AI menjawab: "${record.question.slice(0, 60)}"`,
        category: 'Umum',
        actor: 'CMO Gemini',
        status: 'Selesai',
        createdAt: now,
      });
      writeStore(store);

      res.status(201).json({
        record,
        dashboard: buildDashboardSummary(store),
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Gagal memproses pertanyaan di Asisten CEO AI.';
      res.status(502).json({ error: message });
    }
  });

  app.delete('/api/executive/assistant/:id', requireOwnerAuth, (req, res) => {
    const { id } = req.params;
    const store = readStore();
    const idx = store.ceoAssistantHistory.findIndex((a) => a.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Riwayat pertanyaan CEO tidak ditemukan.' });
      return;
    }
    store.ceoAssistantHistory.splice(idx, 1);
    writeStore(store);
    res.json(buildDashboardSummary(store));
  });

  // Protected: CEO Priority Center resolution + notes
  app.patch('/api/executive/priority-center', requireOwnerAuth, (req: AuthenticatedRequest, res) => {
    const { itemKey, completed, ceoNote } = req.body ?? {};
    if (typeof itemKey !== 'string' || itemKey.trim().length < 3) {
      res.status(400).json({ error: 'Kunci item prioritas tidak valid.' });
      return;
    }

    const cleanKey = itemKey.trim().slice(0, 180);
    const cleanCompleted = Boolean(completed);
    const cleanNote = typeof ceoNote === 'string' ? ceoNote.trim().slice(0, 500) : '';
    const now = new Date().toISOString();

    const store = readStore();
    const existing = store.priorityResolutions.find((r) => r.itemKey === cleanKey);
    if (existing) {
      existing.completed = cleanCompleted;
      existing.ceoNote = cleanNote;
      existing.updatedAt = now;
      existing.actor = req.ownerUser?.name || 'CEO Ade';
    } else {
      store.priorityResolutions.push({
        itemKey: cleanKey,
        completed: cleanCompleted,
        ceoNote: cleanNote,
        updatedAt: now,
        actor: req.ownerUser?.name || 'CEO Ade',
      });
    }

    store.activities.push({
      id: crypto.randomUUID(),
      title: `Pusat Prioritas CEO (${cleanKey}) diperbarui: ${cleanCompleted ? 'Selesai' : 'Aktif'}`,
      category: 'Umum',
      actor: req.ownerUser?.name || 'CEO Ade',
      status: cleanCompleted ? 'Selesai' : 'Berjalan',
      createdAt: now,
    });
    writeStore(store);

    res.json(buildDashboardSummary(store));
  });

  // Protected: Update Weekly Automation Configuration
  app.patch('/api/executive/automation', requireOwnerAuth, (req, res) => {
    const { enabled, hourLocal } = req.body ?? {};
    const store = readStore();

    if (typeof enabled === 'boolean') {
      store.weeklyAutomation.enabled = enabled;
      store.weeklyAutomation.lastStatusMessage = enabled
        ? `Otomasi laporan Senin pagi pukul ${String(store.weeklyAutomation.hourLocal).padStart(2, '0')}:00 WIB diaktifkan.`
        : 'Otomasi laporan mingguan Senin pagi dinonaktifkan oleh CEO Ade.';
    }
    if (hourLocal !== undefined) {
      const h = Number(hourLocal);
      if (!Number.isFinite(h) || h < 0 || h > 23) {
        res.status(400).json({ error: 'Jam jadwal WIB harus antara 0 hingga 23.' });
        return;
      }
      store.weeklyAutomation.hourLocal = Math.round(h);
    }

    writeStore(store);
    res.json(buildDashboardSummary(store));
  });

  // Protected: Trigger Weekly Automation Job Manually for Verification
  app.post('/api/executive/automation/run-now', requireOwnerAuth, async (req: AuthenticatedRequest, res) => {
    const result = await runWeeklyAutomationJob({
      forceTest: true,
      actorName: req.ownerUser?.name || 'CEO Ade (Uji Otomasi)',
    });
    const store = readStore();
    const httpStatus = result.status === 'error' ? 502 : 200;
    res.status(httpStatus).json({
      ...result,
      dashboard: buildDashboardSummary(store),
    });
  });

  // Catch unknown /api routes with JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  // Global Express JSON error handler for /api/* and body-parser errors (prevents default HTML error responses)
  app.use(
    (
      err: unknown,
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (res.headersSent) {
        next(err);
        return;
      }

      const errObj =
        err && typeof err === 'object' ? (err as { status?: number; type?: string; message?: string }) : {};

      if (errObj.type === 'entity.parse.failed' || err instanceof SyntaxError) {
        res.status(400).json({
          error: 'Format JSON pada body permintaan tidak valid.',
        });
        return;
      }

      if (errObj.type === 'entity.too.large') {
        res.status(413).json({
          error: 'Ukuran data permintaan melebihi batas maksimal 1 MB.',
        });
        return;
      }

      if (req.originalUrl.startsWith('/api')) {
        const status =
          typeof errObj.status === 'number' && errObj.status >= 400 && errObj.status < 600
            ? errObj.status
            : 500;
        const message =
          err instanceof Error && err.message
            ? err.message
            : 'Terjadi kesalahan internal pada server API.';
        console.error(`[API Error] ${req.method} ${req.originalUrl}:`, err);
        res.status(status).json({ error: message });
        return;
      }

      next(err);
    }
  );

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*all', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CUANZA CMO server running on http://0.0.0.0:${PORT}`);
    setInterval(() => {
      void runWeeklyAutomationJob({
        forceTest: false,
        actorName: 'Penjadwal Senin Pagi WIB',
      });
    }, 60_000);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CUANZA CMO server:', err);
  process.exit(1);
});
