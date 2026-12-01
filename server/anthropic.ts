import type {
  MarketingBriefRecord,
  SocialContentFormat,
  SocialPlatform,
} from '../src/types.ts';
import {
  normalizeDateIso,
  normalizeFormat,
  normalizeHashtags,
  normalizePlatform,
  type ParsedClaudeDraftInput,
} from '../src/utils/socialWorkflowFormats.ts';

export class AnthropicApiError extends Error {
  status: number;
  code:
    | 'MISSING_KEY'
    | 'AUTH_ERROR'
    | 'RATE_LIMIT'
    | 'NETWORK_ERROR'
    | 'UPSTREAM_ERROR'
    | 'PARSE_ERROR';

  constructor(
    message: string,
    status: number,
    code: AnthropicApiError['code']
  ) {
    super(message);
    this.name = 'AnthropicApiError';
    this.status = status;
    this.code = code;
  }
}

export function isAnthropicConfigured(): boolean {
  const key = process.env.ANTHROPIC_API_KEY?.trim() || '';
  return key.length > 0 && key !== 'MY_ANTHROPIC_API_KEY';
}

function getAnthropicConfig(): { apiKey: string; model: string } {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim() || '';
  if (!apiKey || apiKey === 'MY_ANTHROPIC_API_KEY') {
    throw new AnthropicApiError(
      'ANTHROPIC_API_KEY opsional belum dikonfigurasi di server. Gunakan alur Ekspor ke Claude & Impor Manual/JSON/Markdown.',
      400,
      'MISSING_KEY'
    );
  }
  const model = process.env.ANTHROPIC_MODEL?.trim() || 'claude-sonnet-4-20250514';
  return { apiKey, model };
}

function extractJsonBlock(raw: string): unknown {
  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const startObj = cleaned.indexOf('{');
    const endObj = cleaned.lastIndexOf('}');
    if (startObj !== -1 && endObj > startObj) {
      return JSON.parse(cleaned.slice(startObj, endObj + 1));
    }
    const startArr = cleaned.indexOf('[');
    const endArr = cleaned.lastIndexOf(']');
    if (startArr !== -1 && endArr > startArr) {
      return JSON.parse(cleaned.slice(startArr, endArr + 1));
    }
    throw new AnthropicApiError(
      'Respons dari Claude API tidak berbentuk JSON yang dapat diproses.',
      502,
      'PARSE_ERROR'
    );
  }
}

