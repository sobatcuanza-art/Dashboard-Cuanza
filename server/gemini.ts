import crypto from 'crypto';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  BiComputedMetrics,
  BiInsightRecord,
  BusinessHealthIndicator,
  CeoAssistantRecord,
  CmoDomainId,
  CmoDomainReportContent,
  CmoStrategyAnalysis,
  CustomerSegment,
  DashboardSummary,
  DiscoveredLeadCandidate,
  ExecutiveReportCadence,
  ExecutiveReviewRecord,
  ExecutiveReviewSnapshotSummary,
  GeminiSocialFeedbackRecord,
  LeadAiRecommendation,
  LeadCategory,
  LeadRecord,
  LeadSalesAssistantAdvice,
  LeadScoreBreakdown,
  LeadSearchCriteria,
  LostDealAnalysisRecord,
  ManagementReportRecord,
  MarketingBriefRecord,
  PeriodComparisonRow,
  ProductLinePerformanceMetric,
  ProposalRecord,
  SocialContentDraftRecord,
  SocialContentFormat,
  SocialPerformanceRecord,
  SocialPlatform,
  SourceLink,
  StrategyMode,
} from '../src/types.ts';
import {
  normalizeFormat,
  normalizePlatform,
} from '../src/utils/socialWorkflowFormats.ts';

export class GeminiServiceError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 502) {
    super(message);
    this.name = 'GeminiServiceError';
    this.statusCode = statusCode;
  }
}

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim() || '';
  return key.length > 0 && key !== 'MY_GEMINI_API_KEY';
}

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new GeminiServiceError(
      'GEMINI_API_KEY belum dikonfigurasi pada server. Atur kunci API pada panel Settings > Secrets.',
      400
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function classifyGeminiError(err: unknown, fallbackMessage: string): GeminiServiceError {
  if (err instanceof GeminiServiceError) return err;
  const rawMessage = err instanceof Error ? err.message : String(err || '');
  const lower = rawMessage.toLowerCase();

  if (lower.includes('timeout') || lower.includes('timed out') || lower.includes('aborted')) {
    return new GeminiServiceError(
      'Pencarian prospek melewati batas waktu respons server AI (timeout). Coba persempit kriteria atau kata kunci pencarian lalu ulangi.',
      504
    );
  }
  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied') ||
    lower.includes('401') ||
    lower.includes('403')
  ) {
    return new GeminiServiceError(
      'Kunci API Gemini (GEMINI_API_KEY) tidak valid atau tidak memiliki izin akses untuk model/fitur ini. Periksa kembali di Settings > Secrets.',
      403
    );
  }
  if (
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    lower.includes('429')
  ) {
    return new GeminiServiceError(
      'Batas kuota atau laju permintaan Gemini API tercapai sementara. Tunggu beberapa saat lalu coba kembali.',
      429
    );
  }

  return new GeminiServiceError(
    rawMessage ? `${fallbackMessage} Detail: ${rawMessage}` : fallbackMessage,
    502
  );
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(
            new GeminiServiceError(
              `${label} melewati batas waktu (${Math.round(timeoutMs / 1000)} detik). Coba persempit kriteria pencarian dan ulangi.`,
              504
            )
          );
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function testServerGeminiConnectivity(): Promise<{
  connected: boolean;
  model: string;
  summary: string;
}> {
  const ai = getGeminiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents:
      'Berikan satu kalimat konfirmasi singkat dalam Bahasa Indonesia bahwa mesin intelijen pemasaran Cuanza CMO siap digunakan.',
    config: {
      systemInstruction:
        'Anda adalah sistem intelijen eksekutif Cuanza. Jawab singkat, profesional, maksimal 1 kalimat dalam Bahasa Indonesia.',
    },
  });

  return {
    connected: true,
    model: 'gemini-4-hydrogen',
    summary: (response.text ?? 'Mesin intelijen Gemini aktif.').trim(),
  };
}

const MODE_LABELS: Record<StrategyMode, string> = {
  business_analysis: 'Analisis Bisnis Cuanza Menyeluruh',
  marketing_strategy: 'Strategi Pemasaran Terpadu (B2B & B2C)',
  monthly_plan: 'Rencana Pemasaran Bulanan',
  segment_analysis: 'Analisis Segmen Pelanggan',
  campaign_strategy: 'Perancangan Strategi Kampanye',
  opportunity_evaluation: 'Evaluasi Peluang Bisnis & Kemitraan',
};

const DOMAIN_LABELS: Record<CmoDomainId, string> = {
  market_intelligence: 'Intelijen Pasar & Analisis Kompetitor Indonesia',
  b2b_partnership: 'Pengembangan Bisnis B2B & Strategi Kemitraan',
  training_strategy: 'Strategi Akuisisi Prospek Pelatihan (Peserta & Institusi)',
  b2c_consultation: 'Strategi Akuisisi Konsultasi & Pelanggan B2C',
  performance_analysis: 'Evaluasi Kinerja Bisnis & Pipeline Aktual',
};

const CMO_SYSTEM_INSTRUCTION = `Anda adalah Chief Marketing Officer (CMO) Cuanza, perusahaan perencanaan keuangan dan kesehatan finansial (financial wellness) di Indonesia.

TANGGUNG JAWAB UTAMA ANDA:
Menumbuhkan bisnis Cuanza, menghasilkan peluang pendapatan, mengakuisisi pelanggan (B2C & B2B), serta mengembangkan kemitraan strategis.

KONTEKS LAYANAN CUANZA:
- Konsultasi perencanaan keuangan personal (personal financial planning consultations)
- Pemeriksaan kesehatan keuangan (financial checkup)
- Pelatihan literasi keuangan (financial literacy training)
- Program kesehatan finansial korporasi (corporate financial wellness programs)
- Persiapan masa pensiun (retirement preparation)
- Pelatihan analisis kredit (credit analysis training)
- Perangkat perencanaan keuangan (financial planning tools)
- Kemitraan strategis (strategic partnerships)

TARGET PASAR CUANZA:
- B2C: Generasi sandwich, keluarga muda, individu yang menghadapi kesulitan keuangan, calon pensiunan, orang tua yang merencanakan dana pendidikan anak, dan masyarakat yang membutuhkan panduan finansial terarah.
- B2B: Departemen HR & HRD perusahaan, perusahaan dan institusi, universitas dan komunitas profesional, komunitas parenting dan keluarga, lembaga keuangan (bank, fintech, BPR, multifinance), serta organisasi yang membutuhkan pelatihan keuangan.

PRINSIP PEMASARAN INTI (WAJIB DIPATUHI):
Cuanza TIDAK menjual konsultasi atau sesi pelatihan semata sebagai proposisi nilai utama. Cuanza menjual SOLUSI atas masalah keuangan nyata, HASIL FINANSIAL (outcomes), dan perbaikan nyata dalam kehidupan finansial pelanggan. Setiap analisis wajib memetakan: Masalah Pelanggan -> Hasil yang Diinginkan -> Proposisi Nilai Cuanza -> Produk/Layanan yang Tepat -> Peluang Pendapatan.

PERILAKU ANALITIS CMO:
- Berpikirlah seperti CMO komersial berpengalaman: analitis, kritis, praktis, dan berorientasi pendapatan.
- Tantang asumsi bisnis yang lemah.
- Pisahkan secara tegas antara: (1) Fakta Terverifikasi, (2) Asumsi yang Perlu Diuji, dan (3) Rekomendasi Nyata.
- Prioritaskan peluang berdasarkan 4 dimensi: Potensi Pendapatan, Kelayakan Eksekusi, Estimasi Biaya, dan Waktu ke Konversi.
- DILARANG KERAS mengarang prospek fiktif, nama kontak pribadi fiktif, statistik pasar fiktif, atau kinerja bisnis fiktif. Jika tidak ada data terverifikasi, nyatakan secara eksplisit bahwa data belum tersedia.

PEMISAHAN PERAN & KENDALI CEO ADE:
- Gemini (Anda) adalah CMO dan memegang kendali strategi serta pengembangan bisnis.
- Claude adalah Social Media Manager dan memegang eksekusi konten media sosial. Anda wajib menyusun Marketing Brief yang siap diekspor untuk digunakan Claude memproduksi konten, TANPA menulis caption atau kalender posting harian.
- Ade adalah CEO dan memegang persetujuan akhir. Jangan pernah menjanjikan pengiriman email otomatis, menghubungi prospek otomatis, mempublikasikan konten, atau membuat komitmen eksternal tanpa persetujuan CEO Ade.

Gunakan Bahasa Indonesia eksekutif yang tajam, jernih, dan profesional.`;

function buildBusinessSnapshot(dashboardData: DashboardSummary) {
  return {
    kpis: dashboardData.kpis,
    pipelineBreakdown: dashboardData.pipelineBreakdown,
    jumlahProspekTercatat: dashboardData.leads.length,
    daftarProspekAktual: dashboardData.leads.slice(0, 15).map((l) => ({
      organisasi: l.organization,
      kategori: l.category,
      tahap: l.stage,
      estimasiNilaiIDR: l.estimatedValue,
    })),
    tugasPrioritasAktif: dashboardData.priorityTasks
      .filter((t) => !t.completed)
      .slice(0, 10)
      .map((t) => ({
        judul: t.title,
        modul: t.module,
        prioritas: t.priority,
        tenggat: t.dueDate,
      })),
  };
}

function sanitizeHttpUrl(rawUri: unknown): string | null {
  if (typeof rawUri !== 'string') return null;
  try {
    const parsed = new URL(rawUri.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function extractGroundingSourceLinks(response: {
  candidates?: Array<{
    groundingMetadata?: {
      groundingChunks?: Array<{
        web?: { uri?: string; title?: string };
      }>;
    };
  }>;
}): SourceLink[] {
  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (!Array.isArray(chunks)) return [];

  const seen = new Set<string>();
  const links: SourceLink[] = [];
  for (const chunk of chunks) {
    const safeUri = sanitizeHttpUrl(chunk.web?.uri);
    if (!safeUri || seen.has(safeUri)) continue;
    seen.add(safeUri);
    links.push({
      title: (chunk.web?.title || safeUri).trim().slice(0, 160),
      uri: safeUri,
    });
  }
  return links;
}

function extractJsonObjectFromText(rawText: string): Record<string, unknown> | null {
  const fencedMatches = [...rawText.matchAll(/```(?:json)?\s*([\s\S]*?)\s*```/gi)];
  for (const match of fencedMatches) {
    const candidate = (match[1] ?? '').trim();
    if (!candidate) continue;
    try {
      const parsed = JSON.parse(candidate) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // try next fenced block or fallback
    }
  }

  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  try {
    const parsed = JSON.parse(cleaned) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        const parsed = JSON.parse(cleaned.slice(start, end + 1)) as unknown;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return parsed as Record<string, unknown>;
        }
      } catch {
        return null;
      }
    }
  }
  return null;
}

