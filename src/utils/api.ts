export class ApiResponseError extends Error {
  status: number;
  isHtmlResponse: boolean;

  constructor(message: string, status: number, isHtmlResponse = false) {
    super(message);
    this.name = 'ApiResponseError';
    this.status = status;
    this.isHtmlResponse = isHtmlResponse;
  }
}

function looksLikeHtml(rawText: string, contentType: string): boolean {
  const ct = contentType.toLowerCase();
  if (ct.includes('text/html') || ct.includes('application/xhtml+xml')) {
    return true;
  }
  const trimmed = rawText.trimStart().toLowerCase();
  return (
    trimmed.startsWith('<!doctype') ||
    trimmed.startsWith('<html') ||
    trimmed.startsWith('<head') ||
    trimmed.startsWith('<body') ||
    trimmed.startsWith('<?xml')
  );
}

function buildHtmlFallbackMessage(status: number, fallbackMessage: string): string {
  if (status === 502 || status === 503 || status === 504) {
    return `Server gateway mengembalikan halaman HTML (HTTP ${status}) karena proses permintaan memakan waktu terlalu lama atau server sedang memulai ulang. Coba ulangi beberapa saat lagi atau persempit kata kunci pencarian.`;
  }
  if (status === 404) {
    return `Endpoint API tidak ditemukan (HTTP 404) dan mengembalikan halaman HTML. Pastikan rute backend aktif.`;
  }
  if (status === 401 || status === 403) {
    return `Akses ditolak oleh server atau proxy (HTTP ${status}). Silakan masuk kembali sebagai pemilik aplikasi.`;
  }
  return `${fallbackMessage} Server mengembalikan halaman HTML (HTTP ${status || 200}) alih-alih JSON. Periksa ketersediaan rute backend atau konfigurasi server.`;
}

export async function parseApiJson<T>(
  res: Response,
  fallbackMessage = 'Terjadi kesalahan saat memproses respons server.'
): Promise<T> {
  const contentType = res.headers.get('content-type') || '';
  const rawText = await res.text();
  const trimmed = rawText.trim();

  if (looksLikeHtml(trimmed, contentType)) {
    throw new ApiResponseError(
      buildHtmlFallbackMessage(res.status, fallbackMessage),
      res.status,
      true
    );
  }

  if (!trimmed) {
    if (!res.ok) {
      throw new ApiResponseError(
        `${fallbackMessage} (HTTP ${res.status}, respons kosong).`,
        res.status
      );
    }
    throw new ApiResponseError(
      'Server mengembalikan respons kosong padahal data JSON diharapkan.',
      res.status
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    const preview = trimmed.slice(0, 120).replace(/\s+/g, ' ');
    throw new ApiResponseError(
      `${fallbackMessage} Format respons server bukan JSON yang valid (HTTP ${res.status}): "${preview}".`,
      res.status
    );
  }

  if (!res.ok) {
    const errObj =
      parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
    const serverMessage =
      (typeof errObj?.error === 'string' && errObj.error.trim()) ||
      (typeof errObj?.message === 'string' && errObj.message.trim()) ||
      `${fallbackMessage} (HTTP ${res.status})`;
    throw new ApiResponseError(serverMessage, res.status);
  }

  return parsed as T;
}

export async function apiFetchJson<T>(
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  fallbackMessage = 'Gagal terhubung ke server API.'
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(input, init);
  } catch (networkErr) {
    const detail =
      networkErr instanceof Error && networkErr.message
        ? ` (${networkErr.message})`
        : '';
    throw new ApiResponseError(
      `Tidak dapat menjangkau server backend. Pastikan server berjalan dan koneksi jaringan stabil${detail}.`,
      0
    );
  }

  return parseApiJson<T>(res, fallbackMessage);
}
