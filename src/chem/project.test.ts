import { describe, expect, it } from 'vitest';
import { analyzeFtirSpectrum, generateFtirSpectrum, rankFtirLibraryMatches } from './ftir';

describe('FTIR Spectral Analysis', () => {
  it('detects carbonyl peak and ranks acetone #1', () => {
    const spec = generateFtirSpectrum('acetone', { noiseLevel: 0.002, baselineDrift: 0.03 });
    const analyzed = analyzeFtirSpectrum(spec.wavenumbers, spec.absorbance, {
      applyBaselineCorrection: true,
      minProminence: 0.12,
      compoundHint: 'acetone',
    });
    expect(analyzed.peaks.some((p) => Math.abs(p.wavenumber - 1715) < 12)).toBe(true);
    const matches = rankFtirLibraryMatches(spec.wavenumbers, analyzed.correctedAbsorbance);
    expect(matches[0].compoundId).toBe('acetone');
    expect(matches[0].cosineSimilarity).toBeGreaterThan(0.95);
  });
});