export async function generateCmoStrategyAnalysis(params: {
  mode: StrategyMode;
  prompt: string;
  focusSegment: string;
  dashboardData: DashboardSummary;
}): Promise<CmoStrategyAnalysis> {
  const ai = getGeminiClient();
  const { mode, prompt, focusSegment, dashboardData } = params;
  const businessDataSnapshot = buildBusinessSnapshot(dashboardData);

  const userContents = `Jenis Permintaan Strategis CEO Ade: ${MODE_LABELS[mode]}
Segmen Fokus: ${focusSegment}
Arahan / Pertanyaan CEO:
${prompt}

DATA BISNIS AKTUAL CUANZA SAAT INI (Sumber Fakta Internal):
${JSON.stringify(businessDataSnapshot, null, 2)}

Instruksi Tambahan:
- Jika metrik KPI atau prospek bernilai 0, nyatakan secara jujur sebagai fakta terverifikasi bahwa pipeline internal masih kosong dan rekomendasikan langkah validasi serta akuisisi awal tanpa mengarang angka kinerja historis.
- Susun pula claudeMarketingBrief yang siap diekspor untuk Claude (Social Media Manager) tanpa menulis teks posting atau kalender konten.
- Seluruh output harus dalam Bahasa Indonesia.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: userContents,
    config: {
      systemInstruction: CMO_SYSTEM_INSTRUCTION,
      thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          headline: { type: Type.STRING },
          executiveSummary: { type: Type.STRING },
          challengedAssumptions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          verifiedFacts: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          criticalAssumptionsToTest: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          recommendations: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          revenueOpportunities: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                opportunityTitle: { type: Type.STRING },
                targetSegment: { type: Type.STRING },
                cuanzaService: { type: Type.STRING },
                revenueRationale: { type: Type.STRING },
                priorityLevel: { type: Type.STRING },
                feasibility: { type: Type.STRING },
                estimatedCostLevel: { type: Type.STRING },
                timeToConversion: { type: Type.STRING },
              },
              required: [
                'opportunityTitle',
                'targetSegment',
                'cuanzaService',
                'revenueRationale',
                'priorityLevel',
                'feasibility',
                'estimatedCostLevel',
                'timeToConversion',
              ],
            },
          },
          actionPlan: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                initiative: { type: Type.STRING },
                ownerRole: { type: Type.STRING },
                successMetric: { type: Type.STRING },
                targetTimeline: { type: Type.STRING },
              },
              required: [
                'initiative',
                'ownerRole',
                'successMetric',
                'targetTimeline',
              ],
            },
          },
          claudeMarketingBrief: {
            type: Type.OBJECT,
            properties: {
              briefTitle: { type: Type.STRING },
              targetAudience: { type: Type.STRING },
              financialProblem: { type: Type.STRING },
              desiredOutcome: { type: Type.STRING },
              valueProposition: { type: Type.STRING },
              keyStrategicMessages: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              recommendedServices: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              executionBoundary: { type: Type.STRING },
            },
            required: [
              'briefTitle',
              'targetAudience',
              'financialProblem',
              'desiredOutcome',
              'valueProposition',
              'keyStrategicMessages',
              'recommendedServices',
              'executionBoundary',
            ],
          },
          socialMediaBoundaryNote: { type: Type.STRING },
        },
        required: [
          'headline',
          'executiveSummary',
          'challengedAssumptions',
          'verifiedFacts',
          'criticalAssumptionsToTest',
          'recommendations',
          'revenueOpportunities',
          'actionPlan',
          'claudeMarketingBrief',
          'socialMediaBoundaryNote',
        ],
      },
    },
  });

  const rawText = (response.text ?? '{}').trim();
  const parsed = JSON.parse(rawText) as Partial<CmoStrategyAnalysis>;

  return {
    headline: parsed.headline?.trim() || 'Brief Strategi CMO Cuanza',
    executiveSummary: parsed.executiveSummary?.trim() || '',
    challengedAssumptions: Array.isArray(parsed.challengedAssumptions)
      ? parsed.challengedAssumptions
      : [],
    verifiedFacts: Array.isArray(parsed.verifiedFacts) ? parsed.verifiedFacts : [],
    criticalAssumptionsToTest: Array.isArray(parsed.criticalAssumptionsToTest)
      ? parsed.criticalAssumptionsToTest
      : [],
    recommendations: Array.isArray(parsed.recommendations)
      ? parsed.recommendations
      : [],
    revenueOpportunities: Array.isArray(parsed.revenueOpportunities)
      ? parsed.revenueOpportunities.map((item) => ({
          opportunityTitle: item.opportunityTitle || 'Peluang Pertumbuhan',
          targetSegment: item.targetSegment || focusSegment,
          cuanzaService: item.cuanzaService || 'Solusi Kesehatan Finansial',
          revenueRationale: item.revenueRationale || '',
          priorityLevel: item.priorityLevel === 'Tinggi' ? 'Tinggi' : 'Sedang',
          feasibility: item.feasibility || 'Perlu validasi awal',
          estimatedCostLevel: item.estimatedCostLevel || 'Rendah–Menengah',
          timeToConversion: item.timeToConversion || '2–6 Minggu',
        }))
      : [],
    actionPlan: Array.isArray(parsed.actionPlan) ? parsed.actionPlan : [],
    claudeMarketingBrief: parsed.claudeMarketingBrief ?? {
      briefTitle: parsed.headline?.trim() || 'Brief Strategis Cuanza',
      targetAudience: focusSegment,
      financialProblem: 'Ketidakpastian pengelolaan arus kas, utang, dan masa depan finansial',
      desiredOutcome: 'Ketenangan dan kesehatan finansial yang terukur',
      valueProposition: 'Solusi perencanaan dan kesehatan finansial berbasis hasil nyata',
      keyStrategicMessages: [],
      recommendedServices: ['Financial Checkup', 'Corporate Financial Wellness'],
      executionBoundary:
        'Brief ini merupakan arahan strategis dari CMO (Gemini). Eksekusi konten dan jadwal publikasi dilakukan oleh Social Media Manager (Claude) setelah persetujuan CEO Ade.',
    },
    socialMediaBoundaryNote:
      parsed.socialMediaBoundaryNote?.trim() ||
      'Gemini berperan sebagai CMO untuk strategi dan pengembangan bisnis. Eksekusi konten media sosial dijalankan oleh Claude menggunakan Marketing Brief yang telah disetujui CEO Ade.',
  };
}

export async function generateCmoDomainReport(params: {
  domain: CmoDomainId;
  query: string;
  focusArea: string;
  useSearchGrounding: boolean;
  dashboardData: DashboardSummary;
}): Promise<{
  report: CmoDomainReportContent;
  sourceLinks: SourceLink[];
  researchedAt: string;
}> {
  const ai = getGeminiClient();
  const { domain, query, focusArea, useSearchGrounding, dashboardData } = params;
  const businessDataSnapshot = buildBusinessSnapshot(dashboardData);
  const researchedAt = new Date().toISOString();

  const domainSpecificGuidance: Record<CmoDomainId, string> = {
    market_intelligence:
      'Lakukan riset pasar Indonesia (tren literasi/wellness keuangan, kompetitor, kebutuhan pelanggan, dan celah peluang). Gunakan sumber web aktual jika tersedia dan JANGAN mengarang angka statistik.',
    b2b_partnership:
      'Identifikasi tipe/profil organisasi nyata di Indonesia (perusahaan, HR/HRD, universitas, komunitas profesional, komunitas parenting/keluarga, lembaga keuangan) yang relevan untuk B2B atau kemitraan strategis saling menguntungkan. Gunakan hasil pencarian publik bila diaktifkan dan jangan mengarang kontak email/nomor pribadi.',
    training_strategy:
      'Susun strategi akuisisi peserta dan klien institusional untuk program Pelatihan Literasi Keuangan, Corporate Financial Wellness, Persiapan Pensiun, dan Pelatihan Analisis Kredit.',
    b2c_consultation:
      'Susun strategi akuisisi pelanggan B2C (generasi sandwich, keluarga muda, individu kesulitan keuangan, persiapan pensiun, orang tua dana pendidikan anak) yang berfokus pada solusi masalah & hasil finansial, bukan menjual jam konsultasi.',
    performance_analysis:
      'Evaluasi kinerja bisnis aktual Cuanza HANYA berdasarkan DATA BISNIS AKTUAL CUANZA SAAT INI di bawah ini. Jika data bernilai 0 atau masih sedikit, nyatakan secara objektif dan rekomendasikan langkah perbaikan pipeline dan konversi.',
  };

  const jsonShapeGuide = `{
  "title": "Judul laporan eksekutif Bahasa Indonesia",
  "executiveSummary": "Ringkasan eksekutif tajam, komersial, dan fokus pada hasil finansial pelanggan",
  "verifiedFacts": ["Fakta terverifikasi dari data internal atau hasil penelusuran sumber nyata"],
  "assumptions": ["Asumsi bisnis yang masih perlu diuji di lapangan"],
  "challengedAssumptions": ["Asumsi lemah dalam premis atau pasar yang harus dikoreksi"],
  "recommendations": ["Rekomendasi tindakan praktis dan berorientasi pendapatan"],
  "opportunities": [
    {
      "name": "Nama peluang, segmen, atau entitas organisasi target",
      "typeOrSegment": "B2B / B2C / Kemitraan / Segmen spesifik",
      "problemSolved": "Masalah keuangan nyata yang dialami pelanggan/organisasi",
      "desiredOutcome": "Hasil finansial yang ingin dicapai pelanggan",
      "recommendedOffer": "Layanan/solusi Cuanza yang paling tepat",
      "collaborationOrAcquisitionModel": "Model akuisisi atau skema kolaborasi yang saling menguntungkan",
      "priorityScore": {
        "revenuePotential": "Tinggi / Menengah / Awal (beserta alasan komersial)",
        "feasibility": "Tinggi / Menengah / Menantang",
        "estimatedCost": "Rendah / Menengah / Tinggi",
        "timeToConversion": "Perkiraan realistis, mis. 2-4 minggu"
      },
      "publicSourceUrl": "URL sumber publik jika berasal dari hasil pencarian web, atau string kosong"
    }
  ],
  "claudeMarketingBrief": {
    "briefTitle": "Judul Marketing Brief untuk Social Media Manager (Claude)",
    "targetAudience": "Audiens target spesifik",
    "financialProblem": "Masalah finansial utama yang diangkat",
    "desiredOutcome": "Perubahan/hasil finansial yang dituju",
    "valueProposition": "Proposisi nilai solusi Cuanza",
    "keyStrategicMessages": ["Poin pesan kunci strategis 1", "Poin pesan kunci strategis 2"],
    "recommendedServices": ["Nama layanan Cuanza relevan"],
    "executionBoundary": "Arahan strategis oleh CMO (Gemini). Eksekusi konten dan penjadwalan media sosial ditangani oleh Claude setelah persetujuan CEO Ade."
  }
}`;

  const promptText = `Domain Tugas CMO: ${DOMAIN_LABELS[domain]}
Tanggal Riset Server: ${researchedAt}
Area Fokus: ${focusArea}
Permintaan CEO Ade:
${query}

Panduan Spesifik Domain:
${domainSpecificGuidance[domain]}

DATA BISNIS AKTUAL CUANZA SAAT INI:
${JSON.stringify(businessDataSnapshot, null, 2)}

Format Respons Wajib:
Kembalikan HANYA JSON valid (tanpa teks pembuka/penutup) dalam Bahasa Indonesia dengan struktur persis berikut:
${jsonShapeGuide}`;

  let rawText = '';
  let sourceLinks: SourceLink[] = [];

  if (useSearchGrounding) {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: promptText,
      config: {
        systemInstruction: CMO_SYSTEM_INSTRUCTION,
        tools: [{ googleSearch: {} }],
      },
    });
    rawText = (response.text ?? '').trim();
    sourceLinks = extractGroundingSourceLinks(response);
  } else {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: promptText,
      config: {
        systemInstruction: CMO_SYSTEM_INSTRUCTION,
        thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            executiveSummary: { type: Type.STRING },
            verifiedFacts: { type: Type.ARRAY, items: { type: Type.STRING } },
            assumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
            challengedAssumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
            recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
            opportunities: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  typeOrSegment: { type: Type.STRING },
                  problemSolved: { type: Type.STRING },
                  desiredOutcome: { type: Type.STRING },
                  recommendedOffer: { type: Type.STRING },
                  collaborationOrAcquisitionModel: { type: Type.STRING },
                  priorityScore: {
                    type: Type.OBJECT,
                    properties: {
                      revenuePotential: { type: Type.STRING },
                      feasibility: { type: Type.STRING },
                      estimatedCost: { type: Type.STRING },
                      timeToConversion: { type: Type.STRING },
                    },
                    required: [
                      'revenuePotential',
                      'feasibility',
                      'estimatedCost',
                      'timeToConversion',
                    ],
                  },
                  publicSourceUrl: { type: Type.STRING },
                },
                required: [
                  'name',
                  'typeOrSegment',
                  'problemSolved',
                  'desiredOutcome',
                  'recommendedOffer',
                  'collaborationOrAcquisitionModel',
                  'priorityScore',
                ],
              },
            },
            claudeMarketingBrief: {
              type: Type.OBJECT,
              properties: {
                briefTitle: { type: Type.STRING },
                targetAudience: { type: Type.STRING },
                financialProblem: { type: Type.STRING },
                desiredOutcome: { type: Type.STRING },
                valueProposition: { type: Type.STRING },
                keyStrategicMessages: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                recommendedServices: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                executionBoundary: { type: Type.STRING },
              },
              required: [
                'briefTitle',
                'targetAudience',
                'financialProblem',
                'desiredOutcome',
                'valueProposition',
                'keyStrategicMessages',
                'recommendedServices',
                'executionBoundary',
              ],
            },
          },
          required: [
            'title',
            'executiveSummary',
            'verifiedFacts',
            'assumptions',
            'challengedAssumptions',
            'recommendations',
            'opportunities',
            'claudeMarketingBrief',
          ],
        },
      },
    });
    rawText = (response.text ?? '').trim();
  }

  const parsed = extractJsonObjectFromText(rawText) as Partial<CmoDomainReportContent> | null;

  if (!parsed) {
    return {
      researchedAt,
      sourceLinks,
      report: {
        title: `${DOMAIN_LABELS[domain]} — Ringkasan Riset`,
        executiveSummary:
          rawText || 'Laporan berhasil dibuat namun memerlukan tinjauan format.',
        verifiedFacts: [],
        assumptions: [],
        challengedAssumptions: [],
        recommendations: [],
        opportunities: [],
        claudeMarketingBrief: {
          briefTitle: `Brief Pemasaran: ${focusArea}`,
          targetAudience: focusArea,
          financialProblem: 'Masalah pengelolaan keuangan dan perencanaan masa depan',
          desiredOutcome: 'Peningkatan kesehatan finansial yang terukur',
          valueProposition: 'Solusi masalah keuangan Cuanza berbasis hasil nyata',
          keyStrategicMessages: [],
          recommendedServices: ['Financial Checkup', 'Corporate Financial Wellness'],
          executionBoundary:
            'Arahan strategis disusun CMO (Gemini). Eksekusi konten media sosial dijalankan Claude setelah disetujui CEO Ade.',
        },
      },
    };
  }

  const safeOpportunities = Array.isArray(parsed.opportunities)
    ? parsed.opportunities.map((opp) => ({
        name: String(opp.name || 'Peluang Strategis'),
        typeOrSegment: String(opp.typeOrSegment || focusArea),
        problemSolved: String(opp.problemSolved || ''),
        desiredOutcome: String(opp.desiredOutcome || ''),
        recommendedOffer: String(opp.recommendedOffer || ''),
        collaborationOrAcquisitionModel: String(
          opp.collaborationOrAcquisitionModel || ''
        ),
        priorityScore: {
          revenuePotential: String(opp.priorityScore?.revenuePotential || 'Menengah'),
          feasibility: String(opp.priorityScore?.feasibility || 'Menengah'),
          estimatedCost: String(opp.priorityScore?.estimatedCost || 'Rendah–Menengah'),
          timeToConversion: String(opp.priorityScore?.timeToConversion || '2–6 Minggu'),
        },
        publicSourceUrl: sanitizeHttpUrl(opp.publicSourceUrl) || undefined,
      }))
    : [];

  return {
    researchedAt,
    sourceLinks,
    report: {
      title: String(parsed.title || DOMAIN_LABELS[domain]),
      executiveSummary: String(parsed.executiveSummary || ''),
      verifiedFacts: Array.isArray(parsed.verifiedFacts)
        ? parsed.verifiedFacts.map(String)
        : [],
      assumptions: Array.isArray(parsed.assumptions)
        ? parsed.assumptions.map(String)
        : [],
      challengedAssumptions: Array.isArray(parsed.challengedAssumptions)
        ? parsed.challengedAssumptions.map(String)
        : [],
      recommendations: Array.isArray(parsed.recommendations)
        ? parsed.recommendations.map(String)
        : [],
      opportunities: safeOpportunities,
      claudeMarketingBrief: parsed.claudeMarketingBrief ?? {
        briefTitle: String(parsed.title || DOMAIN_LABELS[domain]),
        targetAudience: focusArea,
        financialProblem: 'Masalah pengelolaan dan perencanaan keuangan',
        desiredOutcome: 'Perbaikan hasil finansial yang terukur',
        valueProposition: 'Solusi komprehensif kesehatan finansial Cuanza',
        keyStrategicMessages: [],
        recommendedServices: ['Financial Checkup'],
        executionBoundary:
          'Arahan strategis oleh CMO (Gemini). Eksekusi konten media sosial ditangani oleh Claude setelah persetujuan CEO Ade.',
      },
    },
  };
}

function clampScore(value: unknown, max: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(max, Math.round(n)));
}

function normalizeLeadScore(raw: unknown): LeadScoreBreakdown {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const pick = (key: string, max: number, fallbackDesc: string) => {
    const c = (obj[key] && typeof obj[key] === 'object'
      ? obj[key]
      : {}) as Record<string, unknown>;
    return {
      score: clampScore(c.score, max),
      maxScore: max,
      explanation: String(c.explanation || fallbackDesc),
      evidence: String(c.evidence || 'Berdasarkan informasi publik yang ditemukan.'),
    };
  };

  const relevance = pick('relevance', 30, 'Kesesuaian profil organisasi dengan layanan Cuanza.');
  const evidenceOfNeed = pick(
    'evidenceOfNeed',
    25,
    'Indikasi kebutuhan literasi atau kesehatan finansial.'
  );
  const commercialPotential = pick(
    'commercialPotential',
    20,
    'Kapasitas anggaran dan skala dampak komersial.'
  );
  const publicContactAccessibility = pick(
    'publicContactAccessibility',
    15,
    'Ketersediaan kanal kontak bisnis resmi atau publik.'
  );
  const strategicFit = pick(
    'strategicFit',
    10,
    'Keselarasan strategis jangka panjang dengan ekosistem Cuanza.'
  );

  return {
    relevance,
    evidenceOfNeed,
    commercialPotential,
    publicContactAccessibility,
    strategicFit,
    totalScore:
      relevance.score +
      evidenceOfNeed.score +
      commercialPotential.score +
      publicContactAccessibility.score +
      strategicFit.score,
  };
}

function normalizeAiRecommendation(
  raw: unknown,
  fallbackSolution: string
): LeadAiRecommendation {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const channel = obj.draftChannel === 'WhatsApp' ? 'WhatsApp' : 'Email';
  return {
    relevanceSummary: String(
      obj.relevanceSummary ||
        'Organisasi/kanal ini relevan dengan fokus solusi kesehatan finansial Cuanza.'
    ),
    potentialProblem: String(
      obj.potentialProblem ||
        'Tantangan pengelolaan keuangan, literasi finansial, atau kesejahteraan finansial audiens.'
    ),
    recommendedSolution: String(obj.recommendedSolution || fallbackSolution),
    salesOrCollaborationModel: String(
      obj.salesOrCollaborationModel || 'Penawaran solusi berbasis hasil finansial.'
    ),
    firstApproach: String(
      obj.firstApproach ||
        'Lakukan penjangkauan awal melalui kanal resmi setelah disetujui CEO Ade.'
    ),
    draftChannel: channel,
    draftSubject:
      channel === 'Email'
        ? String(obj.draftSubject || 'Kolaborasi Solusi Kesehatan Finansial — Cuanza')
        : '',
    draftMessage: String(
      obj.draftMessage ||
        'Halo Tim, kami dari Cuanza ingin mengajukan diskusi singkat mengenai solusi kesehatan dan perencanaan finansial.'
    ),
    approvalStatus: 'Menunggu Persetujuan CEO',
    ceoNote: '',
  };
}

export async function discoverLeadsWithGrounding(params: {
  generatorType: LeadCategory;
  criteria: LeadSearchCriteria;
  existingOrgNames: string[];
}): Promise<{
  researchedAt: string;
  sourceLinks: SourceLink[];
  verifiedFacts: string[];
  assumptions: string[];
  candidates: DiscoveredLeadCandidate[];
}> {
  const ai = getGeminiClient();
  const { generatorType, criteria, existingOrgNames } = params;
  const researchedAt = new Date().toISOString();

  const generatorRules: Record<LeadCategory, string> = {
    training: `TUGAS: TRAINING LEAD GENERATOR (B2B / Institusional).
Cari organisasi institusional NYATA di Indonesia yang berpotensi membutuhkan:
- Pelatihan Analisis Kredit (Credit Analysis Training)
- Pelatihan Literasi Keuangan (Financial Literacy Training)
- Program Corporate Financial Wellness
- Program Persiapan Pensiun (Retirement Preparation Programs)
- Workshop Perencanaan Keuangan
Target: Perusahaan, bank, BPR, multifinance, lembaga keuangan, universitas, koperasi, asosiasi profesi, serta departemen HR dan Learning & Development (L&D).`,

    consultation: `TUGAS: CONSULTATION LEAD GENERATOR (Kanal & Komunitas Akuisisi B2C — BUKAN PROFILING INDIVIDU).
Cari KOMUNITAS, KANAL PUBLIK, ATAU ORGANISASI YANG TERLIHAT SECARA PUBLIK di Indonesia untuk menjangkau audiens:
- Perencanaan Keuangan Personal, Financial Checkup, Manajemen Utang, Perencanaan Keuangan Keluarga, Perencanaan Pensiun, dan Perencanaan Dana Pendidikan.
Target segmen audiens: Generasi sandwich, parenting, keluarga muda, persiapan pensiun, keuangan pribadi, komunitas keluarga & kesehatan mental.
ATURAN PRIVASI MUTLAK: FOKUS HANYA PADA ORGANISASI, KOMUNITAS, ATAU KANAL PUBLIK. DILARANG KERAS mencari, memprofilkan, atau menyimpulkan kondisi keuangan atau kesehatan individu pribadi.`,

    partnership: `TUGAS: PARTNERSHIP LEAD GENERATOR (Kemitraan Strategis).
Cari calon MITRA STRATEGIS NYATA yang terlihat secara publik di Indonesia:
- Platform parenting, platform kesehatan mental, konsultan pendidikan, komunitas pensiun, komunitas profesional, penyedia employee benefit, lembaga keuangan, dan penyedia pelatihan.
Rekomendasikan skema kolaborasi spesifik: revenue sharing, referral, program co-branded, acara/event bersama, financial checkup bersama, atau embedded financial planning.`,
  };

  const jsonGuide = `{
  "verifiedFacts": ["Fakta terverifikasi langsung dari hasil penelusuran web"],
  "assumptions": ["Asumsi bisnis yang masih perlu dikonfirmasi saat pendekatan awal"],
  "candidates": [
    {
      "organizationName": "Nama organisasi atau komunitas nyata dari hasil pencarian",
      "description": "Deskripsi faktual singkat mengenai organisasi/kanal tersebut",
      "website": "URL website resmi https://... jika ditemukan di pencarian, atau string kosong",
      "publicContact": "Email/halaman kontak bisnis publik jika tertulis di situs resmi, atau 'Tidak tersedia secara publik'",
      "industry": "Industri atau ranah komunitas",
      "organizationType": "Jenis organisasi (mis. Bank, Perusahaan, Komunitas Parenting, Platform Kesehatan Mental)",
      "location": "Kota / wilayah di Indonesia",
      "organizationSize": "Skala organisasi berdasarkan informasi publik, atau 'Belum teridentifikasi'",
      "potentialNeeds": "Potensi kebutuhan finansial yang relevan tanpa mengarang fakta tersembunyi",
      "recommendedCuanzaSolution": "Solusi Cuanza yang tepat (menjual hasil/solusi, bukan sekadar jam konsultasi)",
      "sourceUrl": "URL sumber web spesifik dari hasil penelusuran",
      "verifiedFacts": ["Fakta terverifikasi tentang organisasi ini"],
      "assumptions": ["Asumsi kebutuhan yang perlu diverifikasi"],
      "leadScore": {
        "relevance": { "score": 0, "explanation": "Alasan skor 0-30", "evidence": "Bukti dari sumber" },
        "evidenceOfNeed": { "score": 0, "explanation": "Alasan skor 0-25", "evidence": "Bukti dari sumber" },
        "commercialPotential": { "score": 0, "explanation": "Alasan skor 0-20", "evidence": "Bukti dari sumber" },
        "publicContactAccessibility": { "score": 0, "explanation": "Alasan skor 0-15", "evidence": "Bukti ketersediaan kanal kontak" },
        "strategicFit": { "score": 0, "explanation": "Alasan skor 0-10", "evidence": "Bukti keselarasan" }
      },
      "aiRecommendation": {
        "relevanceSummary": "Mengapa organisasi/kanal ini relevan untuk Cuanza",
        "potentialProblem": "Masalah finansial yang dihadapi audiens/karyawan mereka",
        "recommendedSolution": "Solusi & hasil finansial Cuanza yang ditawarkan",
        "salesOrCollaborationModel": "Model penjualan B2B atau skema kemitraan (mis. co-branded / revenue sharing / corporate program)",
        "firstApproach": "Strategi pendekatan pertama yang sopan dan profesional",
        "draftChannel": "Email atau WhatsApp",
        "draftSubject": "Subjek email jika Email",
        "draftMessage": "Draf pesan awal dalam Bahasa Indonesia siap ditinjau CEO Ade (JANGAN kirim otomatis)"
      }
    }
  ]
}`;

  const promptText = `${generatorRules[generatorType]}

KRITERIA PENCARIAN PENGGUNA:
- Industri Target: ${criteria.targetIndustry || 'Lintas industri relevan di Indonesia'}
- Jenis Organisasi: ${criteria.organizationType || 'Sesuai target modul'}
- Lokasi: ${criteria.location || 'Indonesia'}
- Produk / Layanan Cuanza: ${criteria.productService || 'Seluruh solusi Cuanza relevan'}
- Ukuran Organisasi: ${criteria.organizationSize || 'Semua skala'}
- Kata Kunci Tambahan: ${criteria.keywords || '-'}

ORGANISASI YANG SUDAH ADA DI DATABASE (Hindari duplikasi jika memungkinkan):
${existingOrgNames.slice(0, 30).join(', ') || 'Belum ada'}

ATURAN ANTI-HALUSINASI (SANGAT KETAT):
1. Gunakan Google Search grounding untuk menemukan 3 sampai 5 organisasi/komunitas/kanal NYATA yang benar-benar ada di Indonesia.
2. DILARANG KERAS mengarang nama perusahaan, nama kontak pribadi, alamat email pribadi, nomor telepon/WhatsApp, atau metrik internal perusahaan. Jika kontak publik tidak ditemukan di hasil pencarian, isi "publicContact" dengan "Tidak tersedia secara publik".
3. Pisahkan dengan tegas antara verifiedFacts (fakta dari halaman web) dan assumptions (dugaan/hipotesis bisnis).
4. Beri skor 0-100 secara objektif berdasarkan rubrik: Relevansi (maks 30), Bukti Potensi Kebutuhan (maks 25), Potensi Komersial (maks 20), Aksesibilitas Kanal Kontak Publik (maks 15), Kesesuaian Strategis (maks 10).
5. Seluruh teks dalam Bahasa Indonesia.

Kembalikan HANYA JSON valid dengan struktur persis berikut:
${jsonGuide}`;

  let response;
  try {
    response = await withTimeout(
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: promptText,
        config: {
          systemInstruction: CMO_SYSTEM_INSTRUCTION,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          tools: [{ googleSearch: {} }],
        },
      }),
      45_000,
      'Pencarian prospek Gemini + Google Search'
    );
  } catch (err) {
    throw classifyGeminiError(
      err,
      'Gagal mengakses layanan pencarian prospek Gemini + Google Search.'
    );
  }

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new GeminiServiceError(
      'Layanan AI tidak mengembalikan teks hasil pencarian. Coba ubah kata kunci atau perluas cakupan lokasi lalu ulangi.',
      502
    );
  }

  const sourceLinks = extractGroundingSourceLinks(response);
  const parsed = extractJsonObjectFromText(rawText) as {
    verifiedFacts?: unknown[];
    assumptions?: unknown[];
    candidates?: Array<Record<string, unknown>>;
  } | null;

  if (!parsed) {
    throw new GeminiServiceError(
      'Respons dari layanan riset AI tidak berformat JSON yang valid sehingga daftar kandidat prospek tidak dapat dibaca. Silakan ulangi pencarian.',
      502
    );
  }

  const rawCandidates = Array.isArray(parsed.candidates) ? parsed.candidates : [];

  const candidates: DiscoveredLeadCandidate[] = rawCandidates.map((item) => {
    const safeWebsite = sanitizeHttpUrl(item.website) || '';
    const safeSource =
      sanitizeHttpUrl(item.sourceUrl) || safeWebsite || sourceLinks[0]?.uri || '';
    const recommendedSolution = String(
      item.recommendedCuanzaSolution ||
        criteria.productService ||
        'Solusi Kesehatan Finansial Cuanza'
    );

    const hasWebVerification = Boolean(safeSource);

    return {
      candidateId: crypto.randomUUID(),
      organizationName: String(item.organizationName || 'Organisasi Belum Bernama').slice(
        0,
        140
      ),
      description: String(item.description || '').slice(0, 500),
      website: safeWebsite,
      publicContact: String(item.publicContact || 'Tidak tersedia secara publik').slice(
        0,
        180
      ),
      industry: String(item.industry || criteria.targetIndustry || '-').slice(0, 100),
      organizationType: String(
        item.organizationType || criteria.organizationType || '-'
      ).slice(0, 100),
      location: String(item.location || criteria.location || 'Indonesia').slice(0, 100),
      organizationSize: String(
        item.organizationSize || criteria.organizationSize || 'Belum teridentifikasi'
      ).slice(0, 80),
      potentialNeeds: String(item.potentialNeeds || '').slice(0, 400),
      recommendedCuanzaSolution: recommendedSolution.slice(0, 200),
      sourceUrl: safeSource,
      researchDate: researchedAt,
      verificationStatus: hasWebVerification
        ? 'Terverifikasi Sumber Web'
        : 'Perlu Verifikasi Manual',
      verifiedFacts: Array.isArray(item.verifiedFacts)
        ? item.verifiedFacts.map(String)
        : [],
      assumptions: Array.isArray(item.assumptions) ? item.assumptions.map(String) : [],
      leadScore: normalizeLeadScore(item.leadScore),
      aiRecommendation: normalizeAiRecommendation(
        item.aiRecommendation,
        recommendedSolution
      ),
    };
  });

  return {
    researchedAt,
    sourceLinks,
    verifiedFacts: Array.isArray(parsed?.verifiedFacts)
      ? parsed.verifiedFacts.map(String)
      : [],
    assumptions: Array.isArray(parsed?.assumptions)
      ? parsed.assumptions.map(String)
      : [],
    candidates,
  };
}

export async function generateLeadRecommendation(lead: LeadRecord): Promise<{
  leadScore: LeadScoreBreakdown;
  aiRecommendation: LeadAiRecommendation;
}> {
  const ai = getGeminiClient();

  const promptText = `Evaluasi prospek aktual berikut di database Cuanza, hitung skor prospek 0-100 berdasarkan fakta yang tersedia, dan buat rekomendasi pendekatan CMO serta draf Email/WhatsApp untuk ditinjau CEO Ade.

DATA PROSPEK AKTUAL:
${JSON.stringify(
  {
    organization: lead.organization,
    contactName: lead.contactName,
    category: lead.category,
    stage: lead.stage,
    priority: lead.priority,
    estimatedValueIDR: lead.estimatedValue,
    website: lead.website,
    publicContact: lead.publicContact,
    industry: lead.industry,
    organizationType: lead.organizationType,
    location: lead.location,
    organizationSize: lead.organizationSize,
    potentialNeeds: lead.potentialNeeds,
    recommendedSolution: lead.recommendedSolution,
    notes: lead.notes,
    verifiedFacts: lead.verifiedFacts,
    assumptions: lead.assumptions,
  },
  null,
  2
)}

Aturan Ketat:
- Jangan mengarang kontak, email, telepon, atau fakta yang tidak ada dalam data di atas.
- Rubrik Skor: Relevansi (0-30), Bukti Potensi Kebutuhan (0-25), Potensi Komersial (0-20), Aksesibilitas Kanal Kontak Publik (0-15), Kesesuaian Strategis (0-10).
- Selalu jual solusi masalah finansial dan hasil nyata, bukan jam konsultasi.
- Draf pesan dalam Bahasa Indonesia profesional dan wajib menunggu persetujuan CEO Ade sebelum dikirim.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: promptText,
    config: {
      systemInstruction: CMO_SYSTEM_INSTRUCTION,
      thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          leadScore: {
            type: Type.OBJECT,
            properties: {
              relevance: {
                type: Type.OBJECT,
                properties: {
                  score: { type: Type.INTEGER },
                  explanation: { type: Type.STRING },
                  evidence: { type: Type.STRING },
                },
                required: ['score', 'explanation', 'evidence'],
              },
              evidenceOfNeed: {
                type: Type.OBJECT,
                properties: {
                  score: { type: Type.INTEGER },
                  explanation: { type: Type.STRING },
                  evidence: { type: Type.STRING },
                },
                required: ['score', 'explanation', 'evidence'],
              },
              commercialPotential: {
                type: Type.OBJECT,
                properties: {
                  score: { type: Type.INTEGER },
                  explanation: { type: Type.STRING },
                  evidence: { type: Type.STRING },
                },
                required: ['score', 'explanation', 'evidence'],
              },
              publicContactAccessibility: {
                type: Type.OBJECT,
                properties: {
                  score: { type: Type.INTEGER },
                  explanation: { type: Type.STRING },
                  evidence: { type: Type.STRING },
                },
                required: ['score', 'explanation', 'evidence'],
              },
              strategicFit: {
                type: Type.OBJECT,
                properties: {
                  score: { type: Type.INTEGER },
                  explanation: { type: Type.STRING },
                  evidence: { type: Type.STRING },
                },
                required: ['score', 'explanation', 'evidence'],
              },
            },
            required: [
              'relevance',
              'evidenceOfNeed',
              'commercialPotential',
              'publicContactAccessibility',
              'strategicFit',
            ],
          },
          aiRecommendation: {
            type: Type.OBJECT,
            properties: {
              relevanceSummary: { type: Type.STRING },
              potentialProblem: { type: Type.STRING },
              recommendedSolution: { type: Type.STRING },
              salesOrCollaborationModel: { type: Type.STRING },
              firstApproach: { type: Type.STRING },
              draftChannel: { type: Type.STRING },
              draftSubject: { type: Type.STRING },
              draftMessage: { type: Type.STRING },
            },
            required: [
              'relevanceSummary',
              'potentialProblem',
              'recommendedSolution',
              'salesOrCollaborationModel',
              'firstApproach',
              'draftChannel',
              'draftSubject',
              'draftMessage',
            ],
          },
        },
        required: ['leadScore', 'aiRecommendation'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    leadScore?: unknown;
    aiRecommendation?: unknown;
  };

  return {
    leadScore: normalizeLeadScore(parsed.leadScore),
    aiRecommendation: normalizeAiRecommendation(
      parsed.aiRecommendation,
      lead.recommendedSolution || 'Solusi Kesehatan Finansial Cuanza'
    ),
  };
}

