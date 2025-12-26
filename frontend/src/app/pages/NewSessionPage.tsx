import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createSession } from '../services/sessionApi';
import { ValidationStage, STAGE_INFO } from '../services/api';

const EXAMPLE_OKR = `Objective: Become the most trusted digital bank in Ethiopia

KR1: Increase NPS from 45 to 70 by end of Q4
KR2: Reduce customer complaints by 30% by Q3
KR3: Launch mobile banking app with 4.5+ rating by Q2`;

const NewSessionPage: React.FC = () => {
  const navigate = useNavigate();
  const [okrText, setOkrText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [currentStage, setCurrentStage] = useState<ValidationStage>('idle');
  const [error, setError] = useState<string | null>(null);

  const stages: ValidationStage[] = [
    'parsing',
    'classifying',
    'validating_objectives',
    'validating_results',
    'checking_relationships',
    'generating_report'
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!okrText.trim() || okrText.length < 20) return;

    setIsSubmitting(true);
    setError(null);

    // Simulate stage progression
    let stageIndex = 0;
    const interval = setInterval(() => {
      if (stageIndex < stages.length) {
        setCurrentStage(stages[stageIndex]);
        stageIndex++;
      }
    }, 6000);

    try {
      const session = await createSession(okrText);
      clearInterval(interval);
      navigate(`/session/${session.id}`);
    } catch (err) {
      clearInterval(interval);
      setError(err instanceof Error ? err.message : 'Failed to create session');
      setIsSubmitting(false);
      setCurrentStage('idle');
    }
  };

  const currentStageIndex = stages.indexOf(currentStage);
  const progressPercent = currentStage === 'idle' ? 0 : 
                          ((currentStageIndex + 1) / stages.length) * 100;

  return (
    <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #f8fafc 0%, #f0f9ff 100%)' }}>
      {/* Header */}
      <header style={{ 
        background: 'white', 
        borderBottom: '1px solid #e5e7eb',
        padding: '16px 24px'
      }}>
        <div style={{ maxWidth: '900px', margin: '0 auto', display: 'flex', alignItems: 'center', gap: '16px' }}>
          <button
            onClick={() => navigate('/')}
            style={{
              width: '40px', height: '40px',
              borderRadius: '10px',
              border: '1px solid #e5e7eb',
              background: 'white',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <svg style={{ width: '20px', height: '20px' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <div>
            <h1 style={{ fontWeight: 700, color: '#1f2937', fontSize: '1.125rem' }}>New OKR Session</h1>
            <p style={{ fontSize: '0.875rem', color: '#6b7280' }}>Create and validate your OKR</p>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: '900px', margin: '0 auto', padding: '32px 24px' }}>
        {!isSubmitting ? (
          <>
            {/* Hero */}
            <div style={{ textAlign: 'center', marginBottom: '32px' }}>
              <h2 style={{ fontSize: '2rem', fontWeight: 700, color: '#1f2937', marginBottom: '12px' }}>
                Validate Your <span style={{ color: '#00adef' }}>OKRs</span>
              </h2>
              <p style={{ color: '#6b7280', maxWidth: '500px', margin: '0 auto' }}>
                Get instant AI-powered feedback on your Objectives and Key Results
              </p>
            </div>

            {/* Error */}
            {error && (
              <div style={{
                background: '#fef2f2',
                border: '1px solid #fecaca',
                borderRadius: '12px',
                padding: '16px',
                marginBottom: '24px',
                color: '#dc2626'
              }}>
                {error}
              </div>
            )}

            {/* Input Form */}
            <form onSubmit={handleSubmit}>
              <div style={{
                background: 'white',
                borderRadius: '24px',
                padding: '32px',
                boxShadow: '0 4px 20px rgba(0,0,0,0.08)'
              }}>
                <label style={{ 
                  display: 'block', 
                  fontWeight: 600, 
                  color: '#1f2937', 
                  marginBottom: '12px' 
                }}>
                  Enter your Objective and Key Results
                </label>
                <textarea
                  value={okrText}
                  onChange={(e) => setOkrText(e.target.value)}
                  placeholder="Objective: [Your objective here]&#10;&#10;KR1: [First key result]&#10;KR2: [Second key result]&#10;KR3: [Third key result]"
                  style={{
                    width: '100%',
                    height: '200px',
                    padding: '16px',
                    borderRadius: '16px',
                    border: '1px solid #e5e7eb',
                    fontSize: '1rem',
                    resize: 'none',
                    outline: 'none'
                  }}
                />
                
                <div style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between', 
                  alignItems: 'center',
                  marginTop: '16px' 
                }}>
                  <button
                    type="button"
                    onClick={() => setOkrText(EXAMPLE_OKR)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#00adef',
                      fontWeight: 500,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    <svg style={{ width: '18px', height: '18px' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                    Use example
                  </button>
                  <span style={{ 
                    fontSize: '0.875rem', 
                    color: okrText.length >= 20 ? '#10b981' : '#9ca3af' 
                  }}>
                    {okrText.length} characters
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={okrText.length < 20}
                  style={{
                    width: '100%',
                    marginTop: '24px',
                    padding: '16px',
                    borderRadius: '16px',
                    border: 'none',
                    background: okrText.length >= 20 
                      ? 'linear-gradient(135deg, #00adef 0%, #0095d0 100%)'
                      : '#e5e7eb',
                    color: okrText.length >= 20 ? 'white' : '#9ca3af',
                    fontSize: '1.125rem',
                    fontWeight: 600,
                    cursor: okrText.length >= 20 ? 'pointer' : 'not-allowed',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '10px'
                  }}
                >
                  <svg style={{ width: '22px', height: '22px' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Validate My OKRs
                </button>
              </div>
            </form>

            {/* Tips */}
            <div style={{ 
              display: 'grid', 
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', 
              gap: '16px',
              marginTop: '32px' 
            }}>
              {[
                { icon: '🎯', title: 'Clear Objective', desc: 'Describe what you want to achieve' },
                { icon: '📊', title: 'Measurable KRs', desc: 'Include numbers and percentages' },
                { icon: '⏰', title: 'Time-bound', desc: 'Set clear deadlines' }
              ].map(tip => (
                <div key={tip.title} style={{
                  background: 'white',
                  borderRadius: '16px',
                  padding: '20px',
                  border: '1px solid #f0f0f0'
                }}>
                  <div style={{ fontSize: '28px', marginBottom: '8px' }}>{tip.icon}</div>
                  <h4 style={{ fontWeight: 600, color: '#1f2937', marginBottom: '4px' }}>{tip.title}</h4>
                  <p style={{ fontSize: '0.875rem', color: '#6b7280' }}>{tip.desc}</p>
                </div>
              ))}
            </div>
          </>
        ) : (
          /* Progress View */
          <div style={{
            background: 'white',
            borderRadius: '24px',
            padding: '48px 32px',
            boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
            textAlign: 'center'
          }}>
            {/* Spinner */}
            <div style={{
              width: '80px', height: '80px',
              margin: '0 auto 24px',
              position: 'relative'
            }}>
              <div style={{
                position: 'absolute',
                inset: 0,
                border: '4px solid #e5e7eb',
                borderRadius: '50%'
              }} />
              <div style={{
                position: 'absolute',
                inset: 0,
                border: '4px solid #00adef',
                borderTop: '4px solid transparent',
                borderRadius: '50%',
                animation: 'spin 1s linear infinite'
              }} />
              <div style={{
                position: 'absolute',
                inset: '8px',
                background: 'linear-gradient(135deg, #00adef 0%, #0095d0 100%)',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <svg style={{ width: '32px', height: '32px', color: 'white' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                </svg>
              </div>
            </div>

            <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#1f2937', marginBottom: '8px' }}>
              Analyzing Your OKRs
            </h2>
            <p style={{ color: '#6b7280', marginBottom: '32px' }}>
              Our AI is carefully reviewing your objectives and key results
            </p>

            {/* Progress Bar */}
            <div style={{ marginBottom: '32px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ fontSize: '0.875rem', fontWeight: 500, color: '#6b7280' }}>Progress</span>
                <span style={{ fontSize: '0.875rem', fontWeight: 600, color: '#00adef' }}>
                  {Math.round(progressPercent)}%
                </span>
              </div>
              <div style={{ height: '8px', background: '#e5e7eb', borderRadius: '4px', overflow: 'hidden' }}>
                <div style={{
                  height: '100%',
                  width: `${progressPercent}%`,
                  background: 'linear-gradient(90deg, #00adef, #ff8c00)',
                  borderRadius: '4px',
                  transition: 'width 0.5s ease-out'
                }} />
              </div>
            </div>

            {/* Stages */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {stages.map((stage, index) => {
                const info = STAGE_INFO[stage];
                const isActive = currentStage === stage;
                const isComplete = currentStageIndex > index;
                
                return (
                  <div key={stage} style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    padding: '12px 16px',
                    borderRadius: '12px',
                    background: isActive ? 'rgba(0, 173, 239, 0.1)' : isComplete ? '#f0fdf4' : '#f9fafb',
                    border: isActive ? '2px solid #00adef' : '1px solid transparent'
                  }}>
                    <div style={{
                      width: '32px', height: '32px',
                      borderRadius: '50%',
                      background: isComplete ? '#10b981' : isActive ? '#00adef' : '#e5e7eb',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      {isComplete ? (
                        <svg style={{ width: '16px', height: '16px', color: 'white' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      ) : isActive ? (
                        <div style={{
                          width: '16px', height: '16px',
                          border: '2px solid white',
                          borderTop: '2px solid transparent',
                          borderRadius: '50%',
                          animation: 'spin 1s linear infinite'
                        }} />
                      ) : (
                        <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#9ca3af' }}>
                          {index + 1}
                        </span>
                      )}
                    </div>
                    <div style={{ flex: 1, textAlign: 'left' }}>
                      <h4 style={{ 
                        fontWeight: 600, 
                        color: isActive ? '#00adef' : isComplete ? '#10b981' : '#9ca3af',
                        fontSize: '0.9rem'
                      }}>
                        {info.title}
                      </h4>
                      <p style={{ fontSize: '0.8rem', color: '#6b7280' }}>{info.description}</p>
                    </div>
                    <span style={{ fontSize: '1.25rem' }}>{info.icon}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default NewSessionPage;

