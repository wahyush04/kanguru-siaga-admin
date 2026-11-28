import type { BabyProfile, BabyRecord, GrowthMeasurement } from '../types/kanguru';

const DEFAULT_FENTON_BASE_URL = 'https://FentonGrowth.ca';
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export interface FentonChartResult {
  url: string;
  filename: string;
  type: 'jpg' | 'pdf';
}

export interface FentonZScoreRow {
  date?: string;
  gaWeeks: number;
  weightG?: string;
  weightZ?: string;
  weightChangeZ?: string;
  weightPct?: string;
  headCm?: string;
  headZ?: string;
  headChangeZ?: string;
  headPct?: string;
  lengthCm?: string;
  lengthZ?: string;
  lengthChangeZ?: string;
  lengthPct?: string;
}

export interface FentonZScoreResponse {
  csvText: string;
  rows: FentonZScoreRow[];
}

function getFentonConfig(): { baseUrl: string; apiKey: string } {
  const baseUrl = (import.meta.env.VITE_FENTON_API_BASE_URL || DEFAULT_FENTON_BASE_URL)
    .trim()
    .replace(/\/+$/, '');
  const apiKey = (import.meta.env.VITE_FENTON_API_KEY || '').trim();

  if (!apiKey) {
    throw new Error('VITE_FENTON_API_KEY belum dikonfigurasi pada file .env.');
  }

  return { baseUrl, apiKey };
}

function sanitizeCsvField(value: string): string {
  return value.replace(/[,\r\n]+/g, ' ').trim();
}

function formatFentonDob(epochMillis?: number): string {
  if (!epochMillis || epochMillis <= 0) return '';
  const date = new Date(epochMillis);
  if (Number.isNaN(date.getTime())) return '';
  const day = String(date.getDate()).padStart(2, '0');
  const month = MONTHS_EN[date.getMonth()];
  const year = String(date.getFullYear()).slice(-2);
  return `${day}-${month}-${year}`;
}

function formatFentonGa(weeks: number): string {
  const wholeWeeks = Math.floor(weeks);
  const days = Math.min(6, Math.max(0, Math.round((weeks - wholeWeeks) * 7)));
  return `${wholeWeeks} ${days}/7`;
}

export function resolveFentonSex(gender?: string): 'M' | 'F' {
  const normalized = (gender ?? '').trim().toUpperCase();
  if (
    normalized === 'PEREMPUAN' ||
    normalized === 'FEMALE' ||
    normalized === 'P' ||
    normalized === 'F'
  ) {
    return 'F';
  }
  return 'M';
}

export function buildFentonCsv(
  record: BabyRecord,
  profile: BabyProfile | null,
  measurements: GrowthMeasurement[],
): { csvText: string; validCount: number; skippedCount: number } {
  const title = sanitizeCsvField(profile?.babyName ?? record.babyName ?? record.id);
  const numberId = String(profile?.babyId ?? record.babyId ?? record.id);
  const dob = formatFentonDob(profile?.birthDateEpochMillis);
  const sex = resolveFentonSex(profile?.gender);

  const sorted = [...measurements].sort((a, b) => (a.pmaWeeks ?? 0) - (b.pmaWeeks ?? 0));
  const validRows: string[] = [];
  let skippedCount = 0;

  for (const item of sorted) {
    const pma = item.pmaWeeks;
    if (typeof pma !== 'number' || Number.isNaN(pma) || pma < 22 || pma > 50) {
      skippedCount += 1;
      continue;
    }

    const weight = item.data?.weight?.value;
    const head = item.data?.head?.value;
    const length = item.data?.length?.value;

    const wCell = typeof weight === 'number' && weight > 0 ? String(weight) : '';
    const hCell = typeof head === 'number' && head > 0 ? String(head) : '';
    const lCell = typeof length === 'number' && length > 0 ? String(length) : '';

    if (!wCell && !hCell && !lCell) {
      skippedCount += 1;
      continue;
    }

    validRows.push(`${formatFentonGa(pma)},${wCell},${hCell},${lCell}`);
  }

  const gaBirthNum =
    profile?.gestationalAgeWeeks ??
    sorted.find((m) => typeof m.pmaWeeks === 'number')?.pmaWeeks ??
    32;
  const gaAtBirth = formatFentonGa(Math.min(50, Math.max(22, gaBirthNum)));

  const lines = [
    `Title:,${title},,`,
    `Number,${sanitizeCsvField(numberId)},,`,
    `Date of birth,${dob},,`,
    `GA at birth:,${gaAtBirth},,`,
    `Sex:,${sex},,`,
    'Language,English,,',
    'Data Type ,Growth,,',
    'GA (weeks),Weight (g),Head (cm),Length (cm)',
    ...validRows,
  ];

  return {
    csvText: `${lines.join('\n')}\n`,
    validCount: validRows.length,
    skippedCount,
  };
}

