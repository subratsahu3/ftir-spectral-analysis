import { useState } from 'react';
import { FlaskConical } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FtirPanel } from './components/FtirPanel';

export function App() {
  const [resetCounter, setResetCounter] = useState(0);

  return (
    <ErrorBoundary moduleName="FTIR Spectral Analysis of Organic Compounds" onReset={() => setResetCounter((c) => c + 1)}>
      <div className="app-shell">
        <header className="app-header">
          <div className="header-inner">
            <div className="brand">
              <div className="brand-icon">
                <FlaskConical size={21} />
              </div>
              <div>
                <h1 className="brand-title">FTIR Spectral Analysis of Organic Compounds</h1>
                <p className="brand-subtitle">Functional group identification, baseline correction & library matching (4000–400 cm⁻¹)</p>
              </div>
            </div>
            <div className="status-pill" title="100% client-side offline-ready workbench">
              <span className="status-dot" />
              24/7 OFFLINE READY
            </div>
          </div>
        </header>

        <main className="main-content">
          <ErrorBoundary
            key={resetCounter}
            moduleName="FTIR Spectral Analysis of Organic Compounds"
            onReset={() => setResetCounter((c) => c + 1)}
          >
            <FtirPanel />
          </ErrorBoundary>
        </main>

        <footer className="app-footer">
          FTIR Spectral Analysis of Organic Compounds · Deployed on GitHub Pages · 100% Client-Side Numerical &amp; Analytical Workbench
        </footer>
      </div>
    </ErrorBoundary>
  );
}

export default App;