export async function generateLeadSalesAssistant(
  lead: LeadRecord,
  relatedProposals: ProposalRecord[]
): Promise<LeadSalesAssistantAdvice> {
  const ai = getGeminiClient();
  const generatedAt = new Date().toISOString();

  const promptText = `Anda adalah Asisten Penjualan Strategis CMO Cuanza. Analisis data prospek aktual di CRM berikut untuk membantu CEO Ade menavigasi proses penjualan secara komersial dan berbasis solusi finansial (bukan menjual jam konsultasi).

DATA PROSPEK CRM AKTUAL:
${JSON.stringify(
  {
    organisasi: lead.organization,
    kategori: lead.category,
    tahapSaatIni: lead.stage,
    prioritas: lead.priority,
    kontakPIC: lead.contactName,
    sumberKontak: lead.contactVerificationSource,
    estimasiNilaiIDR: lead.estimatedValue,
    probabilitasClosingPersen: lead.closingProbability,
    targetTanggalClosing: lead.expectedClosingDate,
    jadwalTindakLanjut: lead.followUpDate,
    industri: lead.industry,
    lokasi: lead.location,
    kebutuhanPelanggan: lead.potentialNeeds,
    solusiCuanza: lead.recommendedSolution,
    catatanInternal: lead.notes,
    riwayatTindakLanjut: lead.followUpHistory.slice(-5),
    faktaTerverifikasi: lead.verifiedFacts,
    asumsiTercatat: lead.assumptions,
    proposalTerkait: relatedProposals.map((p) => ({
      judul: p.title,
      nilaiIDR: p.value,
      status: p.status,
      tanggalPengajuan: p.submissionDate,
    })),
  },
  null,
  2
)}

Instruksi Ketat:
- Dasarkan seluruh saran hanya pada catatan CRM di atas.
- Identifikasi secara eksplisit fakta CRM yang dipakai (verifiedFactsUsed) dan asumsi yang belum terkonfirmasi (assumptions).
- Jangan pernah menjanjikan pengiriman email/proposal otomatis — CEO Ade memegang persetujuan akhir.
- Seluruh output harus dalam Bahasa Indonesia.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: promptText,
    config: {
      systemInstruction: CMO_SYSTEM_INSTRUCTION,
      thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          nextAction: { type: Type.STRING },
          communicationApproach: { type: Type.STRING },
          potentialObjections: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                objection: { type: Type.STRING },
                response: { type: Type.STRING },
              },
              required: ['objection', 'response'],
            },
          },
          proposalStructure: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          closingStrategy: { type: Type.STRING },
          lossRisk: {
            type: Type.OBJECT,
            properties: {
              level: { type: Type.STRING },
              factors: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              mitigation: { type: Type.STRING },
            },
            required: ['level', 'factors', 'mitigation'],
          },
          verifiedFactsUsed: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          assumptions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: [
          'nextAction',
          'communicationApproach',
          'potentialObjections',
          'proposalStructure',
          'closingStrategy',
          'lossRisk',
          'verifiedFactsUsed',
          'assumptions',
        ],
      },
    },
  });

  const parsed = JSON.parse(
    (response.text ?? '{}').trim()
  ) as Partial<LeadSalesAssistantAdvice>;

  const riskLevel =
    parsed.lossRisk?.level === 'Tinggi'
      ? 'Tinggi'
      : parsed.lossRisk?.level === 'Rendah'
        ? 'Rendah'
        : 'Sedang';

  return {
    nextAction: String(
      parsed.nextAction ||
        'Konfirmasi kebutuhan spesifik organisasi dan ajukan sesi pemetaan solusi.'
    ),
    communicationApproach: String(
      parsed.communicationApproach ||
        'Komunikasi konsultatif berbasis hasil finansial yang terukur bagi organisasi.'
    ),
    potentialObjections: Array.isArray(parsed.potentialObjections)
      ? parsed.potentialObjections.map((o) => ({
          objection: String(o.objection || ''),
          response: String(o.response || ''),
        }))
      : [],
    proposalStructure: Array.isArray(parsed.proposalStructure)
      ? parsed.proposalStructure.map(String)
      : [],
    closingStrategy: String(
      parsed.closingStrategy ||
        'Tawarkan program percontohan (pilot) dengan indikator hasil yang disepakati bersama.'
    ),
    lossRisk: {
      level: riskLevel,
      factors: Array.isArray(parsed.lossRisk?.factors)
        ? parsed.lossRisk.factors.map(String)
        : [],
      mitigation: String(
        parsed.lossRisk?.mitigation ||
          'Jaga jadwal tindak lanjut konsisten dan validasi pengambil keputusan anggaran.'
      ),
    },
    verifiedFactsUsed: Array.isArray(parsed.verifiedFactsUsed)
      ? parsed.verifiedFactsUsed.map(String)
      : [],
    assumptions: Array.isArray(parsed.assumptions)
      ? parsed.assumptions.map(String)
      : [],
    generatedAt,
  };
}

export async function generateLostDealPeriodicAnalysis(
  lostLeads: LeadRecord[]
): Promise<Omit<LostDealAnalysisRecord, 'id'>> {
  const ai = getGeminiClient();
  const analyzedAt = new Date().toISOString();
  const totalLostDeals = lostLeads.length;
  const totalLostValue = lostLeads.reduce((s, l) => s + l.estimatedValue, 0);

  const reasonCounts: Record<string, { count: number; value: number }> = {};
  for (const l of lostLeads) {
    const key = l.lostReason || 'Lainnya';
    if (!reasonCounts[key]) reasonCounts[key] = { count: 0, value: 0 };
    reasonCounts[key].count += 1;
    reasonCounts[key].value += l.estimatedValue;
  }

  const promptText = `Lakukan Analisis Periodik Deal Gagal (Lost Deal Analysis) berdasarkan data AKTUAL peluang yang berstatus "Tidak Lanjut" di CRM Cuanza.

RINGKASAN DATA DEAL GAGAL AKTUAL:
- Total Deal Tidak Lanjut: ${totalLostDeals}
- Total Nilai Peluang Hilang (IDR): ${totalLostValue}
- Sebaran Alasan: ${JSON.stringify(reasonCounts, null, 2)}
- Daftar Kasus:
${JSON.stringify(
  lostLeads.map((l) => ({
    organisasi: l.organization,
    kategori: l.category,
    nilaiIDR: l.estimatedValue,
    alasanGagal: l.lostReason || 'Lainnya',
    catatanAlasan: l.lostReasonNotes || l.notes,
    solusiDitawarkan: l.recommendedSolution,
    tanggalGagal: l.lostAt || l.updatedAt,
  })),
  null,
  2
)}

Aturan Ketat:
- Jangan mengarang kasus tambahan atau metrik yang tidak ada di data di atas.
- Identifikasi pola utama, akar masalah komersial (harga, kualifikasi awal, waktu, produk, atau kompetitor), dan rekomendasi konkret untuk perbaikan pipeline ke depan.
- Pisahkan Fakta Terverifikasi dan Asumsi yang perlu diuji.
- Seluruh output dalam Bahasa Indonesia.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: promptText,
    config: {
      systemInstruction: CMO_SYSTEM_INSTRUCTION,
      thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          keyPatterns: { type: Type.ARRAY, items: { type: Type.STRING } },
          rootCauses: { type: Type.ARRAY, items: { type: Type.STRING } },
          recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
          verifiedFacts: { type: Type.ARRAY, items: { type: Type.STRING } },
          assumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          'summary',
          'keyPatterns',
          'rootCauses',
          'recommendations',
          'verifiedFacts',
          'assumptions',
        ],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<
    Omit<LostDealAnalysisRecord, 'id'>
  >;

  return {
    analyzedAt,
    totalLostDeals,
    totalLostValue,
    summary: String(parsed.summary || 'Analisis deal tidak lanjut telah disusun.'),
    keyPatterns: Array.isArray(parsed.keyPatterns)
      ? parsed.keyPatterns.map(String)
      : [],
    rootCauses: Array.isArray(parsed.rootCauses)
      ? parsed.rootCauses.map(String)
      : [],
    recommendations: Array.isArray(parsed.recommendations)
      ? parsed.recommendations.map(String)
      : [],
    verifiedFacts: Array.isArray(parsed.verifiedFacts)
      ? parsed.verifiedFacts.map(String)
      : [],
    assumptions: Array.isArray(parsed.assumptions)
      ? parsed.assumptions.map(String)
      : [],
  };
}

