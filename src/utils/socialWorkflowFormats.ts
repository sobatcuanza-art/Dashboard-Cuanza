import type {
  MarketingBriefRecord,
  SocialContentFormat,
  SocialPlatform,
} from '../types.ts';

export const CUANZA_BRIEF_SCHEMA_VERSION = 'cuanza-brief-v1';

export const ALL_SOCIAL_PLATFORMS: SocialPlatform[] = [
  'Instagram',
  'TikTok',
  'Facebook',
  'LinkedIn',
  'Lainnya',
];

export const ALL_SOCIAL_FORMATS: SocialContentFormat[] = [
  'Carousel',
  'Video Pendek / Reels',
  'TikTok Video',
  'Single Post / Grafik',
  'Artikel / Thread',
  'Story',
];

export interface ParsedClaudeDraftInput {
  campaignId: string;
  title: string;
  platform: SocialPlatform;
  format: SocialContentFormat;
  caption: string;
  carouselSlides: string[];
  videoScript: string;
  visualDirection: string;
  hashtags: string[];
  cta: string;
  proposedPublishDate: string;
  proposedPublishTime?: string;
}

export interface ParsedSocialPerformanceInput {
  campaignId: string;
  contentDraftId?: string;
  platform: SocialPlatform;
  reportingPeriod: string;
  reach: number;
  impressions: number;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  clicks: number;
  leads: number;
  attributableRevenue: number;
  notes: string;
}

export function normalizePlatform(raw: unknown): SocialPlatform {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s.includes('instagram') || s === 'ig') return 'Instagram';
  if (s.includes('tiktok') || s === 'tt') return 'TikTok';
  if (s.includes('facebook') || s === 'fb') return 'Facebook';
  if (s.includes('linkedin') || s === 'li') return 'LinkedIn';
  return 'Lainnya';
}

export function normalizeFormat(raw: unknown): SocialContentFormat {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s.includes('carousel')) return 'Carousel';
  if (s.includes('reels') || s.includes('video pendek') || s.includes('short')) {
    return 'Video Pendek / Reels';
  }
  if (s.includes('tiktok')) return 'TikTok Video';
  if (s.includes('story') || s.includes('stories')) return 'Story';
  if (s.includes('artikel') || s.includes('article') || s.includes('thread')) {
    return 'Artikel / Thread';
  }
  return 'Single Post / Grafik';
}

export function normalizeDateIso(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const slashMatch = s.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
  if (slashMatch) {
    return `${slashMatch[3]}-${slashMatch[2]}-${slashMatch[1]}`;
  }
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function normalizeHashtags(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw
      .map((item) => String(item).trim())
      .filter(Boolean)
      .map((tag) => (tag.startsWith('#') ? tag : `#${tag.replace(/\s+/g, '')}`));
  }
  if (typeof raw === 'string') {
    return raw
      .split(/[\s,]+/)
      .map((item) => item.trim())
      .filter(Boolean)
      .map((tag) => (tag.startsWith('#') ? tag : `#${tag.replace(/^#+/, '')}`));
  }
  return [];
}

