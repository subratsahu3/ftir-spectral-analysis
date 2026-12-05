import {
  clamp,
  cosineSimilarity,
  createRng,
  estimateBaseline,
  findPeaks,
  gaussianRandom,
  interpolateSeries,
  linspace,
  lorentzian,
  pearsonCorrelation,
} from './mathUtils';

export type FtirCompoundId =
  | 'ethanol'
  | 'acetone'
  | 'acetic_acid'
  | 'aspirin'
  | 'benzaldehyde'
  | 'ethyl_acetate'
  | 'toluene'
  | 'caffeine';

export interface FtirBand {
  wavenumber: number; // cm^-1
  absorbance: number; // 0..1.2
  fwhm: number; // cm^-1
  assignment: string;
  group: string;
}

export interface FtirCompound {
  id: FtirCompoundId;
  name: string;
  formula: string;
  cas: string;
  functionalGroups: string[];
  bands: FtirBand[];
}

export const FTIR_LIBRARY: Record<FtirCompoundId, FtirCompound> = {
  ethanol: {
    id: 'ethanol',
    name: 'Ethanol',
    formula: 'CH3CH2OH',
    cas: '64-17-5',
    functionalGroups: ['Alcohol O-H', 'Alkyl C-H', 'Primary C-O'],
    bands: [
      { wavenumber: 3340, absorbance: 0.88, fwhm: 260, assignment: 'O-H stretch (H-bonded, broad)', group: 'O-H (Alcohol)' },
      { wavenumber: 2974, absorbance: 0.72, fwhm: 28, assignment: 'CH3 antisymmetric C-H stretch', group: 'sp3 C-H' },
      { wavenumber: 2928, absorbance: 0.52, fwhm: 26, assignment: 'CH2 C-H stretch', group: 'sp3 C-H' },
      { wavenumber: 2885, absorbance: 0.48, fwhm: 24, assignment: 'CH3 symmetric C-H stretch', group: 'sp3 C-H' },
      { wavenumber: 1455, absorbance: 0.32, fwhm: 25, assignment: 'CH2/CH3 bend', group: 'C-H bend' },
      { wavenumber: 1380, absorbance: 0.36, fwhm: 22, assignment: 'O-H in-plane bend / CH3 sym bend', group: 'O-H / CH3' },
      { wavenumber: 1088, absorbance: 0.64, fwhm: 26, assignment: 'C-O asymmetric stretch', group: 'C-O (Alcohol)' },
      { wavenumber: 1048, absorbance: 0.92, fwhm: 28, assignment: 'C-O primary alcohol stretch', group: 'C-O (Alcohol)' },
      { wavenumber: 880, absorbance: 0.41, fwhm: 22, assignment: 'C-C-O skeletal stretch', group: 'Skeletal' },
    ],
  },
  acetone: {
    id: 'acetone',
    name: 'Acetone',
    formula: 'CH3COCH3',
    cas: '67-64-1',
    functionalGroups: ['Ketone C=O', 'Alkyl C-H'],
    bands: [
      { wavenumber: 3004, absorbance: 0.31, fwhm: 24, assignment: 'CH3 antisymmetric C-H stretch', group: 'sp3 C-H' },
      { wavenumber: 2924, absorbance: 0.21, fwhm: 24, assignment: 'CH3 symmetric C-H stretch', group: 'sp3 C-H' },
      { wavenumber: 1715, absorbance: 0.98, fwhm: 22, assignment: 'Ketone C=O stretch (strong)', group: 'C=O (Ketone)' },
      { wavenumber: 1422, absorbance: 0.44, fwhm: 24, assignment: 'CH3 antisymmetric deformation', group: 'C-H bend' },
      { wavenumber: 1362, absorbance: 0.65, fwhm: 22, assignment: 'CH3 symmetric bend (umbrella)', group: 'C-H bend' },
      { wavenumber: 1222, absorbance: 0.72, fwhm: 24, assignment: 'C-C(=O)-C stretch', group: 'C-C(=O)' },
      { wavenumber: 1093, absorbance: 0.24, fwhm: 20, assignment: 'CH3 rock', group: 'C-H rock' },
      { wavenumber: 902, absorbance: 0.22, fwhm: 18, assignment: 'C-C stretch', group: 'Skeletal' },
      { wavenumber: 530, absorbance: 0.35, fwhm: 22, assignment: 'C=O in-plane bend', group: 'Skeletal' },
    ],
  },
  acetic_acid: {
    id: 'acetic_acid',
    name: 'Acetic Acid',
    formula: 'CH3COOH',
    cas: '64-19-7',
    functionalGroups: ['Carboxylic O-H', 'Carboxylic C=O', 'C-O stretch'],
    bands: [
      { wavenumber: 3050, absorbance: 0.78, fwhm: 440, assignment: 'Carboxylic acid dimer O-H (very broad)', group: 'O-H (Acid)' },
      { wavenumber: 2945, absorbance: 0.42, fwhm: 34, assignment: 'CH3 C-H stretch (over O-H)', group: 'sp3 C-H' },
      { wavenumber: 1712, absorbance: 0.96, fwhm: 26, assignment: 'Carboxylic acid C=O stretch', group: 'C=O (Acid)' },
      { wavenumber: 1412, absorbance: 0.54, fwhm: 28, assignment: 'C-O-H in-plane bend', group: 'O-H bend' },
      { wavenumber: 1292, absorbance: 0.74, fwhm: 30, assignment: 'C-O stretch (acid dimer)', group: 'C-O (Acid)' },
      { wavenumber: 1015, absorbance: 0.31, fwhm: 24, assignment: 'CH3 rocking mode', group: 'C-H rock' },
      { wavenumber: 938, absorbance: 0.48, fwhm: 36, assignment: 'O-H out-of-plane bend (dimer)', group: 'O-H oop' },
      { wavenumber: 625, absorbance: 0.38, fwhm: 26, assignment: 'O-C=O bend', group: 'Skeletal' },
    ],
  },
  aspirin: {
    id: 'aspirin',
    name: 'Aspirin (Acetylsalicylic Acid)',
    formula: 'C9H8O4',
    cas: '50-78-2',
    functionalGroups: ['Carboxylic O-H', 'Ester C=O', 'Acid C=O', 'Aromatic C=C', 'C-O'],
    bands: [
      { wavenumber: 3000, absorbance: 0.56, fwhm: 360, assignment: 'Carboxylic O-H broad stretch', group: 'O-H (Acid)' },
      { wavenumber: 2860, absorbance: 0.28, fwhm: 45, assignment: 'Aromatic & methyl C-H stretch', group: 'C-H' },
      { wavenumber: 1754, absorbance: 0.92, fwhm: 20, assignment: 'Acetyl ester C=O stretch', group: 'C=O (Ester)' },
      { wavenumber: 1690, absorbance: 0.94, fwhm: 22, assignment: 'Carboxylic acid C=O stretch', group: 'C=O (Acid)' },
      { wavenumber: 1605, absorbance: 0.62, fwhm: 18, assignment: 'Aromatic ring C=C stretch', group: 'Aromatic C=C' },
      { wavenumber: 1458, absorbance: 0.55, fwhm: 22, assignment: 'Aromatic C=C / CH3 bend', group: 'Aromatic / C-H' },
      { wavenumber: 1304, absorbance: 0.72, fwhm: 22, assignment: 'Carboxylic C-O stretch', group: 'C-O' },
      { wavenumber: 1188, absorbance: 0.86, fwhm: 22, assignment: 'Phenolic ester C-O stretch', group: 'C-O (Ester)' },
      { wavenumber: 916, absorbance: 0.45, fwhm: 24, assignment: 'O-H out-of-plane bend', group: 'O-H oop' },
      { wavenumber: 755, absorbance: 0.64, fwhm: 18, assignment: 'Ortho-disubstituted aromatic C-H oop', group: 'Aromatic C-H' },
    ],
  },
  benzaldehyde: {
    id: 'benzaldehyde',
    name: 'Benzaldehyde',
    formula: 'C6H5CHO',
    cas: '100-52-7',
    functionalGroups: ['Aldehyde C-H (Fermi doublet)', 'Aldehyde C=O', 'Aromatic C=C'],
    bands: [
      { wavenumber: 3064, absorbance: 0.34, fwhm: 24, assignment: 'Aromatic sp2 C-H stretch', group: 'sp2 C-H' },
      { wavenumber: 2820, absorbance: 0.42, fwhm: 26, assignment: 'Aldehyde C-H Fermi doublet (high)', group: 'Aldehyde C-H' },
      { wavenumber: 2738, absorbance: 0.44, fwhm: 24, assignment: 'Aldehyde C-H Fermi doublet (low)', group: 'Aldehyde C-H' },
      { wavenumber: 1702, absorbance: 0.96, fwhm: 20, assignment: 'Conjugated aldehyde C=O stretch', group: 'C=O (Aldehyde)' },
      { wavenumber: 1598, absorbance: 0.55, fwhm: 18, assignment: 'Aromatic C=C ring stretch', group: 'Aromatic C=C' },
      { wavenumber: 1455, absorbance: 0.38, fwhm: 18, assignment: 'Aromatic ring stretch', group: 'Aromatic C=C' },
      { wavenumber: 1310, absorbance: 0.46, fwhm: 20, assignment: 'Aldehyde C-H in-plane rock', group: 'Aldehyde C-H' },
      { wavenumber: 1204, absorbance: 0.62, fwhm: 20, assignment: 'Ar-C(=O) stretch', group: 'Skeletal' },
      { wavenumber: 745, absorbance: 0.72, fwhm: 18, assignment: 'Monosubstituted ring C-H oop', group: 'Aromatic C-H' },
      { wavenumber: 688, absorbance: 0.64, fwhm: 18, assignment: 'Monosubstituted ring puckering', group: 'Aromatic C-H' },
    ],
  },
  ethyl_acetate: {
    id: 'ethyl_acetate',
    name: 'Ethyl Acetate',
    formula: 'CH3COOCH2CH3',
    cas: '141-78-6',
    functionalGroups: ['Ester C=O', 'Ester C-O-C', 'Alkyl C-H'],
    bands: [
      { wavenumber: 2984, absorbance: 0.52, fwhm: 28, assignment: 'CH3/CH2 C-H stretch', group: 'sp3 C-H' },
      { wavenumber: 2940, absorbance: 0.34, fwhm: 26, assignment: 'CH2 symmetric C-H stretch', group: 'sp3 C-H' },
      { wavenumber: 1742, absorbance: 0.98, fwhm: 20, assignment: 'Ester C=O stretch', group: 'C=O (Ester)' },
      { wavenumber: 1448, absorbance: 0.36, fwhm: 22, assignment: 'CH2/CH3 bend', group: 'C-H bend' },
      { wavenumber: 1374, absorbance: 0.56, fwhm: 20, assignment: 'Acetyl CH3 symmetric bend', group: 'C-H bend' },
      { wavenumber: 1242, absorbance: 0.95, fwhm: 26, assignment: 'Ester C-O (acyl) asymmetric stretch', group: 'C-O (Ester)' },
      { wavenumber: 1048, absorbance: 0.74, fwhm: 24, assignment: 'Ester O-CH2 alkyl C-O stretch', group: 'C-O (Ester)' },
      { wavenumber: 848, absorbance: 0.28, fwhm: 20, assignment: 'C-C skeletal stretch', group: 'Skeletal' },
    ],
  },
  toluene: {
    id: 'toluene',
    name: 'Toluene',
    formula: 'C6H5CH3',
    cas: '108-88-3',
    functionalGroups: ['Aromatic C-H', 'Alkyl C-H', 'Aromatic C=C'],
    bands: [
      { wavenumber: 3062, absorbance: 0.44, fwhm: 24, assignment: 'Aromatic sp2 C-H stretch', group: 'sp2 C-H' },
      { wavenumber: 3028, absorbance: 0.48, fwhm: 22, assignment: 'Aromatic C-H stretch', group: 'sp2 C-H' },
      { wavenumber: 2920, absorbance: 0.46, fwhm: 26, assignment: 'Benzylic CH3 C-H stretch', group: 'sp3 C-H' },
      { wavenumber: 1605, absorbance: 0.42, fwhm: 18, assignment: 'Aromatic ring C=C stretch', group: 'Aromatic C=C' },
      { wavenumber: 1496, absorbance: 0.68, fwhm: 18, assignment: 'Aromatic ring C=C stretch', group: 'Aromatic C=C' },
      { wavenumber: 1460, absorbance: 0.36, fwhm: 20, assignment: 'CH3 antisymmetric bend', group: 'C-H bend' },
      { wavenumber: 1082, absorbance: 0.29, fwhm: 18, assignment: 'Aromatic C-H in-plane bend', group: 'Aromatic C-H' },
      { wavenumber: 728, absorbance: 0.92, fwhm: 18, assignment: 'Monosubstituted aromatic C-H oop', group: 'Aromatic C-H' },
      { wavenumber: 695, absorbance: 0.78, fwhm: 18, assignment: 'Aromatic ring bend (monosubstituted)', group: 'Aromatic C-H' },
    ],
  },
  caffeine: {
    id: 'caffeine',
    name: 'Caffeine',
    formula: 'C8H10N4O2',
    cas: '58-08-2',
    functionalGroups: ['Amide/Imide C=O', 'Imine C=N', 'Aromatic/Hetero C=C', 'N-CH3'],
    bands: [
      { wavenumber: 3112, absorbance: 0.32, fwhm: 24, assignment: 'Imidazole C8-H stretch', group: 'sp2 C-H' },
      { wavenumber: 2955, absorbance: 0.38, fwhm: 26, assignment: 'N-CH3 methyl C-H stretch', group: 'sp3 C-H' },
      { wavenumber: 1700, absorbance: 0.88, fwhm: 20, assignment: 'C6=O carbonyl stretch (in-phase)', group: 'C=O (Amide)' },
      { wavenumber: 1656, absorbance: 0.96, fwhm: 22, assignment: 'C2=O carbonyl / C=N conjugated stretch', group: 'C=O / C=N' },
      { wavenumber: 1548, absorbance: 0.62, fwhm: 20, assignment: 'Purine ring C=C / C=N stretch', group: 'C=N / C=C' },
      { wavenumber: 1482, absorbance: 0.48, fwhm: 20, assignment: 'N-CH3 antisymmetric bend', group: 'C-H bend' },
      { wavenumber: 1358, absorbance: 0.54, fwhm: 20, assignment: 'C-N stretch / CH3 umbrella', group: 'C-N' },
      { wavenumber: 1238, absorbance: 0.49, fwhm: 20, assignment: 'C-N ring vibration', group: 'C-N' },
      { wavenumber: 1024, absorbance: 0.42, fwhm: 20, assignment: 'N-CH3 rock', group: 'Skeletal' },
      { wavenumber: 745, absorbance: 0.58, fwhm: 18, assignment: 'Out-of-plane C=O / ring deformation', group: 'Fingerprint' },
    ],
  },
};