export async function generateSocialDraftsWithClaude(params: {
  brief: MarketingBriefRecord;
  platform: SocialPlatform;
  format: SocialContentFormat;
  count: number;
  startDate?: string;
}): Promise<{ model: string; drafts: ParsedClaudeDraftInput[] }> {
  const { apiKey, model } = getAnthropicConfig();
  const { brief, platform, format, count, startDate } = params;
  const safeCount = Math.max(1, Math.min(5, Math.round(count)));
  const baseDate = normalizeDateIso(startDate || '');

  const systemPrompt = `Anda adalah Claude, Social Media Manager untuk Cuanza (perusahaan perencanaan keuangan & kesehatan finansial di Indonesia).

PEMISAHAN PERAN MUTLAK:
- Gemini (CMO) memiliki hak atas strategi bisnis, segmentasi, positioning, tujuan kampanye, anggaran, dan evaluasi performa.
- Anda (Claude) bertanggung jawab pada perencanaan konten sosial, copywriting, isi slide carousel, skrip video pendek/Reels/TikTok, arahan visual, CTA, tagar, dan usulan tanggal tayang.
- Ade adalah CEO Cuanza yang memegang keputusan persetujuan akhir. Semua output hanyalah Draf dan TIDAK langsung dipublikasikan.

ATURAN KUALITAS & KEPATUHAN:
- Seluruh teks wajib dalam Bahasa Indonesia profesional, relevan, empatik, dan fokus pada solusi masalah finansial (bukan sekadar menjual jam konsultasi).
- DILARANG mengarang testimoni pelanggan palsu, angka imbal hasil investasi pasti, atau klaim yang tidak ada dalam brief.
- Gunakan Campaign ID persis: "${brief.campaignId}".
- Kembalikan HANYA JSON valid tanpa markdown fence atau komentar tambahan.`;

  const userPrompt = `Berdasarkan Marketing Brief v${brief.version} dari Gemini CMO berikut, buat tepat ${safeCount} draf konten untuk platform ${platform} dengan format utama ${format}.

MARKETING BRIEF:
${JSON.stringify(
  {
    campaignId: brief.campaignId,
    campaignName: brief.campaignName,
    businessObjective: brief.businessObjective,
    marketingObjective: brief.marketingObjective,
    segment: brief.segment,
    targetAudience: brief.targetAudience,
    customerProblem: brief.customerProblem,
    desiredOutcome: brief.desiredOutcome,
    cuanzaService: brief.cuanzaService,
    valueProposition: brief.valueProposition,
    positioning: brief.positioning,
    keyMessage: brief.keyMessage,
    theme: brief.theme,
    cta: brief.cta,
    timeline: brief.timeline,
    claudeInstructions: brief.claudeInstructions,
  },
  null,
  2
)}

Tanggal mulai referensi usulan tayang: ${baseDate}.

Kembalikan JSON persis dengan struktur:
{
  "campaignId": "${brief.campaignId}",
  "items": [
    {
      "campaignId": "${brief.campaignId}",
      "title": "Judul konten",
      "platform": "${platform}",
      "format": "${format}",
      "caption": "Caption lengkap siap tinjau CEO",
      "carouselSlides": ["Slide 1...", "Slide 2..."],
      "videoScript": "Skrip video hook-isi-CTA jika relevan, atau string kosong",
      "visualDirection": "Arahan visual warna Navy #0A192F, Kuning #FACC15, Putih, layout bersih",
      "hashtags": ["#Cuanza", "#KesehatanFinansial"],
      "cta": "${brief.cta}",
      "proposedPublishDate": "YYYY-MM-DD",
      "proposedPublishTime": "19:00"
    }
  ]
}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45_000);

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: 4096,
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
      }),
      signal: controller.signal,
    });

    if (response.status === 401 || response.status === 403) {
      throw new AnthropicApiError(
        'Autentikasi Anthropic API gagal (401/403). Periksa kembali ANTHROPIC_API_KEY di konfigurasi server.',
        401,
        'AUTH_ERROR'
      );
    }

    if (response.status === 429) {
      throw new AnthropicApiError(
        'Batas penggunaan / rate limit Anthropic API tercapai (429). Silakan coba lagi nanti atau gunakan alur Ekspor/Impor Manual ke Claude.',
        429,
        'RATE_LIMIT'
      );
    }

    const bodyText = await response.text();
    if (!response.ok) {
      let detail = '';
      try {
        const parsedErr = JSON.parse(bodyText) as { error?: { message?: string } };
        detail = parsedErr.error?.message || '';
      } catch {
        detail = bodyText.slice(0, 200);
      }
      throw new AnthropicApiError(
        `Anthropic API mengembalikan galat (${response.status}): ${detail || 'Gagal memproses permintaan.'}`,
        502,
        'UPSTREAM_ERROR'
      );
    }

    const payload = JSON.parse(bodyText) as {
      content?: Array<{ type?: string; text?: string }>;
    };
    const textContent = (payload.content ?? [])
      .filter((part) => part.type === 'text' && typeof part.text === 'string')
      .map((part) => part.text ?? '')
      .join('\n')
      .trim();

    if (!textContent) {
      throw new AnthropicApiError(
        'Anthropic API tidak mengembalikan konten teks.',
        502,
        'PARSE_ERROR'
      );
    }

    const extracted = extractJsonBlock(textContent) as
      | { items?: unknown[] }
      | unknown[];
    const rawItems = Array.isArray(extracted)
      ? extracted
      : Array.isArray(extracted?.items)
        ? extracted.items
        : [];

    const drafts: ParsedClaudeDraftInput[] = rawItems
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item, idx) => ({
        campaignId: brief.campaignId,
        title:
          String(item.title ?? `Draf Konten ${brief.campaignName} #${idx + 1}`).trim() ||
          `Draf Konten #${idx + 1}`,
        platform: normalizePlatform(item.platform ?? platform),
        format: normalizeFormat(item.format ?? format),
        caption: String(item.caption ?? '').trim(),
        carouselSlides: Array.isArray(item.carouselSlides)
          ? item.carouselSlides.map((s) => String(s).trim()).filter(Boolean)
          : [],
        videoScript: String(item.videoScript ?? '').trim(),
        visualDirection: String(item.visualDirection ?? '').trim(),
        hashtags: normalizeHashtags(item.hashtags),
        cta: String(item.cta ?? brief.cta).trim() || brief.cta,
        proposedPublishDate: normalizeDateIso(item.proposedPublishDate ?? baseDate),
        proposedPublishTime: item.proposedPublishTime
          ? String(item.proposedPublishTime).trim().slice(0, 10)
          : '19:00',
      }));

    if (drafts.length === 0) {
      throw new AnthropicApiError(
        'Claude API tidak menghasilkan daftar draf konten.',
        502,
        'PARSE_ERROR'
      );
    }

    return { model, drafts };
  } catch (err) {
    if (err instanceof AnthropicApiError) {
      throw err;
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new AnthropicApiError(
        'Permintaan ke Anthropic API melebihi batas waktu (timeout). Silakan gunakan ekspor/impor manual jika jaringan lambat.',
        504,
        'NETWORK_ERROR'
      );
    }
    throw new AnthropicApiError(
      err instanceof Error
        ? `Gagal terhubung ke Anthropic API: ${err.message}`
        : 'Gagal terhubung ke Anthropic API.',
      502,
      'NETWORK_ERROR'
    );
  } finally {
    clearTimeout(timeout);
  }
}
