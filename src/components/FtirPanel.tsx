import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Download, FlaskConical, Search, Upload } from 'lucide-react';
import {
  analyzeFtirSpectrum,
  FTIR_LIBRARY,
  generateFtirSpectrum,
  rankFtirLibraryMatches,
  type FtirCompoundId,
} from '../chem/ftir';
import { clamp } from '../chem/mathUtils';
import { downloadTextFile, parseTwoColumnCsv } from '../utils/ioUtils';
import { ScientificPlot } from './ScientificPlot';

export function FtirPanel() {
  const [primaryId, setPrimaryId] = useState<FtirCompoundId>('aspirin');
  const [compareId, setCompareId] = useState<FtirCompoundId | 'none'>('acetic_acid');
  const [yMode, setYMode] = useState<'absorbance' | 'transmittance'>('transmittance');
  const [baselineCorrect, setBaselineCorrect] = useState(true);
  const [resolutionFactor, setResolutionFactor] = useState(1.0);
  const [noiseLevel, setNoiseLevel] = useState(0.008);
  const [minProminence, setMinProminence] = useState(0.12);
  const [customSpectrum, setCustomSpectrum] = useState<{
    name: string;
    wavenumbers: number[];
    absorbance: number[];
  } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const primarySpec = useMemo(() => {
    if (customSpectrum) {
      return {
        wavenumbers: customSpectrum.wavenumbers,
        absorbance: customSpectrum.absorbance,
        transmittance: customSpectrum.absorbance.map((a) => clamp(100 * Math.pow(10, -a), 0.5, 100)),
      };
    }
    return generateFtirSpectrum(primaryId, { resolutionFactor, noiseLevel, baselineDrift: 0.05 });
  }, [customSpectrum, primaryId, resolutionFactor, noiseLevel]);

  const compareSpec = useMemo(() => {
    if (compareId === 'none') return null;
    return generateFtirSpectrum(compareId, { resolutionFactor: 1.0, noiseLevel: 0.003, baselineDrift: 0 });
  }, [compareId]);

  const analysis = useMemo(
    () =>
      analyzeFtirSpectrum(primarySpec.wavenumbers, primarySpec.absorbance, {
        applyBaselineCorrection: baselineCorrect,
        minProminence,
        compoundHint: customSpectrum ? undefined : primaryId,
      }),
    [primarySpec, baselineCorrect, minProminence, customSpectrum, primaryId]
  );

  const libraryMatches = useMemo(
    () => rankFtirLibraryMatches(primarySpec.wavenumbers, analysis.correctedAbsorbance),
    [primarySpec.wavenumbers, analysis.correctedAbsorbance]
  );

  const handleUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseTwoColumnCsv(String(reader.result ?? ''));
      if (parsed.x.length >= 15) {
        // Convert %T to absorbance if values look like 1..100
        const maxY = Math.max(...parsed.y);
        const abs =
          maxY > 5
            ? parsed.y.map((t) => clamp(-Math.log10(clamp(t, 0.5, 100) / 100), 0, 2.5))
            : parsed.y;
        setCustomSpectrum({ name: file.name, wavenumbers: parsed.x, absorbance: abs });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const activeName = customSpectrum ? customSpectrum.name : `${FTIR_LIBRARY[primaryId].name} (${FTIR_LIBRARY[primaryId].formula})`;

  const plotSeries = [
    {
      label: activeName,
      x: primarySpec.wavenumbers,
      y:
        yMode === 'absorbance'
          ? analysis.correctedAbsorbance
          : analysis.correctedAbsorbance.map((a) => clamp(100 * Math.pow(10, -a), 0.5, 100)),
      color: '#38bdf8',
      lineWidth: 1.9,
    },
    ...(compareSpec
      ? [
          {
            label: `Compare: ${FTIR_LIBRARY[compareId as FtirCompoundId].name}`,
            x: compareSpec.wavenumbers,
            y:
              yMode === 'absorbance'
                ? compareSpec.absorbance
                : compareSpec.transmittance,
            color: '#fbbf24',
            lineWidth: 1.4,
            dashed: true,
          },
        ]
      : []),
  ];

  const peakMarkers = analysis.peaks.map((pk) => ({
    x: pk.wavenumber,
    y: yMode === 'absorbance' ? pk.absorbance : pk.transmittance,
    label: `${Math.round(pk.wavenumber)}`,
    color: '#34d399',
  }));

  return (
    <div className="module-grid">
      <aside className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">
              <FlaskConical size={17} />
              1. FTIR Spectral Analysis
            </h2>
            <p className="panel-subtitle">Functional group assignment &amp; library matching</p>
          </div>
        </div>

        <div className="control-group">
          <div className="control-label">
            <span>Primary Compound</span>
            {customSpectrum && (
              <button type="button" className="btn btn-sm btn-rose" onClick={() => setCustomSpectrum(null)}>
                Clear CSV
              </button>
            )}
          </div>
          <select
            value={primaryId}
            disabled={!!customSpectrum}
            onChange={(e) => setPrimaryId(e.target.value as FtirCompoundId)}
          >
            {(Object.keys(FTIR_LIBRARY) as FtirCompoundId[]).map((id) => (
              <option key={id} value={id}>
                {FTIR_LIBRARY[id].name} ({FTIR_LIBRARY[id].formula})
              </option>
            ))}
          </select>
        </div>

        <div className="control-group">
          <div className="control-label">
            <span>Overlay Comparison Spectrum</span>
          </div>
          <select
            value={compareId}
            onChange={(e) => setCompareId(e.target.value as FtirCompoundId | 'none')}
          >
            <option value="none">None (Single Spectrum)</option>
            {(Object.keys(FTIR_LIBRARY) as FtirCompoundId[]).map((id) => (
              <option key={id} value={id}>
                {FTIR_LIBRARY[id].name} ({FTIR_LIBRARY[id].formula})
              </option>
            ))}
          </select>
        </div>

        <div className="control-group">
          <div className="control-label">
            <span>Display Mode</span>
          </div>
          <div className="segmented">
            <button
              type="button"
              className={yMode === 'transmittance' ? 'active' : ''}
              onClick={() => setYMode('transmittance')}
            >
              % Transmittance
            </button>
            <button
              type="button"
              className={yMode === 'absorbance' ? 'active' : ''}
              onClick={() => setYMode('absorbance')}
            >
              Absorbance
            </button>
          </div>
        </div>

        <div className="toggle-row">
          <span>Baseline Drift Correction</span>
          <input
            type="checkbox"
            checked={baselineCorrect}
            onChange={(e) => setBaselineCorrect(e.target.checked)}
          />
        </div>

        <div className="control-group">
          <div className="control-label">
            <span>Peak Prominence Threshold</span>
            <span className="control-value">{minProminence.toFixed(2)} AU</span>
          </div>
          <input
            type="range"
            min={0.04}
            max={0.45}
            step={0.02}
            value={minProminence}
            onChange={(e) => setMinProminence(Number(e.target.value))}
          />
        </div>

        <div className="control-group">
          <div className="control-label">
            <span>Instrument Resolution Factor</span>
            <span className="control-value">{resolutionFactor.toFixed(2)}x</span>
          </div>
          <input
            type="range"
            min={0.6}
            max={1.8}
            step={0.1}
            value={resolutionFactor}
            onChange={(e) => setResolutionFactor(Number(e.target.value))}
          />
        </div>

        <div className="control-group">
          <div className="control-label">
            <span>Detector Noise</span>
            <span className="control-value">{noiseLevel.toFixed(3)} AU</span>
          </div>
          <input
            type="range"
            min={0}
            max={0.04}
            step={0.002}
            value={noiseLevel}
            onChange={(e) => setNoiseLevel(Number(e.target.value))}
          />
        </div>

        <hr className="divider" />
        <div className="btn-row">
          <input ref={fileRef} type="file" accept=".csv,.txt,.tsv" className="hidden-input" onChange={handleUpload} />
          <button type="button" className="btn btn-primary" onClick={() => fileRef.current?.click()}>
            <Upload size={14} />
            Import CSV
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              const rows = ['wavenumber_cm1,absorbance,transmittance_pct'];
              for (let i = 0; i < primarySpec.wavenumbers.length; i++) {
                rows.push(
                  `${primarySpec.wavenumbers[i].toFixed(1)},${analysis.correctedAbsorbance[i].toFixed(5)},${primarySpec.transmittance[i].toFixed(3)}`
                );
              }
              downloadTextFile(`ftir_${primaryId}.csv`, rows.join('\n'));
            }}
          >
            <Download size={14} />
            Export CSV
          </button>
        </div>
      </aside>

      <div className="canvas-stack">
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">Active Sample</div>
            <div className="kpi-value" style={{ fontSize: '0.92rem' }}>{activeName}</div>
            <div className="kpi-sub">
              {customSpectrum ? 'Custom upload' : `CAS ${FTIR_LIBRARY[primaryId].cas}`}
            </div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Detected Peaks</div>
            <div className="kpi-value">{analysis.peaks.length}</div>
            <div className="kpi-sub">4000 – 400 cm⁻¹ MIR</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Top Library Match</div>
            <div className="kpi-value" style={{ color: 'var(--accent-emerald)' }}>
              {libraryMatches[0]?.name ?? '—'}
            </div>
            <div className="kpi-sub">
              Cosine r = {(libraryMatches[0]?.cosineSimilarity ?? 0).toFixed(4)}
            </div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Functional Groups</div>
            <div className="kpi-value" style={{ fontSize: '0.82rem' }}>
              {customSpectrum
                ? `${new Set(analysis.peaks.map((p) => p.assignedGroup)).size} groups identified`
                : FTIR_LIBRARY[primaryId].functionalGroups.join(', ')}
            </div>
          </div>
        </div>

        <ScientificPlot
          title="Mid-Infrared (FTIR) Spectrum"
          subtitle="Standard IUPAC reversed wavenumber axis (4000 → 400 cm⁻¹) with automated functional-group peak markers"
          xLabel="Wavenumber (cm⁻¹)"
          yLabel={yMode === 'absorbance' ? 'Absorbance (AU)' : 'Transmittance (%T)'}
          series={plotSeries}
          markers={peakMarkers}
          regions={[
            { xStart: 4000, xEnd: 2500, color: 'rgba(56, 189, 248, 0.04)', label: 'X-H Stretch' },
            { xStart: 1850, xEnd: 1500, color: 'rgba(251, 191, 36, 0.04)', label: 'C=O / C=C' },
            { xStart: 1400, xEnd: 400, color: 'rgba(167, 139, 250, 0.04)', label: 'Fingerprint Region' },
          ]}
          reverseX
          xMin={400}
          xMax={4000}
          exportFilename={`ftir_${primaryId}.png`}
        />

        <div className="two-col">
          <div className="panel">
            <div className="panel-header">
              <h3 className="panel-title">Identified Peaks &amp; Functional Groups</h3>
            </div>
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>cm⁻¹</th>
                    <th>Abs / %T</th>
                    <th>Group</th>
                    <th>Assignment</th>
                  </tr>
                </thead>
                <tbody>
                  {analysis.peaks.map((pk, i) => (
                    <tr key={i}>
                      <td>{pk.wavenumber.toFixed(1)}</td>
                      <td>
                        {pk.absorbance.toFixed(2)} / {pk.transmittance.toFixed(0)}%
                      </td>
                      <td>
                        <span className="badge badge-info">{pk.assignedGroup}</span>
                      </td>
                      <td style={{ fontFamily: 'var(--font-sans)' }}>{pk.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <h3 className="panel-title">
                <Search size={15} />
                Spectral Library Similarity Ranking
              </h3>
            </div>
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th>Compound</th>
                    <th>Cosine Sim</th>
                    <th>Pearson r</th>
                  </tr>
                </thead>
                <tbody>
                  {libraryMatches.map((m, idx) => (
                    <tr key={m.compoundId} className={idx === 0 ? 'selected-row' : ''}>
                      <td>#{idx + 1}</td>
                      <td>
                        {m.name} ({m.formula})
                      </td>
                      <td>{m.cosineSimilarity.toFixed(4)}</td>
                      <td>{m.pearsonR.toFixed(4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