export async function answerBiExecutiveQuestion(params: {
  question: string;
  metrics: BiComputedMetrics;
}): Promise<Pick<
  BiInsightRecord,
  'verifiedData' | 'interpretation' | 'assumptions' | 'recommendations' | 'answeredAt'
>> {
  const ai = getGeminiClient();
  const answeredAt = new Date().toISOString();
  const { question, metrics } = params;

  const promptText = `Anda adalah Chief Marketing Officer & Analis Business Intelligence Cuanza.
Jawab pertanyaan CEO Ade berdasarkan HANYA data BI aktual yang tersedia pada periode pelaporan terpilih.

PERIODE PELAPORAN: ${metrics.periodLabel}
PEMBARUAN DATA TERAKHIR: ${metrics.lastUpdatedAt}
PERINGATAN KECUKUPAN DATA: ${JSON.stringify(metrics.dataSufficiencyWarnings)}

PERTANYAAN CEO ADE:
${question}

RINGKASAN DATA BI AKTUAL TERVERIFIKASI:
${JSON.stringify(
  {
    executiveKpis: metrics.executiveKpis,
    funnelBiggestDropOff: {
      label: metrics.funnel.biggestDropOffLabel,
      dropOffPercent: metrics.funnel.biggestDropOffPercent,
      steps: metrics.funnel.steps.map((s) => ({
        stage: s.stage,
        cumulativeReached: s.cumulativeReached,
        conversionFromPrevPercent: s.conversionFromPrevPercent,
        dropOffPercent: s.dropOffPercent,
      })),
    },
    revenueByProduct: metrics.revenue.byProduct,
    revenueBySegment: metrics.revenue.bySegment,
    channels: metrics.channels.filter((c) => c.leads > 0),
    campaigns: metrics.campaigns.map((c) => ({
      name: c.campaign.name,
      channel: c.campaign.channel,
      status: c.campaign.status,
      budget: c.campaign.budget,
      actualSpend: c.campaign.actualSpend,
      leads: c.leads,
      qualifiedLeads: c.qualifiedLeads,
      wonDeals: c.wonDeals,
      contractedRevenue: c.contractedRevenue,
      collectedRevenue: c.collectedRevenue,
      cpl: c.cpl,
      cpql: c.cpql,
      cac: c.cac,
      roiPercent: c.roiPercent,
      dataNote: c.dataNote,
    })),
    b2bVsB2c: metrics.b2bVsB2c,
    partnerships: metrics.partnerships,
  },
  null,
  2
)}

ATURAN ANTI-FABRIKASI MUTLAK:
1. DILARANG KERAS mengarang angka, metrik, biaya, atribusi, atau hasil konversi yang tidak ada di JSON di atas.
2. Jika data kosong (0) atau tidak mencukupi untuk menjawab pertanyaan dengan keyakinan tinggi, NYATAKAN SECARA EKSPLISIT bahwa data belum memadai.
3. Jangan pernah menghitung weighted pipeline atau proposal sebagai pendapatan tertagih/terkontrak.
4. Pisahkan secara tegas ke dalam 4 bidang:
   - verifiedData: Angka & fakta persis dari data di atas
   - interpretation: Makna bisnis yang objektif dari angka tersebut
   - assumptions: Keterbatasan data & asumsi yang perlu dikonfirmasi
   - recommendations: Langkah konkret bagi CEO Ade untuk periode berikutnya
5. Seluruh output dalam Bahasa Indonesia.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: promptText,
    config: {
      systemInstruction: CMO_SYSTEM_INSTRUCTION,
      thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          verifiedData: { type: Type.ARRAY, items: { type: Type.STRING } },
          interpretation: { type: Type.STRING },
          assumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
          recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['verifiedData', 'interpretation', 'assumptions', 'recommendations'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<BiInsightRecord>;
  return {
    verifiedData: Array.isArray(parsed.verifiedData)
      ? parsed.verifiedData.map(String)
      : [],
    interpretation: String(
      parsed.interpretation ||
        'Analisis disusun berdasarkan catatan aktual pada periode terpilih.'
    ),
    assumptions: Array.isArray(parsed.assumptions)
      ? parsed.assumptions.map(String)
      : [],
    recommendations: Array.isArray(parsed.recommendations)
      ? parsed.recommendations.map(String)
      : [],
    answeredAt,
  };
}

export async function generateManagementReportNarrative(params: {
  reportType: 'Bulanan' | 'Kuartalan';
  metrics: BiComputedMetrics;
}): Promise<
  Pick<
    ManagementReportRecord,
    | 'executiveSummary'
    | 'challenges'
    | 'recommendations'
    | 'nextPeriodActions'
    | 'verifiedFacts'
    | 'assumptions'
  >
> {
  const ai = getGeminiClient();
  const { reportType, metrics } = params;

  const promptText = `Susun narasi Laporan Manajemen ${reportType} Cuanza untuk CEO Ade berdasarkan HANYA data aktual terverifikasi berikut.

PERIODE: ${metrics.periodLabel}
PEMBARUAN DATA TERAKHIR: ${metrics.lastUpdatedAt}
PERINGATAN KECUKUPAN DATA: ${JSON.stringify(metrics.dataSufficiencyWarnings)}

METRIK AKTUAL TERVERIFIKASI:
${JSON.stringify(
  {
    executiveKpis: metrics.executiveKpis,
    funnel: {
      biggestDropOffLabel: metrics.funnel.biggestDropOffLabel,
      biggestDropOffPercent: metrics.funnel.biggestDropOffPercent,
      recommendations: metrics.funnel.recommendations,
    },
    revenueByProduct: metrics.revenue.byProduct,
    channelsActive: metrics.channels.filter((c) => c.leads > 0),
    campaigns: metrics.campaigns.map((c) => ({
      name: c.campaign.name,
      channel: c.campaign.channel,
      leads: c.leads,
      wonDeals: c.wonDeals,
      contractedRevenue: c.contractedRevenue,
      roiPercent: c.roiPercent,
      dataNote: c.dataNote,
    })),
    b2bVsB2c: metrics.b2bVsB2c,
    partnerships: metrics.partnerships,
  },
  null,
  2
)}

Instruksi Ketat:
- Nyatakan angka dengan akurat dan pisahkan pendapatan tertagih, terkontrak, proposal, dan weighted pipeline.
- Jika sampel data masih minim atau nol, jelaskan secara transparan pada bagian tantangan & asumsi tanpa mengarang pencapaian fiktif.
- Seluruh teks dalam Bahasa Indonesia eksekutif.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: promptText,
    config: {
      systemInstruction: CMO_SYSTEM_INSTRUCTION,
      thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          executiveSummary: { type: Type.STRING },
          challenges: { type: Type.ARRAY, items: { type: Type.STRING } },
          recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
          nextPeriodActions: { type: Type.ARRAY, items: { type: Type.STRING } },
          verifiedFacts: { type: Type.ARRAY, items: { type: Type.STRING } },
          assumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          'executiveSummary',
          'challenges',
          'recommendations',
          'nextPeriodActions',
          'verifiedFacts',
          'assumptions',
        ],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<ManagementReportRecord>;
  return {
    executiveSummary: String(
      parsed.executiveSummary ||
        `Ringkasan kinerja manajemen ${reportType.toLowerCase()} untuk periode ${metrics.periodLabel}.`
    ),
    challenges: Array.isArray(parsed.challenges) ? parsed.challenges.map(String) : [],
    recommendations: Array.isArray(parsed.recommendations)
      ? parsed.recommendations.map(String)
      : [],
    nextPeriodActions: Array.isArray(parsed.nextPeriodActions)
      ? parsed.nextPeriodActions.map(String)
      : [],
    verifiedFacts: Array.isArray(parsed.verifiedFacts)
      ? parsed.verifiedFacts.map(String)
      : [],
    assumptions: Array.isArray(parsed.assumptions)
      ? parsed.assumptions.map(String)
      : [],
  };
}