export function buildClaudeBriefJson(brief: MarketingBriefRecord): string {
  const payload = {
    schemaVersion: CUANZA_BRIEF_SCHEMA_VERSION,
    campaignId: brief.campaignId,
    briefId: brief.id,
    briefVersion: brief.version,
    generatedAt: brief.updatedAt,
    roleSeparation: {
      strategyOwner: 'Gemini (CMO Cuanza)',
      socialExecutionOwner: 'Claude (Social Media Manager Cuanza)',
      finalApprover: 'Ade (CEO Cuanza)',
      publishingRule:
        'Semua draf konten berstatus Draf dan WAJIB disetujui CEO Ade sebelum dipublikasikan secara manual.',
    },
    brief: {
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
      platforms: brief.platforms,
      formats: brief.formats,
      cta: brief.cta,
      timeline: brief.timeline,
      successMetrics: brief.successMetrics,
      budgetRecommendation: brief.budgetRecommendation,
      claudeInstructions: brief.claudeInstructions,
    },
    expectedClaudeOutputSchema: {
      campaignId: brief.campaignId,
      items: [
        {
          campaignId: brief.campaignId,
          title: 'Judul konten singkat dalam Bahasa Indonesia',
          platform: 'Instagram | TikTok | Facebook | LinkedIn | Lainnya',
          format:
            'Carousel | Video Pendek / Reels | TikTok Video | Single Post / Grafik | Artikel / Thread | Story',
          caption: 'Teks caption lengkap siap tinjau CEO',
          carouselSlides: ['Slide 1: Hook', 'Slide 2: Masalah', 'Slide 3: Solusi Cuanza'],
          videoScript: 'Hook (0-3 dtk), Isi, dan CTA jika format video',
          visualDirection: 'Arahan visual, warna Navy/Yellow Cuanza, tipografi, gaya',
          hashtags: ['#Cuanza', '#KesehatanFinansial'],
          cta: brief.cta,
          proposedPublishDate: 'YYYY-MM-DD',
          proposedPublishTime: 'HH:MM',
        },
      ],
    },
  };
  return JSON.stringify(payload, null, 2);
}

export function buildClaudeBriefMarkdown(brief: MarketingBriefRecord): string {
  return [
    `# MARKETING BRIEF CUANZA — UNTUK CLAUDE (SOCIAL MEDIA MANAGER)`,
    ``,
    `- **Schema:** \`${CUANZA_BRIEF_SCHEMA_VERSION}\``,
    `- **Campaign ID:** \`${brief.campaignId}\``,
    `- **Brief ID:** \`${brief.id}\``,
    `- **Versi Brief:** v${brief.version}`,
    `- **Nama Kampanye:** ${brief.campaignName}`,
    `- **Pemilik Strategi:** Gemini CMO | **Eksekutor Konten:** Claude Social Media Manager | **Persetujuan Final:** CEO Ade`,
    ``,
    `## 1. Tujuan Bisnis & Pemasaran`,
    `- **Tujuan Bisnis:** ${brief.businessObjective}`,
    `- **Tujuan Pemasaran:** ${brief.marketingObjective}`,
    `- **Linimasa:** ${brief.timeline}`,
    `- **Rekomendasi Anggaran:** ${brief.budgetRecommendation}`,
    ``,
    `## 2. Audiens & Masalah Keuangan (Core Value Proposition)`,
    `- **Segmen:** ${brief.segment}`,
    `- **Audiens Target:** ${brief.targetAudience}`,
    `- **Masalah Pelanggan:** ${brief.customerProblem}`,
    `- **Hasil yang Diinginkan:** ${brief.desiredOutcome}`,
    `- **Layanan Cuanza:** ${brief.cuanzaService}`,
    `- **Proposisi Nilai:** ${brief.valueProposition}`,
    `- **Positioning:** ${brief.positioning}`,
    ``,
    `## 3. Pesan Kunci, Tema & Kanal`,
    `- **Tema Kampanye:** ${brief.theme}`,
    `- **Pesan Kunci:** ${brief.keyMessage}`,
    `- **Platform Prioritas:** ${brief.platforms.join(', ')}`,
    `- **Format Konten:** ${brief.formats.join(', ')}`,
    `- **Call-to-Action (CTA):** ${brief.cta}`,
    ``,
    `## 4. Metrik Keberhasilan`,
    ...brief.successMetrics.map((m) => `- ${m}`),
    ``,
    `## 5. Instruksi Eksekusi untuk Claude`,
    brief.claudeInstructions,
    ``,
    `---`,
    `> Wajib sertakan \`Campaign ID: ${brief.campaignId}\` pada setiap draf konten yang diimpor kembali ke CUANZA CMO.`,
  ].join('\n');
}