async function readErrorText(response: Response): Promise<string> {
  const contentType = response.headers.get('content-type') || '';
  try {
    if (contentType.includes('application/json')) {
      const json = (await response.json()) as { error?: string; message?: string };
      return json.error || json.message || JSON.stringify(json);
    }
    const text = await response.text();
    return text || response.statusText;
  } catch {
    return response.statusText || 'Respon server tidak dapat dibaca.';
  }
}

export async function generateFentonChart(
  csvText: string,
  runMode: 'jpg' | 'pdf',
  signal?: AbortSignal,
): Promise<FentonChartResult> {
  const { baseUrl, apiKey } = getFentonConfig();

  const formData = new FormData();
  const csvFile = new File([csvText], 'kanguru_growth.csv', { type: 'text/csv' });
  formData.append('file', csvFile, csvFile.name);
  formData.append('runMode', runMode);

  const response = await fetch(`${baseUrl}/api/Fenton/ClientPlotPoints`, {
    method: 'POST',
    headers: {
      'X-API-Key': apiKey,
    },
    body: formData,
    signal,
  });

  if (!response.ok) {
    const serverMsg = await readErrorText(response);
    throw new Error(`Fenton API error (${response.status}): ${serverMsg}`);
  }

  const result = (await response.json()) as {
    ok?: boolean;
    error?: string;
    contentUrl?: string;
    filename?: string;
  };

  if (!result.ok || !result.contentUrl) {
    throw new Error(result.error || 'Gagal membuat grafik Fenton dari server.');
  }

  const url = new URL(result.contentUrl, `${baseUrl}/`).toString();
  return {
    url,
    filename: result.filename || `Fenton_Growth_Chart.${runMode}`,
    type: runMode,
  };
}

function parseFentonZScoreCsv(csvText: string): FentonZScoreRow[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const headerIdx = lines.findIndex((line) => line.includes('GA_weeks') && line.includes('W_Z'));
  if (headerIdx === -1) return [];

  const headers = lines[headerIdx].split(',').map((h) => h.trim());
  const indexOf = (name: string) => headers.indexOf(name);

  const rows: FentonZScoreRow[] = [];
  for (let i = headerIdx + 1; i < lines.length; i += 1) {
    const cols = lines[i].split(',').map((c) => c.trim());
    const gaIdx = indexOf('GA_weeks');
    const gaVal = gaIdx >= 0 ? Number(cols[gaIdx]) : Number.NaN;
    if (Number.isNaN(gaVal)) continue;

    const pick = (name: string): string | undefined => {
      const idx = indexOf(name);
      if (idx < 0) return undefined;
      const val = cols[idx];
      return val === '' || val === undefined ? undefined : val;
    };

    rows.push({
      date: pick('Date'),
      gaWeeks: gaVal,
      weightG: pick('Weight_g'),
      weightZ: pick('W_Z'),
      weightChangeZ: pick('W_changeZ'),
      weightPct: pick('W_%'),
      headCm: pick('Head_cm'),
      headZ: pick('H_Z'),
      headChangeZ: pick('H_changeZ'),
      headPct: pick('H_%'),
      lengthCm: pick('Length_cm'),
      lengthZ: pick('L_Z'),
      lengthChangeZ: pick('L_changeZ'),
      lengthPct: pick('L_%'),
    });
  }

  return rows;
}

export async function fetchFentonZScores(
  csvText: string,
  signal?: AbortSignal,
): Promise<FentonZScoreResponse> {
  const { baseUrl, apiKey } = getFentonConfig();

  const formData = new FormData();
  const csvFile = new File([csvText], 'kanguru_growth.csv', { type: 'text/csv' });
  formData.append('file', csvFile, csvFile.name);

  const response = await fetch(`${baseUrl}/api/Fenton/ClientDownloadCsv`, {
    method: 'POST',
    headers: {
      'X-API-Key': apiKey,
    },
    body: formData,
    signal,
  });

  if (!response.ok) {
    const serverMsg = await readErrorText(response);
    throw new Error(`Fenton Z-Score API error (${response.status}): ${serverMsg}`);
  }

  const csvResult = await response.text();
  return {
    csvText: csvResult,
    rows: parseFentonZScoreCsv(csvResult),
  };
}