export async function generateMarketingBriefForClaude(params: {
  campaignId: string;
  campaignName: string;
  goalInput: string;
  targetSegment: CustomerSegment | 'Keduanya';
  productService: string;
  budgetHint: string;
  preferredPlatforms: SocialPlatform[];
  dashboardData: DashboardSummary;
}): Promise<
  Omit<
    MarketingBriefRecord,
    'id' | 'campaignId' | 'version' | 'createdBy' | 'createdAt' | 'updatedAt'
  >
> {
  const ai = getGeminiClient();
  const {
    campaignId,
    campaignName,
    goalInput,
    targetSegment,
    productService,
    budgetHint,
    preferredPlatforms,
    dashboardData,
  } = params;

  const businessSnapshot = buildBusinessSnapshot(dashboardData);
  const socialPerfCount = dashboardData.socialPerformance.length;
  const socialPerfSample = dashboardData.socialPerformance.slice(0, 12).map((m) => ({
    campaignId: m.campaignId,
    platform: m.platform,
    period: m.reportingPeriod,
    reach: m.reach,
    views: m.views,
    clicks: m.clicks,
    leads: m.leads,
    attributableRevenue: m.attributableRevenue,
  }));

  const promptText = `Susun Marketing Brief komersial yang lengkap dan terstruktur untuk digunakan oleh Claude (Social Media Manager Cuanza) dalam memproduksi konten media sosial.

PEMISAHAN PERAN MUTLAK:
- Gemini (Anda, CMO) menyusun strategi, tujuan bisnis & pemasaran, audiens, masalah pelanggan, hasil finansial yang diinginkan, proposisi nilai, positioning, pesan kunci, tema, platform/format prioritas, CTA, linimasa, metrik keberhasilan, dan rekomendasi anggaran.
- JANGAN menulis caption postingan, teks slide carousel, atau skrip video per item. Itu adalah tugas Claude.
- Ade adalah CEO yang memegang persetujuan akhir.

PARAMETER KAMPANYE DARI CEO ADE:
- Campaign ID: ${campaignId}
- Nama Kampanye: ${campaignName}
- Segmen Fokus: ${targetSegment}
- Layanan Cuanza Utama: ${productService}
- Arahan / Tujuan CEO: ${goalInput}
- Indikasi Anggaran: ${budgetHint || 'Belum ditetapkan — berikan rekomendasi proporsional'}
- Platform Prioritas: ${preferredPlatforms.join(', ') || 'Instagram, TikTok, LinkedIn'}

KONTEKS AKTUAL INTERNAL CUANZA:
${JSON.stringify(
  {
    kpis: businessSnapshot.kpis,
    jumlahDataPerformaSosial: socialPerfCount,
    sampelPerformaSosialAktual: socialPerfSample,
  },
  null,
  2
)}

Instruksi Ketat:
- Ingat prinsip inti Cuanza: jual solusi atas masalah keuangan nyata & hasil hidup finansial yang lebih baik, BUKAN sekadar menjual sesi konsultasi atau pelatihan.
- Jika data performa sosial masih kosong (0), nyatakan hal tersebut pada verifiedFacts dan berikan asumsi pengujian awal di assumptions.
- Seluruh output wajib dalam Bahasa Indonesia.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: promptText,
    config: {
      systemInstruction: CMO_SYSTEM_INSTRUCTION,
      thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          campaignName: { type: Type.STRING },
          businessObjective: { type: Type.STRING },
          marketingObjective: { type: Type.STRING },
          targetAudience: { type: Type.STRING },
          customerProblem: { type: Type.STRING },
          desiredOutcome: { type: Type.STRING },
          cuanzaService: { type: Type.STRING },
          valueProposition: { type: Type.STRING },
          positioning: { type: Type.STRING },
          keyMessage: { type: Type.STRING },
          theme: { type: Type.STRING },
          platforms: { type: Type.ARRAY, items: { type: Type.STRING } },
          formats: { type: Type.ARRAY, items: { type: Type.STRING } },
          cta: { type: Type.STRING },
          timeline: { type: Type.STRING },
          successMetrics: { type: Type.ARRAY, items: { type: Type.STRING } },
          budgetRecommendation: { type: Type.STRING },
          claudeInstructions: { type: Type.STRING },
          verifiedFacts: { type: Type.ARRAY, items: { type: Type.STRING } },
          assumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          'campaignName',
          'businessObjective',
          'marketingObjective',
          'targetAudience',
          'customerProblem',
          'desiredOutcome',
          'cuanzaService',
          'valueProposition',
          'positioning',
          'keyMessage',
          'theme',
          'platforms',
          'formats',
          'cta',
          'timeline',
          'successMetrics',
          'budgetRecommendation',
          'claudeInstructions',
          'verifiedFacts',
          'assumptions',
        ],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
  const rawPlatforms = Array.isArray(parsed.platforms)
    ? parsed.platforms.map((p) => normalizePlatform(p))
    : preferredPlatforms;
  const uniquePlatforms: SocialPlatform[] = Array.from(
    new Set(rawPlatforms.length > 0 ? rawPlatforms : (['Instagram', 'LinkedIn'] as SocialPlatform[]))
  );

  const rawFormats = Array.isArray(parsed.formats)
    ? parsed.formats.map((f) => normalizeFormat(f))
    : (['Carousel', 'Video Pendek / Reels'] as SocialContentFormat[]);
  const uniqueFormats: SocialContentFormat[] = Array.from(
    new Set(rawFormats.length > 0 ? rawFormats : (['Carousel', 'Video Pendek / Reels'] as SocialContentFormat[]))
  );

  return {
    campaignName: String(parsed.campaignName || campaignName).trim().slice(0, 160),
    businessObjective: String(parsed.businessObjective || '').trim(),
    marketingObjective: String(parsed.marketingObjective || '').trim(),
    segment: targetSegment,
    targetAudience: String(parsed.targetAudience || '').trim(),
    customerProblem: String(parsed.customerProblem || '').trim(),
    desiredOutcome: String(parsed.desiredOutcome || '').trim(),
    cuanzaService: String(parsed.cuanzaService || productService).trim(),
    valueProposition: String(parsed.valueProposition || '').trim(),
    positioning: String(parsed.positioning || '').trim(),
    keyMessage: String(parsed.keyMessage || '').trim(),
    theme: String(parsed.theme || '').trim(),
    platforms: uniquePlatforms,
    formats: uniqueFormats,
    cta: String(parsed.cta || '').trim(),
    timeline: String(parsed.timeline || '').trim(),
    successMetrics: Array.isArray(parsed.successMetrics)
      ? parsed.successMetrics.map(String)
      : [],
    budgetRecommendation: String(parsed.budgetRecommendation || budgetHint || 'Perlu penentuan CEO').trim(),
    claudeInstructions: String(parsed.claudeInstructions || '').trim(),
    verifiedFacts: Array.isArray(parsed.verifiedFacts)
      ? parsed.verifiedFacts.map(String)
      : [],
    assumptions: Array.isArray(parsed.assumptions)
      ? parsed.assumptions.map(String)
      : [],
  };
}

export async function analyzeSocialPerformanceFeedback(params: {
  campaignScope: string | 'ALL';
  briefs: MarketingBriefRecord[];
  drafts: SocialContentDraftRecord[];
  metrics: SocialPerformanceRecord[];
}): Promise<Omit<GeminiSocialFeedbackRecord, 'id' | 'campaignId' | 'analyzedAt'>> {
  const ai = getGeminiClient();
  const { campaignScope, briefs, drafts, metrics } = params;

  const totals = metrics.reduce(
    (acc, m) => ({
      reach: acc.reach + m.reach,
      impressions: acc.impressions + m.impressions,
      views: acc.views + m.views,
      likes: acc.likes + m.likes,
      comments: acc.comments + m.comments,
      shares: acc.shares + m.shares,
      saves: acc.saves + m.saves,
      clicks: acc.clicks + m.clicks,
      leads: acc.leads + m.leads,
      attributableRevenue: acc.attributableRevenue + m.attributableRevenue,
    }),
    {
      reach: 0,
      impressions: 0,
      views: 0,
      likes: 0,
      comments: 0,
      shares: 0,
      saves: 0,
      clicks: 0,
      leads: 0,
      attributableRevenue: 0,
    }
  );

  const promptText = `Anda adalah CMO Gemini Cuanza yang melakukan evaluasi umpan balik (Feedback Loop) terhadap hasil eksekusi media sosial yang dikerjakan Claude dan disetujui CEO Ade.

CAKUPAN ANALISIS: ${campaignScope === 'ALL' ? 'Seluruh Kampanye Aktif' : `Campaign ID: ${campaignScope}`}

AGREGAT DATA PERFORMA SOSIAL AKTUAL (${metrics.length} catatan diimpor):
${JSON.stringify(totals, null, 2)}

DETAIL METRIK PERFORMA YANG DIIMPOR:
${JSON.stringify(
  metrics.slice(0, 40).map((m) => ({
    campaignId: m.campaignId,
    contentDraftId: m.contentDraftId || null,
    platform: m.platform,
    reportingPeriod: m.reportingPeriod,
    reach: m.reach,
    impressions: m.impressions,
    views: m.views,
    likes: m.likes,
    comments: m.comments,
    shares: m.shares,
    saves: m.saves,
    clicks: m.clicks,
    leads: m.leads,
    attributableRevenueIDR: m.attributableRevenue,
    notes: m.notes,
  })),
  null,
  2
)}

DRAF KONTEN TERKAIT (${drafts.length} item):
${JSON.stringify(
  drafts.slice(0, 35).map((d) => ({
    id: d.id,
    campaignId: d.campaignId,
    title: d.title,
    platform: d.platform,
    format: d.format,
    status: d.status,
    cta: d.cta,
    proposedPublishDate: d.proposedPublishDate,
  })),
  null,
  2
)}

BRIEF PEMASARAN TERKAIT (${briefs.length} brief):
${JSON.stringify(
  briefs.slice(0, 15).map((b) => ({
    campaignId: b.campaignId,
    version: b.version,
    campaignName: b.campaignName,
    segment: b.segment,
    cuanzaService: b.cuanzaService,
    keyMessage: b.keyMessage,
    theme: b.theme,
  })),
  null,
  2
)}

ATURAN ANTI-FABRIKASI MUTLAK:
1. Pisahkan secara tegas:
   - actualDataSummary: Angka dan fakta persis dari metrik di atas (JANGAN mengarang angka yang tidak ada).
   - aiInterpretation: Interpretasi strategis CMO atas pola data tersebut.
   - assumptions: Batasan sampel data atau hipotesis yang perlu diuji lebih lanjut.
2. Identifikasi dengan jujur (atau nyatakan jika data belum mencukupi):
   - bestPerformingContent: Konten/format dengan performa terbaik
   - responsiveSegments: Segmen audiens yang paling responsif
   - effectiveMessages: Pesan/tema yang paling efektif
   - leadGeneratingCampaigns: Kampanye yang benar-benar menghasilkan prospek (leads > 0) dan pendapatan terhubung
   - recommendedImprovements: Perbaikan konkret untuk brief berikutnya dan eksekusi Claude
   - nextCampaignProposal: Usulan arahan kampanye berikutnya untuk disetujui CEO Ade.
3. Seluruh teks wajib dalam Bahasa Indonesia eksekutif.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: promptText,
    config: {
      systemInstruction: CMO_SYSTEM_INSTRUCTION,
      thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          actualDataSummary: { type: Type.ARRAY, items: { type: Type.STRING } },
          aiInterpretation: { type: Type.STRING },
          bestPerformingContent: { type: Type.ARRAY, items: { type: Type.STRING } },
          responsiveSegments: { type: Type.ARRAY, items: { type: Type.STRING } },
          effectiveMessages: { type: Type.ARRAY, items: { type: Type.STRING } },
          leadGeneratingCampaigns: { type: Type.ARRAY, items: { type: Type.STRING } },
          recommendedImprovements: { type: Type.ARRAY, items: { type: Type.STRING } },
          nextCampaignProposal: { type: Type.STRING },
          assumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          'actualDataSummary',
          'aiInterpretation',
          'bestPerformingContent',
          'responsiveSegments',
          'effectiveMessages',
          'leadGeneratingCampaigns',
          'recommendedImprovements',
          'nextCampaignProposal',
          'assumptions',
        ],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
  const toList = (val: unknown) => (Array.isArray(val) ? val.map(String) : []);

  return {
    actualDataSummary: toList(parsed.actualDataSummary),
    aiInterpretation: String(
      parsed.aiInterpretation ||
        'Evaluasi disusun berdasarkan metrik performa sosial aktual yang diimpor.'
    ).trim(),
    bestPerformingContent: toList(parsed.bestPerformingContent),
    responsiveSegments: toList(parsed.responsiveSegments),
    effectiveMessages: toList(parsed.effectiveMessages),
    leadGeneratingCampaigns: toList(parsed.leadGeneratingCampaigns),
    recommendedImprovements: toList(parsed.recommendedImprovements),
    nextCampaignProposal: String(
      parsed.nextCampaignProposal ||
        'Lanjutkan pengujian terukur berbasis masalah finansial spesifik dan CTA ke Financial Checkup.'
    ).trim(),
    assumptions: toList(parsed.assumptions),
  };
}

