export type Level = 'hijau' | 'kuning' | 'merah';
export type Label = 'pmk' | 'lsd' | 'mastitis' | 'normal' | 'tidak_jelas';
export type BodyPart = 'kulit' | 'mulut' | 'kuku' | 'ambing';

export interface RawResult {
  label: Label;
  confidence: number;
}

export interface PolicyResult {
  level: Level;
  label: Label;
  confidence: number;
  advice: string;
}

export const DISCLAIMER =
  'Peringatan dini, bukan diagnosis. Hasil perlu dikonfirmasi dokter hewan.';

export const ADVICE = {
  merahPmk: 'Curiga PMK. Pisahkan sapi, hubungi petugas.',
  merahLsd: 'Curiga LSD. Pisahkan sapi, hubungi petugas.',
  kuningMastitis:
    'Curiga mastitis. Periksa ambing, jangan campur susu dengan susu sehat, hubungi petugas bila memburuk.',
  kuningSuspect:
    'Ada tanda yang perlu dipantau. Pisahkan sapi sementara dan foto ulang dalam 24 jam.',
  kuningUnclear: 'Hasil belum jelas. Foto ulang dengan cahaya cukup dan jarak dekat.',
  hijau: 'Tidak terlihat tanda penyakit pada foto ini. Tetap pantau sapi.',
} as const;

export function applyPolicy(raw: RawResult): PolicyResult {
  const confidence = Math.max(0, Math.min(1, Number(raw.confidence)));
  const label = raw.label;

  if (label === 'pmk' || label === 'lsd') {
    if (confidence >= 0.6) {
      return {
        level: 'merah',
        label,
        confidence,
        advice: label === 'pmk' ? ADVICE.merahPmk : ADVICE.merahLsd,
      };
    }
    return {
      level: 'kuning',
      label,
      confidence,
      advice: ADVICE.kuningSuspect,
    };
  }

  if (label === 'mastitis') {
    return {
      level: 'kuning',
      label,
      confidence,
      advice: ADVICE.kuningMastitis,
    };
  }

  if (label === 'normal') {
    if (confidence >= 0.8) {
      return {
        level: 'hijau',
        label,
        confidence,
        advice: ADVICE.hijau,
      };
    }
    return {
      level: 'kuning',
      label,
      confidence,
      advice: ADVICE.kuningUnclear,
    };
  }

  return {
    level: 'kuning',
    label: 'tidak_jelas',
    confidence,
    advice: ADVICE.kuningUnclear,
  };
}

const LEVEL_WEIGHT: Record<Level, number> = {
  hijau: 1,
  kuning: 2,
  merah: 3,
};

export function aggregate(results: PolicyResult[]): PolicyResult {
  if (results.length === 0) {
    throw new Error('Cannot aggregate empty PolicyResult list');
  }
  return results.reduce((worst, current) => {
    const worstWeight = LEVEL_WEIGHT[worst.level];
    const currWeight = LEVEL_WEIGHT[current.level];
    if (currWeight > worstWeight) return current;
    if (currWeight === worstWeight && current.confidence > worst.confidence) {
      return current;
    }
    return worst;
  });
}
