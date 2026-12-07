import type { BodyPart, RawResult } from './policy.js';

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

export class StaticClassifier implements Classifier {
  async classify(_input: ClassifierInput): Promise<RawResult> {
    return {
      label: 'normal',
      confidence: 0.9,
    };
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
