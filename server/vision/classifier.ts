import { GoogleGenAI, Type } from '@google/genai';
import { z } from 'zod';
import type { BodyPart, RawResult } from './policy.ts';

export class VisionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VisionError';
  }
}

export interface ClassifierInput {
  image: Buffer;
  mime: string;
  bodyPart: BodyPart;
}

export interface Classifier {
  classify(input: ClassifierInput): Promise<RawResult>;
}

const rawResultSchema = z.object({
  label: z.enum(['pmk', 'lsd', 'mastitis', 'normal', 'tidak_jelas']),
  confidence: z.number().min(0).max(1),
});

export class GeminiClassifier implements Classifier {
  private ai: GoogleGenAI;
  private model: string;
  private timeoutMs: number;

  constructor(opts: { apiKey: string; model?: string; timeoutMs?: number }) {
    this.ai = new GoogleGenAI({
      apiKey: opts.apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    this.model = opts.model || 'gemini-4-hydrogen';
    this.timeoutMs = opts.timeoutMs ?? 20000;
  }

  async classify(input: ClassifierInput): Promise<RawResult> {
    if (!process.env.GEMINI_API_KEY && !this.ai) {
      throw new VisionError('Kunci API vision tidak tersedia.');
    }

    const bodyPartLabel: Record<BodyPart, string> = {
      kulit: 'kulit / badan sapi (cek nodul/benjolan LSD)',
      mulut: 'mulut / moncong / gusi / lidah sapi (cek lepuh/air liur berlebih PMK)',
      kuku: 'kuku / celah teracak sapi (cek luka/lepuh PMK)',
      ambing: 'ambing / puting sapi (cek pembengkakan/kemerahan mastitis)',
    };

    const prompt = `Anda adalah sistem skrining awal citra penyakit ternak sapi.
Analisis foto bagian tubuh sapi berikut (${bodyPartLabel[input.bodyPart]}) secara konservatif.
Klasifikasikan ke salah satu label saja:
- "pmk": tanda Penyakit Mulut dan Kuku (lepuh/erosi di mulut, lidah, gusi, moncong, atau celah kuku; hipersalivasi).
- "lsd": tanda Lumpy Skin Disease (benjolan/nodul bulat tegas pada kulit, koreng kulit).
- "mastitis": tanda Mastitis pada ambing (ambing bengkak, merah, mengeras, luka puting).
- "normal": jaringan/bagian tubuh sapi terlihat sehat tanpa tanda lesi penyakit.
- "tidak_jelas": foto buram, gelap, terlalu jauh, bukan bagian tubuh sapi, atau tidak dapat dinilai.

Berikan JSON dengan properti:
- "label": salah satu dari "pmk", "lsd", "mastitis", "normal", "tidak_jelas"
- "confidence": angka desimal 0.0 sampai 1.0 yang menunjukkan tingkat keyakinan.`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await Promise.race([
        this.ai.models.generateContent({
          model: this.model,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: input.mime,
                  data: input.image.toString('base64'),
                },
              },
              { text: prompt },
            ],
          },
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                label: {
                  type: Type.STRING,
                  description: 'Salah satu dari: pmk, lsd, mastitis, normal, tidak_jelas',
                },
                confidence: {
                  type: Type.NUMBER,
                  description: 'Nilai keyakinan antara 0 dan 1',
                },
              },
              required: ['label', 'confidence'],
            },
          },
        }),
        new Promise<never>((_, reject) => {
          controller.signal.addEventListener('abort', () => {
            reject(new VisionError('Analisis vision melebihi batas waktu.'));
          });
        }),
      ]);

      const text = response.text?.trim();
      if (!text) {
        throw new VisionError('Respons kosong dari layanan vision.');
      }

      let json: unknown;
      try {
        json = JSON.parse(text);
      } catch {
        throw new VisionError('Keluaran vision bukan JSON valid.');
      }

      const parsed = rawResultSchema.safeParse(json);
      if (!parsed.success) {
        throw new VisionError('Keluaran vision tidak sesuai skema.');
      }

      return parsed.data;
    } catch (err) {
      if (err instanceof VisionError) throw err;
      throw new VisionError(
        err instanceof Error ? err.message : 'Gagal menghubungi layanan vision.',
      );
    } finally {
      clearTimeout(timer);
    }
  }
}

export class FakeClassifier implements Classifier {
  private queue: Array<RawResult | Error> = [];
  private fallback: RawResult | Error = { label: 'normal', confidence: 0.95 };

  setNext(item: RawResult | Error): void {
    this.queue = [item];
    this.fallback = item;
  }

  setNextSequence(items: Array<RawResult | Error>): void {
    this.queue = [...items];
  }

  async classify(_input: ClassifierInput): Promise<RawResult> {
    const next = this.queue.length > 0 ? this.queue.shift()! : this.fallback;
    if (next instanceof Error) {
      throw next;
    }
    return next;
  }
}