export function buildClaudeInstructionsText(brief: MarketingBriefRecord): string {
  return [
    `PERAN ANDA: Claude — Social Media Manager Cuanza (Bahasa Indonesia).`,
    `PEMISAHAN PERAN: Strategi & tujuan kampanye sudah ditetapkan oleh Gemini CMO. Anda bertanggung jawab penuh menyusun rencana konten, copywriting, teks slide carousel, skrip video pendek/Reels/TikTok, arahan visual, CTA, dan usulan jadwal tayang. Semua konten akan ditinjau dan disetujui oleh CEO Ade sebelum dipublikasikan secara manual.`,
    ``,
    `IDENTITAS KAMPANYE (WAJIB DISERTAKAN PERSIS):`,
    `- Campaign ID: ${brief.campaignId}`,
    `- Nama Kampanye: ${brief.campaignName} (Brief v${brief.version})`,
    `- Layanan Cuanza: ${brief.cuanzaService}`,
    `- Segmen & Audiens: ${brief.segment} — ${brief.targetAudience}`,
    `- Masalah Utama: ${brief.customerProblem}`,
    `- Hasil Finansial yang Diinginkan: ${brief.desiredOutcome}`,
    `- Proposisi Nilai & Positioning: ${brief.valueProposition} | ${brief.positioning}`,
    `- Pesan Kunci & Tema: ${brief.keyMessage} (${brief.theme})`,
    `- Platform & Format: ${brief.platforms.join(', ')} | ${brief.formats.join(', ')}`,
    `- CTA Wajib: ${brief.cta}`,
    `- Linimasa: ${brief.timeline}`,
    ``,
    `INSTRUKSI TAMBAHAN CMO:`,
    brief.claudeInstructions,
    ``,
    `FORMAT OUTPUT UNTUK IMPOR KEMBALI KE CUANZA CMO:`,
    `Keluarkan array JSON dengan root { "campaignId": "${brief.campaignId}", "items": [ ... ] } di mana setiap item memiliki field: campaignId, title, platform ("Instagram"|"TikTok"|"Facebook"|"LinkedIn"|"Lainnya"), format ("Carousel"|"Video Pendek / Reels"|"TikTok Video"|"Single Post / Grafik"|"Artikel / Thread"|"Story"), caption, carouselSlides (array string), videoScript (string), visualDirection (string), hashtags (array string), cta (string), proposedPublishDate ("YYYY-MM-DD"), proposedPublishTime ("HH:MM").`,
    `JANGAN mengarang testimoni palsu, hasil investasi instan, atau klaim medis/keuangan yang tidak terverifikasi.`,
  ].join('\n');
}

function mapRawObjectToDraft(
  obj: Record<string, unknown>,
  fallbackCampaignId: string,
  index: number
): ParsedClaudeDraftInput {
  const rawSlides = obj.carouselSlides ?? obj.slides ?? obj.carousel_slides;
  const carouselSlides = Array.isArray(rawSlides)
    ? rawSlides.map((s) => String(s).trim()).filter(Boolean)
    : typeof rawSlides === 'string' && rawSlides.trim()
      ? rawSlides
          .split(/\n+/)
          .map((s) => s.replace(/^[-*\d.)\s]+/, '').trim())
          .filter(Boolean)
      : [];

  return {
    campaignId: String(obj.campaignId ?? obj.campaign_id ?? fallbackCampaignId).trim(),
    title:
      String(obj.title ?? obj.judul ?? `Konten Sosial #${index + 1}`).trim() ||
      `Konten Sosial #${index + 1}`,
    platform: normalizePlatform(obj.platform),
    format: normalizeFormat(obj.format),
    caption: String(obj.caption ?? obj.copywriting ?? '').trim(),
    carouselSlides,
    videoScript: String(obj.videoScript ?? obj.video_script ?? obj.script ?? '').trim(),
    visualDirection: String(
      obj.visualDirection ?? obj.visual_direction ?? obj.visualBrief ?? ''
    ).trim(),
    hashtags: normalizeHashtags(obj.hashtags ?? obj.tagar),
    cta: String(obj.cta ?? '').trim(),
    proposedPublishDate: normalizeDateIso(
      obj.proposedPublishDate ?? obj.proposed_publish_date ?? obj.publishDate ?? obj.date
    ),
    proposedPublishTime: obj.proposedPublishTime
      ? String(obj.proposedPublishTime).trim().slice(0, 10)
      : undefined,
  };
}