export interface FunctionalGroupRule {
  range: [number, number];
  group: string;
  description: string;
}

export const FUNCTIONAL_GROUP_RULES: FunctionalGroupRule[] = [
  { range: [3200, 3650], group: 'O-H / N-H', description: 'Alcohol/Phenol O-H (broad) or Amine/Amide N-H stretch' },
  { range: [3000, 3150], group: 'sp2 C-H', description: 'Aromatic or alkene =C-H stretch' },
  { range: [2840, 3000], group: 'sp3 C-H', description: 'Alkane -C-H stretch (CH3 / CH2)' },
  { range: [2680, 2840], group: 'Aldehyde C-H', description: 'Aldehyde C-H Fermi doublet (~2820 & ~2720 cm^-1)' },
  { range: [2100, 2260], group: 'C≡N / C≡C', description: 'Nitrile C≡N or alkyne C≡C triple-bond stretch' },
  { range: [1730, 1775], group: 'C=O (Ester/Anhydride)', description: 'Ester or strained carbonyl C=O stretch' },
  { range: [1680, 1730], group: 'C=O (Ketone/Acid/Aldehyde)', description: 'Carbonyl C=O stretch' },
  { range: [1630, 1680], group: 'C=O (Amide) / C=C', description: 'Amide I C=O or conjugated C=C/C=N stretch' },
  { range: [1450, 1620], group: 'Aromatic C=C', description: 'Aromatic ring skeletal C=C breathing/stretch' },
  { range: [1340, 1450], group: 'C-H / O-H bend', description: 'CH2/CH3 scissoring & umbrella deformation' },
  { range: [1000, 1320], group: 'C-O / C-N', description: 'Alcohol, ester, ether C-O or amine C-N stretch' },
  { range: [650, 920], group: 'Aromatic C-H oop', description: 'Out-of-plane C-H bending (substitution pattern)' },
];

