import React, { useState } from 'react';
import Header from './components/Header';
import OKRInput from './components/OKRInput';
import ValidationProgress from './components/ValidationProgress';
import ValidationResults from './components/ValidationResults';
import { validateOKR, ValidationResponse, ValidationStage } from './services/api';

type AppState = 'idle' | 'validating' | 'complete' | 'error';

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>('idle');
  const [currentStage, setCurrentStage] = useState<ValidationStage>('idle');
  const [result, setResult] = useState<ValidationResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleValidate = async (okrText: string) => {
    setAppState('validating');
    setError(null);
    setResult(null);
    
    try {
      const response = await validateOKR(okrText, (stage) => {
        setCurrentStage(stage);
      });
      
      if (response.status === 'success') {
        setResult(response);
        setAppState('complete');
      } else {
        setError(response.error || 'Validation failed');
        setAppState('error');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred');
      setAppState('error');
    }
  };

  const handleReset = () => {
    setAppState('idle');
    setCurrentStage('idle');
    setResult(null);
    setError(null);
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f0f4f8' }}>
      <Header />
      
      <main style={{ 
        maxWidth: '800px', 
        margin: '0 auto', 
        padding: '48px 24px'
      }}>
        {/* Hero Section */}
        {appState === 'idle' && (
          <div style={{ textAlign: 'center', marginBottom: '48px' }} className="animate-fade-in">
            <h1 style={{ 
              fontSize: '2.75rem', 
              fontWeight: 700, 
              color: '#1f2937', 
              marginBottom: '16px',
              lineHeight: 1.2
            }}>
              Validate Your <span className="gradient-text">OKRs</span>
            </h1>
            <p style={{ 
              fontSize: '1.125rem', 
              color: '#6b7280', 
              maxWidth: '520px', 
              margin: '0 auto',
              lineHeight: 1.7
            }}>
              Get instant feedback on your Objectives and Key Results. 
              Our AI-powered validator checks against Coop Bank's OKR best practices.
            </p>
          </div>
        )}

        {/* Input Section */}
        {appState === 'idle' && (
          <OKRInput onValidate={handleValidate} />
        )}

        {/* Progress Section */}
        {appState === 'validating' && (
          <ValidationProgress currentStage={currentStage} />
        )}

        {/* Results Section */}
        {appState === 'complete' && result && (
          <ValidationResults result={result} onReset={handleReset} />
        )}

        {/* Error Section */}
        {appState === 'error' && (
          <div className="animate-fade-in">
            <div style={{
              backgroundColor: '#fef2f2',
              border: '1px solid #fecaca',
              borderRadius: '24px',
              padding: '48px',
              textAlign: 'center'
            }}>
              <div style={{
                width: '80px',
                height: '80px',
                margin: '0 auto 24px',
                backgroundColor: '#fee2e2',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <svg style={{ width: '40px', height: '40px', color: '#ef4444' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </div>
              <h3 style={{ fontSize: '1.5rem', fontWeight: 600, color: '#991b1b', marginBottom: '12px' }}>
                Something went wrong
              </h3>
              <p style={{ color: '#dc2626', marginBottom: '32px', maxWidth: '400px', margin: '0 auto 32px' }}>
                {error}
              </p>
              <button
                onClick={handleReset}
                style={{
                  padding: '12px 32px',
                  backgroundColor: '#ef4444',
                  color: 'white',
                  borderRadius: '12px',
                  fontWeight: 500,
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '1rem'
                }}
              >
                Try Again
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer style={{ 
        padding: '40px 24px', 
        textAlign: 'center', 
        color: '#9ca3af', 
        fontSize: '0.875rem',
        borderTop: '1px solid #e5e7eb',
        marginTop: '40px'
      }}>
        <p>Powered by Coop Bank AI • Governance-grade OKR validation</p>
      </footer>
    </div>
  );
};

export default App;