function parseMarkdownDraftBlock(
  block: string,
  fallbackCampaignId: string,
  index: number
): ParsedClaudeDraftInput | null {
  const trimmed = block.trim();
  if (!trimmed) return null;

  const lines = trimmed.split('\n');
  let title = `Konten Sosial #${index + 1}`;
  let campaignId = fallbackCampaignId;
  let platform: SocialPlatform = 'Instagram';
  let format: SocialContentFormat = 'Carousel';
  let caption = '';
  let carouselSlides: string[] = [];
  let videoScript = '';
  let visualDirection = '';
  let hashtags: string[] = [];
  let cta = '';
  let proposedPublishDate = normalizeDateIso('');
  let proposedPublishTime: string | undefined;

  let currentSection:
    | 'none'
    | 'caption'
    | 'slides'
    | 'script'
    | 'visual'
    | 'hashtags' = 'none';

  for (const rawLine of lines) {
    const line = rawLine.trim();
    const headingMatch = line.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch && !/^(caption|slide|skrip|visual|arahan|hashtag|cta)/i.test(headingMatch[1])) {
      title = headingMatch[1].replace(/^Konten\s*\d*[:.\s-]*/i, '').trim() || title;
      currentSection = 'none';
      continue;
    }

    const kvMatch = line.match(/^(?:[-*]\s*)?(?:\*\*)?([A-Za-z0-9\s/_-]+?)(?:\*\*)?:\s*(.*)$/);
    if (kvMatch) {
      const key = kvMatch[1].trim().toLowerCase();
      const val = kvMatch[2].replace(/`/g, '').trim();

      if (key === 'campaign id' || key === 'campaignid' || key === 'id kampanye') {
        if (val) campaignId = val;
        currentSection = 'none';
        continue;
      }
      if (key === 'judul' || key === 'title') {
        if (val) title = val;
        currentSection = 'none';
        continue;
      }
      if (key === 'platform' || key === 'kanal') {
        platform = normalizePlatform(val);
        currentSection = 'none';
        continue;
      }
      if (key === 'format') {
        format = normalizeFormat(val);
        currentSection = 'none';
        continue;
      }
      if (key === 'cta' || key === 'call to action') {
        cta = val;
        currentSection = 'none';
        continue;
      }
      if (
        key === 'tanggal usulan' ||
        key === 'tanggal tayang' ||
        key === 'proposedpublishdate' ||
        key === 'tanggal'
      ) {
        proposedPublishDate = normalizeDateIso(val);
        currentSection = 'none';
        continue;
      }
      if (key === 'jam usulan' || key === 'waktu' || key === 'proposedpublishtime') {
        if (val) proposedPublishTime = val.slice(0, 10);
        currentSection = 'none';
        continue;
      }
      if (key === 'hashtags' || key === 'hashtag' || key === 'tagar') {
        hashtags = normalizeHashtags(val);
        currentSection = 'hashtags';
        continue;
      }
      if (key === 'caption' || key === 'copywriting') {
        if (val) caption = val;
        currentSection = 'caption';
        continue;
      }
      if (key.includes('slide') || key.includes('carousel')) {
        if (val) carouselSlides.push(val);
        currentSection = 'slides';
        continue;
      }
      if (key.includes('skrip') || key.includes('script')) {
        if (val) videoScript = val;
        currentSection = 'script';
        continue;
      }
      if (key.includes('visual')) {
        if (val) visualDirection = val;
        currentSection = 'visual';
        continue;
      }
    }

    if (/^#{2,4}\s+/i.test(line)) {
      const sec = line.replace(/^#{2,4}\s+/, '').toLowerCase();
      if (sec.includes('caption')) {
        currentSection = 'caption';
        continue;
      }
      if (sec.includes('slide') || sec.includes('carousel')) {
        currentSection = 'slides';
        continue;
      }
      if (sec.includes('skrip') || sec.includes('script')) {
        currentSection = 'script';
        continue;
      }
      if (sec.includes('visual')) {
        currentSection = 'visual';
        continue;
      }
      if (sec.includes('hashtag') || sec.includes('tagar')) {
        currentSection = 'hashtags';
        continue;
      }
    }

    if (currentSection === 'caption') {
      caption = caption ? `${caption}\n${rawLine}` : rawLine.trim();
    } else if (currentSection === 'slides' && line) {
      carouselSlides.push(line.replace(/^[-*\d.)\s]+/, '').trim());
    } else if (currentSection === 'script') {
      videoScript = videoScript ? `${videoScript}\n${rawLine}` : rawLine.trim();
    } else if (currentSection === 'visual') {
      visualDirection = visualDirection
        ? `${visualDirection}\n${rawLine}`
        : rawLine.trim();
    } else if (currentSection === 'hashtags' && line) {
      hashtags.push(...normalizeHashtags(line));
    }
  }

  if (!caption && !videoScript && carouselSlides.length === 0) {
    caption = trimmed;
  }

  return {
    campaignId,
    title,
    platform,
    format,
    caption: caption.trim(),
    carouselSlides: carouselSlides.filter(Boolean),
    videoScript: videoScript.trim(),
    visualDirection: visualDirection.trim(),
    hashtags: Array.from(new Set(hashtags)),
    cta,
    proposedPublishDate,
    proposedPublishTime,
  };
}

export function parseClaudeContentInput(
  rawText: string,
  mode: 'JSON' | 'Markdown',
  fallbackCampaignId = ''
): { items: ParsedClaudeDraftInput[]; warnings: string[] } {
  const warnings: string[] = [];
  const cleaned = rawText
    .replace(/^```(?:json|markdown|md)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  if (!cleaned) {
    return { items: [], warnings: ['Teks input kosong.'] };
  }

  if (mode === 'JSON') {
    const parsed = JSON.parse(cleaned) as unknown;
    let rootCampaignId = fallbackCampaignId;
    let rawItems: unknown[] = [];

    if (Array.isArray(parsed)) {
      rawItems = parsed;
    } else if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      if (typeof obj.campaignId === 'string' && obj.campaignId.trim()) {
        rootCampaignId = obj.campaignId.trim();
      }
      if (Array.isArray(obj.items)) {
        rawItems = obj.items;
      } else if (Array.isArray(obj.contents)) {
        rawItems = obj.contents;
      } else if (Array.isArray(obj.drafts)) {
        rawItems = obj.drafts;
      } else {
        rawItems = [obj];
      }
    }

    const items = rawItems
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((obj, idx) => mapRawObjectToDraft(obj, rootCampaignId, idx));

    if (items.length === 0) {
      warnings.push('JSON valid tetapi tidak berisi item konten.');
    }
    return { items, warnings };
  }

  // Markdown mode: split by horizontal rule --- or top-level # headings
  const blocks = cleaned.includes('\n---')
    ? cleaned.split(/\n-{3,}\n/)
    : cleaned.split(/\n(?=#\s+)/);

  const items: ParsedClaudeDraftInput[] = [];
  blocks.forEach((block, idx) => {
    const parsedBlock = parseMarkdownDraftBlock(block, fallbackCampaignId, idx);
    if (parsedBlock) {
      items.push(parsedBlock);
    }
  });

  if (items.length === 0) {
    warnings.push('Tidak ada blok konten Markdown yang terbaca.');
  }

  return { items, warnings };
}

function toSafeNonNegInt(val: unknown): number {
  const cleaned = String(val ?? '0')
    .replace(/[^0-9.-]/g, '')
    .trim();
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? Math.round(num) : 0;
}

export function parseSocialPerformanceInput(
  rawText: string,
  defaultCampaignId = ''
): { rows: ParsedSocialPerformanceInput[]; warnings: string[] } {
  const trimmed = rawText.trim();
  const warnings: string[] = [];
  if (!trimmed) {
    return { rows: [], warnings: ['Data performa masih kosong.'] };
  }

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const parsed = JSON.parse(trimmed) as unknown;
    const arr = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray((parsed as Record<string, unknown>).items)
        ? ((parsed as Record<string, unknown>).items as unknown[])
        : [parsed];
    const rows: ParsedSocialPerformanceInput[] = arr
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((item) => ({
        campaignId: String(item.campaignId ?? defaultCampaignId).trim(),
        contentDraftId: item.contentDraftId ? String(item.contentDraftId).trim() : undefined,
        platform: normalizePlatform(item.platform),
        reportingPeriod: String(item.reportingPeriod ?? item.period ?? 'Periode Terbaru').trim(),
        reach: toSafeNonNegInt(item.reach),
        impressions: toSafeNonNegInt(item.impressions),
        views: toSafeNonNegInt(item.views),
        likes: toSafeNonNegInt(item.likes),
        comments: toSafeNonNegInt(item.comments),
        shares: toSafeNonNegInt(item.shares),
        saves: toSafeNonNegInt(item.saves),
        clicks: toSafeNonNegInt(item.clicks),
        leads: toSafeNonNegInt(item.leads),
        attributableRevenue: toSafeNonNegInt(
          item.attributableRevenue ?? item.revenue ?? 0
        ),
        notes: String(item.notes ?? '').trim(),
      }));
    return { rows, warnings };
  }

  // CSV parser: campaignId,platform,reportingPeriod,reach,impressions,views,likes,comments,shares,saves,clicks,leads,attributableRevenue,notes
  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) {
    return { rows: [], warnings: ['Baris CSV kosong.'] };
  }

  const firstLower = lines[0].toLowerCase();
  const hasHeader =
    firstLower.includes('reach') ||
    firstLower.includes('platform') ||
    firstLower.includes('campaign');

  const dataLines = hasHeader ? lines.slice(1) : lines;
  const rows: ParsedSocialPerformanceInput[] = [];

  dataLines.forEach((line, idx) => {
    const cols = line.split(',').map((c) => c.trim());
    if (cols.length < 4) {
      warnings.push(`Baris ${idx + 1} dilewati karena kolom kurang dari 4.`);
      return;
    }
    const [
      cCampaignId,
      cPlatform,
      cPeriod,
      cReach,
      cImpressions,
      cViews,
      cLikes,
      cComments,
      cShares,
      cSaves,
      cClicks,
      cLeads,
      cRevenue,
      ...restNotes
    ] = cols;

    rows.push({
      campaignId: (cCampaignId || defaultCampaignId).trim(),
      platform: normalizePlatform(cPlatform),
      reportingPeriod: cPeriod || 'Periode Terbaru',
      reach: toSafeNonNegInt(cReach),
      impressions: toSafeNonNegInt(cImpressions),
      views: toSafeNonNegInt(cViews),
      likes: toSafeNonNegInt(cLikes),
      comments: toSafeNonNegInt(cComments),
      shares: toSafeNonNegInt(cShares),
      saves: toSafeNonNegInt(cSaves),
      clicks: toSafeNonNegInt(cClicks),
      leads: toSafeNonNegInt(cLeads),
      attributableRevenue: toSafeNonNegInt(cRevenue),
      notes: restNotes.join(', ').trim(),
    });
  });

  return { rows, warnings };
}

export function triggerTextDownload(
  filename: string,
  content: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