export function assignFunctionalGroup(wavenumber: number): FunctionalGroupRule {
  for (const rule of FUNCTIONAL_GROUP_RULES) {
    if (wavenumber >= rule.range[0] && wavenumber <= rule.range[1]) {
      return rule;
    }
  }
  return {
    range: [400, 4000],
    group: 'Fingerprint / Skeletal',
    description: 'Skeletal C-C/C-X vibration in fingerprint region',
  };
}

export interface FtirSpectrumData {
  wavenumbers: number[]; // 4000 down to 400 cm^-1
  absorbance: number[];
  transmittance: number[]; // %T
  baseline: number[];
}

export function generateFtirSpectrum(
  compoundId: FtirCompoundId,
  options: {
    resolutionFactor?: number; // 0.6 .. 1.8 width scale
    noiseLevel?: number;
    baselineDrift?: number;
    seed?: number;
  } = {}
): FtirSpectrumData {
  const compound = FTIR_LIBRARY[compoundId];
  const resScale = clamp(options.resolutionFactor ?? 1.0, 0.5, 2.2);
  const noiseLevel = clamp(options.noiseLevel ?? 0.008, 0, 0.1);
  const drift = clamp(options.baselineDrift ?? 0.04, 0, 0.3);
  const rng = createRng(options.seed ?? 101);

  const wavenumbers = linspace(4000, 400, 901); // 4 cm^-1 step
  const absorbance = new Array<number>(wavenumbers.length);
  const transmittance = new Array<number>(wavenumbers.length);
  const baseline = new Array<number>(wavenumbers.length);

  for (let i = 0; i < wavenumbers.length; i++) {
    const wn = wavenumbers[i];
    const t = (4000 - wn) / 3600;
    const base = drift * (0.35 + 0.65 * t * t);
    let abs = base;
    for (const band of compound.bands) {
      abs += band.absorbance * lorentzian(wn, band.wavenumber, band.fwhm * resScale);
    }
    abs += noiseLevel * gaussianRandom(rng);
    abs = clamp(abs, 0, 2.2);
    baseline[i] = base;
    absorbance[i] = abs;
    transmittance[i] = clamp(100 * Math.pow(10, -abs), 0.5, 100);
  }

  return { wavenumbers, absorbance, transmittance, baseline };
}

