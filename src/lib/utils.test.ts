import { describe, expect, test } from 'vitest';
import { getPosition } from './geo';
import { fitWithin } from './image';

describe('client utilities', () => {
  test('fitWithin tidak memperbesar gambar kecil dan menjaga rasio untuk gambar besar', () => {
    expect(fitWithin(4000, 3000, 1280)).toEqual({ w: 1280, h: 960 });
    expect(fitWithin(800, 600, 1280)).toEqual({ w: 800, h: 600 });
    expect(fitWithin(2000, 4000, 1280)).toEqual({ w: 640, h: 1280 });
  });

  test('getPosition mengembalikan null saat navigator.geolocation tidak tersedia', async () => {
    const pos = await getPosition(100);
    expect(pos).toBeNull();
  });
});