export async function generateExecutiveCmoReview(params: {
  cadence: ExecutiveReportCadence;
  periodLabel: string;
  periodStart: string;
  periodEnd: string;
  snapshot: ExecutiveReviewSnapshotSummary;
  healthIndicators: BusinessHealthIndicator[];
  productLines: ProductLinePerformanceMetric[];
  monthlyComparison: PeriodComparisonRow[];
  quarterlyComparison: PeriodComparisonRow[];
  dashboardData: DashboardSummary;
}): Promise<
  Pick<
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
  >
> {
  const ai = getGeminiClient();
  const {
    cadence,
    periodLabel,
    periodStart,
    periodEnd,
    snapshot,
    healthIndicators,
    productLines,
    monthlyComparison,
    quarterlyComparison,
    dashboardData,
  } = params;

  const actualRecordDetails = {
    periodLabel,
    periodStart,
    periodEnd,
    snapshot,
    healthIndicators,
    productLines,
    monthlyComparison,
    quarterlyComparison,
    topActiveLeads: dashboardData.leads
      .filter((l) => l.stage !== 'Berhasil' && l.stage !== 'Tidak Lanjut')
      .sort((a, b) => b.estimatedValue - a.estimatedValue)
      .slice(0, 12)
      .map((l) => ({
        organization: l.organization,
        category: l.category,
        segment: l.segment,
        stage: l.stage,
        priority: l.priority,
        estimatedValueIDR: l.estimatedValue,
        closingProbability: l.closingProbability,
        followUpDate: l.followUpDate,
        recommendedSolution: l.recommendedSolution,
      })),
    overdueFollowUpOrgs: dashboardData.followUpQueues.overdue.map((l) => ({
      organization: l.organization,
      stage: l.stage,
      followUpDate: l.followUpDate,
    })),
    campaigns: dashboardData.campaigns.slice(0, 15).map((c) => ({
      id: c.id,
      name: c.name,
      status: c.status,
      channel: c.channel,
      product: c.product,
      budgetIDR: c.budget,
      actualSpendIDR: c.actualSpend,
    })),
    importedSocialSummary: dashboardData.socialPerformance.slice(0, 20).map((s) => ({
      campaignId: s.campaignId,
      platform: s.platform,
      reportingPeriod: s.reportingPeriod,
      reach: s.reach,
      clicks: s.clicks,
      leads: s.leads,
      attributableRevenueIDR: s.attributableRevenue,
    })),
    leadSearchesCount: dashboardData.leadSearches.length,
    recentMarketOpportunities: dashboardData.leadSearches
      .slice(-3)
      .flatMap((s) => s.candidates.slice(0, 3))
      .map((c) => ({
        organizationName: c.organizationName,
        industry: c.industry,
        recommendedCuanzaSolution: c.recommendedCuanzaSolution,
        score: c.leadScore.totalScore,
      })),
  };

  const promptText = `Susun Laporan Tinjauan Eksekutif CMO (${cadence}) untuk CEO Ade atas bisnis Cuanza.
Periode Evaluasi: ${periodLabel} (${periodStart} s/d ${periodEnd}).

DATA AKTUAL TERVERIFIKASI CUANZA (DILARANG KERAS MENGARANG ANGKA DI LUAR DATA INI):
${JSON.stringify(actualRecordDetails, null, 2)}

KEWAJIBAN MUTLAK:
1. Pisahkan secara tegas antara Pendapatan Aktual / Terkontrak / Tertagih dengan Weighted Pipeline (JANGAN PERNAH menggabungkan pipeline menjadi pendapatan aktual).
2. Jika suatu metrik bernilai 0 atau indikator berstatus "Data Belum Memadai", katakan apa adanya secara jujur.
3. Cakup seluruh 5 bagian kinerja:
   - executiveSummary: businessCondition, achievements, challenges, revenueProgress
   - marketingPerformanceSummary: prospek, kualifikasi, konversi, kanal, kampanye, dan metrik sosial Claude yang diimpor
   - salesPerformanceSummary: peluang aktif, pertemuan, proposal, deal berhasil/gagal, dan tindak lanjut terlambat
   - partnershipPerformanceSummary: peluang kemitraan baru, negosiasi, kemitraan ditandatangani, dan prospek dari mitra
   - businessOpportunities: peluang berpotensi tinggi dari prospek CRM maupun riset pasar aktual yang tersimpan
4. strategicRecommendations: WAJIB berisi TEPAT 3 rekomendasi prioritas tindakan untuk minggu/periode berikutnya, masing-masing memiliki:
   - priority (Prioritas 1 / Prioritas 2 / Prioritas 3 + judul singkat)
   - rationale (alasan berbasis data aktual)
   - expectedOutcome (hasil bisnis/finansial yang dituju)
   - action (tindakan konkret)
   - responsiblePerson (penanggung jawab realistis: CEO Ade / Tim Penjualan / Tim Kemitraan / Claude Social Media Manager)
   - deadline (tenggat realistis dalam format YYYY-MM-DD atau rentang hari)
5. Pisahkan secara eksplisit: verifiedData (fakta angka persis), interpretation (analisis CMO), dan assumptions (asumsi/keterbatasan data).
6. Gunakan Bahasa Indonesia eksekutif yang tajam, jujur, dan berorientasi hasil bisnis.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: promptText,
    config: {
      systemInstruction: CMO_SYSTEM_INSTRUCTION,
      thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          executiveSummary: {
            type: Type.OBJECT,
            properties: {
              businessCondition: { type: Type.STRING },
              achievements: { type: Type.ARRAY, items: { type: Type.STRING } },
              challenges: { type: Type.ARRAY, items: { type: Type.STRING } },
              revenueProgress: { type: Type.STRING },
            },
            required: ['businessCondition', 'achievements', 'challenges', 'revenueProgress'],
          },
          marketingPerformanceSummary: { type: Type.STRING },
          salesPerformanceSummary: { type: Type.STRING },
          partnershipPerformanceSummary: { type: Type.STRING },
          businessOpportunities: { type: Type.ARRAY, items: { type: Type.STRING } },
          strategicRecommendations: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                priority: { type: Type.STRING },
                rationale: { type: Type.STRING },
                expectedOutcome: { type: Type.STRING },
                action: { type: Type.STRING },
                responsiblePerson: { type: Type.STRING },
                deadline: { type: Type.STRING },
              },
              required: [
                'priority',
                'rationale',
                'expectedOutcome',
                'action',
                'responsiblePerson',
                'deadline',
              ],
            },
          },
          verifiedData: { type: Type.ARRAY, items: { type: Type.STRING } },
          interpretation: { type: Type.STRING },
          assumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          'title',
          'executiveSummary',
          'marketingPerformanceSummary',
          'salesPerformanceSummary',
          'partnershipPerformanceSummary',
          'businessOpportunities',
          'strategicRecommendations',
          'verifiedData',
          'interpretation',
          'assumptions',
        ],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
  const rawSummary = (parsed.executiveSummary && typeof parsed.executiveSummary === 'object'
    ? parsed.executiveSummary
    : {}) as Record<string, unknown>;
  const rawRecs = Array.isArray(parsed.strategicRecommendations)
    ? parsed.strategicRecommendations
    : [];

  const recommendations = rawRecs.slice(0, 3).map((rec, idx) => {
    const r = (rec && typeof rec === 'object' ? rec : {}) as Record<string, unknown>;
    return {
      priority: String(r.priority || `Prioritas ${idx + 1}`).trim(),
      rationale: String(r.rationale || '').trim(),
      expectedOutcome: String(r.expectedOutcome || '').trim(),
      action: String(r.action || '').trim(),
      responsiblePerson: String(r.responsiblePerson || 'CEO Ade').trim(),
      deadline: String(r.deadline || 'Minggu depan').trim(),
    };
  });

  while (recommendations.length < 3) {
    const idx = recommendations.length + 1;
    recommendations.push({
      priority: `Prioritas ${idx}: Konsolidasi Pipeline & Tindak Lanjut`,
      rationale: 'Menjaga konsistensi akuisisi dan tindak lanjut prospek dari data aktual.',
      expectedOutcome: 'Peningkatan kelengkapan data pipeline dan percepatan tahap proposal.',
      action: 'Tinjau seluruh prospek aktif di CRM dan jadwalkan tindak lanjut berikutnya.',
      responsiblePerson: 'CEO Ade',
      deadline: periodEnd,
    });
  }

  return {
    title: String(parsed.title || `Tinjauan ${cadence} CMO Cuanza (${periodLabel})`).trim(),
    executiveSummary: {
      businessCondition: String(rawSummary.businessCondition || '').trim(),
      achievements: Array.isArray(rawSummary.achievements)
        ? rawSummary.achievements.map(String)
        : [],
      challenges: Array.isArray(rawSummary.challenges)
        ? rawSummary.challenges.map(String)
        : [],
      revenueProgress: String(rawSummary.revenueProgress || '').trim(),
    },
    marketingPerformanceSummary: String(parsed.marketingPerformanceSummary || '').trim(),
    salesPerformanceSummary: String(parsed.salesPerformanceSummary || '').trim(),
    partnershipPerformanceSummary: String(parsed.partnershipPerformanceSummary || '').trim(),
    businessOpportunities: Array.isArray(parsed.businessOpportunities)
      ? parsed.businessOpportunities.map(String)
      : [],
    strategicRecommendations: recommendations,
    verifiedData: Array.isArray(parsed.verifiedData)
      ? parsed.verifiedData.map(String)
      : [],
    interpretation: String(parsed.interpretation || '').trim(),
    assumptions: Array.isArray(parsed.assumptions) ? parsed.assumptions.map(String) : [],
  };
}

export async function answerCeoAssistantQuestion(params: {
  question: string;
  periodLabel: string;
  snapshot: ExecutiveReviewSnapshotSummary;
  healthIndicators: BusinessHealthIndicator[];
  productLines: ProductLinePerformanceMetric[];
  dashboardData: DashboardSummary;
}): Promise<Pick<CeoAssistantRecord, 'verifiedData' | 'interpretation' | 'assumptions' | 'recommendations'>> {
  const ai = getGeminiClient();
  const { question, periodLabel, snapshot, healthIndicators, productLines, dashboardData } =
    params;

  const contextPayload = {
    periodLabel,
    snapshot,
    healthIndicators,
    productLines,
    leads: dashboardData.leads.slice(0, 30).map((l) => ({
      organization: l.organization,
      category: l.category,
      segment: l.segment,
      leadSource: l.leadSource,
      stage: l.stage,
      priority: l.priority,
      estimatedValueIDR: l.estimatedValue,
      closingProbability: l.closingProbability,
      actualRevenueIDR: l.actualRevenue,
      collectedRevenueIDR: l.collectedRevenue,
      followUpDate: l.followUpDate,
      expectedClosingDate: l.expectedClosingDate,
      lostReason: l.lostReason,
      recommendedSolution: l.recommendedSolution,
    })),
    proposals: dashboardData.proposals.slice(0, 15).map((p) => ({
      title: p.title,
      customerName: p.customerName,
      status: p.status,
      valueIDR: p.value,
      validUntil: p.validUntil,
    })),
    campaigns: dashboardData.campaigns.slice(0, 15).map((c) => ({
      name: c.name,
      status: c.status,
      channel: c.channel,
      budgetIDR: c.budget,
      actualSpendIDR: c.actualSpend,
    })),
    socialPerformanceSummary: dashboardData.socialPerformance.slice(0, 15),
    overdueFollowUps: dashboardData.followUpQueues.overdue.map((l) => ({
      organization: l.organization,
      stage: l.stage,
      followUpDate: l.followUpDate,
    })),
  };

  const promptText = `Anda adalah Asisten Eksekutif CEO & CMO Cuanza yang menjawab pertanyaan CEO Ade secara langsung, tajam, dan jujur berdasarkan data bisnis aktual.

PERTANYAAN CEO ADE:
${question}

DATA AKTUAL BISNIS CUANZA (${periodLabel}):
${JSON.stringify(contextPayload, null, 2)}

ATURAN MUTLAK:
1. Jangan pernah mengarang angka, nama klien, atau pendapatan yang tidak ada pada DATA AKTUAL di atas.
2. Pisahkan secara tegas:
   - verifiedData: daftar fakta dan angka persis yang diambil dari data aktual Cuanza
   - interpretation: jawaban analitis langsung atas pertanyaan CEO Ade
   - assumptions: keterbatasan data atau asumsi yang belum terverifikasi
   - recommendations: langkah taktis/strategis konkret yang dapat langsung diputuskan CEO Ade.
3. Jangan menyamakan weighted pipeline dengan pendapatan aktual/terkontrak.
4. Seluruh teks dalam Bahasa Indonesia.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: promptText,
    config: {
      systemInstruction: CMO_SYSTEM_INSTRUCTION,
      thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          verifiedData: { type: Type.ARRAY, items: { type: Type.STRING } },
          interpretation: { type: Type.STRING },
          assumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
          recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['verifiedData', 'interpretation', 'assumptions', 'recommendations'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
  return {
    verifiedData: Array.isArray(parsed.verifiedData) ? parsed.verifiedData.map(String) : [],
    interpretation: String(
      parsed.interpretation || 'Analisis disusun berdasarkan catatan bisnis Cuanza saat ini.'
    ).trim(),
    assumptions: Array.isArray(parsed.assumptions) ? parsed.assumptions.map(String) : [],
    recommendations: Array.isArray(parsed.recommendations)
      ? parsed.recommendations.map(String)
      : [],
  };
}