export interface FtirPeakAssignment {
  wavenumber: number;
  absorbance: number;
  transmittance: number;
  prominence: number;
  assignedGroup: string;
  description: string;
  libraryMatch?: string;
}

export function analyzeFtirSpectrum(
  wavenumbers: readonly number[],
  absorbance: readonly number[],
  options: { applyBaselineCorrection?: boolean; minProminence?: number; compoundHint?: FtirCompoundId } = {}
): {
  correctedAbsorbance: number[];
  peaks: FtirPeakAssignment[];
} {
  const baseline = options.applyBaselineCorrection
    ? estimateBaseline(absorbance, 28)
    : absorbance.map(() => 0);
  const corrected = absorbance.map((v, i) => Math.max(0, v - baseline[i]));
  const rawPeaks = findPeaks(wavenumbers, corrected, {
    minProminence: options.minProminence ?? 0.1,
    minDistancePts: 6,
    maxPeaks: 18,
  });

  const hintBands = options.compoundHint ? FTIR_LIBRARY[options.compoundHint].bands : [];
  const peaks: FtirPeakAssignment[] = rawPeaks.map((pk) => {
    const rule = assignFunctionalGroup(pk.x);
    let bestBand: FtirBand | undefined;
    let bestDist = 45;
    for (const b of hintBands) {
      const d = Math.abs(b.wavenumber - pk.x);
      if (d < bestDist) {
        bestDist = d;
        bestBand = b;
      }
    }
    return {
      wavenumber: pk.x,
      absorbance: pk.y,
      transmittance: clamp(100 * Math.pow(10, -pk.y), 0.5, 100),
      prominence: pk.prominence,
      assignedGroup: bestBand ? bestBand.group : rule.group,
      description: bestBand ? bestBand.assignment : rule.description,
      libraryMatch: bestBand ? `${bestBand.wavenumber} cm^-1` : undefined,
    };
  });

  return { correctedAbsorbance: corrected, peaks };
}

export interface FtirComparisonScore {
  compoundId: FtirCompoundId;
  name: string;
  formula: string;
  cosineSimilarity: number;
  pearsonR: number;
}

export function rankFtirLibraryMatches(
  queryWavenumbers: readonly number[],
  queryAbsorbance: readonly number[]
): FtirComparisonScore[] {
  const refGrid = linspace(4000, 400, 451);
  const qInterp = interpolateSeries(queryWavenumbers, queryAbsorbance, refGrid);

  const scores: FtirComparisonScore[] = (Object.keys(FTIR_LIBRARY) as FtirCompoundId[]).map((id) => {
    const comp = FTIR_LIBRARY[id];
    const lib = generateFtirSpectrum(id, { noiseLevel: 0, baselineDrift: 0 });
    const lInterp = interpolateSeries(lib.wavenumbers, lib.absorbance, refGrid);
    return {
      compoundId: id,
      name: comp.name,
      formula: comp.formula,
      cosineSimilarity: cosineSimilarity(qInterp, lInterp),
      pearsonR: pearsonCorrelation(qInterp, lInterp),
    };
  });

  return scores.sort((a, b) => b.cosineSimilarity - a.cosineSimilarity);
}
