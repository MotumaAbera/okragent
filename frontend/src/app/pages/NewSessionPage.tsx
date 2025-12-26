import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createSession } from '../services/sessionApi';
import ValidationProgress, { ValidationStage } from '../components/ValidationProgress';

const EXAMPLE_OKR = `Objective: Become the most trusted digital bank in Ethiopia

KR1: Increase NPS from 45 to 70 by end of Q4
KR2: Reduce customer complaints by 30% by Q3
KR3: Launch mobile banking app with 4.5+ rating by Q2`;

const VALIDATION_STAGES: ValidationStage[] = [
  'parsing',
  'classifying',
  'validating_objectives',
  'validating_results',
  'checking_relationships',
  'generating_report',
];

const NewSessionPage: React.FC = () => {
  const navigate = useNavigate();
  const [okrText, setOkrText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [currentStage, setCurrentStage] = useState<ValidationStage>('idle');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!okrText.trim() || okrText.length < 20) return;

    setIsSubmitting(true);
    setError(null);
    setCurrentStage('parsing');

    // Simulate stage progression
    let stageIndex = 0;
    const interval = setInterval(() => {
      if (stageIndex < VALIDATION_STAGES.length - 1) {
        stageIndex++;
        setCurrentStage(VALIDATION_STAGES[stageIndex]);
      }
    }, 5000);

    try {
      const session = await createSession(okrText);
      clearInterval(interval);
      setCurrentStage('complete');
      
      // Short delay to show completion
      await new Promise(resolve => setTimeout(resolve, 500));
      
      navigate(`/session/${session.id}`);
    } catch (err) {
      clearInterval(interval);
      setError(err instanceof Error ? err.message : 'Failed to create session');
      setIsSubmitting(false);
      setCurrentStage('idle');
    }
  };

  return (
    <div style={{ minHeight: '100vh', padding: '32px' }}>
      {!isSubmitting ? (
        <>
          {/* Hero */}
          <div style={{ textAlign: 'center', marginBottom: '40px' }}>
            <h1 style={{ 
              fontSize: '2.25rem', 
              fontWeight: 800, 
              color: '#1f2937', 
              marginBottom: '12px',
              letterSpacing: '-0.02em'
            }}>
              Validate Your <span style={{ color: '#00adef' }}>OKRs</span>
            </h1>
            <p style={{ color: '#6b7280', maxWidth: '500px', margin: '0 auto', fontSize: '1.1rem' }}>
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
              maxWidth: '700px',
              margin: '0 auto 24px',
              color: '#dc2626',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
            }}>
              <svg style={{ width: '20px', height: '20px', flexShrink: 0 }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span style={{ flex: 1 }}>{error}</span>
              <button onClick={() => setError(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#dc2626' }}>
                <svg style={{ width: '16px', height: '16px' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          )}

          {/* Input Form */}
          <form onSubmit={handleSubmit} style={{ maxWidth: '700px', margin: '0 auto' }}>
            <div style={{
              background: 'white',
              borderRadius: '24px',
              padding: '32px',
              boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
            }}>
              <label style={{ 
                display: 'block', 
                fontWeight: 600, 
                color: '#1f2937', 
                marginBottom: '12px',
                fontSize: '1rem',
              }}>
                Enter your Objective and Key Results
              </label>
              <textarea
                value={okrText}
                onChange={(e) => setOkrText(e.target.value)}
                placeholder="Objective: [Your objective here]&#10;&#10;KR1: [First key result]&#10;KR2: [Second key result]&#10;KR3: [Third key result]"
                style={{
                  width: '100%',
                  height: '220px',
                  padding: '18px',
                  borderRadius: '16px',
                  border: '2px solid #e5e7eb',
                  fontSize: '1rem',
                  resize: 'none',
                  outline: 'none',
                  lineHeight: 1.6,
                  transition: 'border-color 0.2s',
                }}
                onFocus={(e) => e.currentTarget.style.borderColor = '#00adef'}
                onBlur={(e) => e.currentTarget.style.borderColor = '#e5e7eb'}
              />
              
              <div style={{ 
                display: 'flex', 
                justifyContent: 'space-between', 
                alignItems: 'center',
                marginTop: '16px',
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
                    gap: '6px',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    transition: 'background 0.2s',
                  }}
                  onMouseOver={(e) => e.currentTarget.style.background = 'rgba(0, 173, 239, 0.1)'}
                  onMouseOut={(e) => e.currentTarget.style.background = 'none'}
                >
                  <svg style={{ width: '18px', height: '18px' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  Use example
                </button>
                <span style={{ 
                  fontSize: '0.875rem', 
                  color: okrText.length >= 20 ? '#10b981' : '#9ca3af',
                  fontWeight: 500,
                }}>
                  {okrText.length} characters {okrText.length < 20 && okrText.length > 0 && '(min 20)'}
                </span>
              </div>

              <button
                type="submit"
                disabled={okrText.length < 20}
                style={{
                  width: '100%',
                  marginTop: '24px',
                  padding: '18px',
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
                  gap: '10px',
                  boxShadow: okrText.length >= 20 ? '0 4px 14px rgba(0, 173, 239, 0.3)' : 'none',
                  transition: 'transform 0.2s, box-shadow 0.2s',
                }}
                onMouseOver={(e) => {
                  if (okrText.length >= 20) {
                    e.currentTarget.style.transform = 'translateY(-2px)';
                    e.currentTarget.style.boxShadow = '0 6px 20px rgba(0, 173, 239, 0.4)';
                  }
                }}
                onMouseOut={(e) => {
                  e.currentTarget.style.transform = 'translateY(0)';
                  if (okrText.length >= 20) {
                    e.currentTarget.style.boxShadow = '0 4px 14px rgba(0, 173, 239, 0.3)';
                  }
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
            marginTop: '40px',
            maxWidth: '700px',
            margin: '40px auto 0',
          }}>
            {[
              { icon: '🎯', title: 'Clear Objective', desc: 'Describe what you want to achieve' },
              { icon: '📊', title: 'Measurable KRs', desc: 'Include numbers and percentages' },
              { icon: '⏰', title: 'Time-bound', desc: 'Set clear deadlines' },
            ].map(tip => (
              <div key={tip.title} style={{
                background: 'white',
                borderRadius: '16px',
                padding: '24px 20px',
                border: '1px solid #f0f0f0',
              }}>
                <div style={{ fontSize: '2rem', marginBottom: '12px' }}>{tip.icon}</div>
                <h4 style={{ fontWeight: 600, color: '#1f2937', marginBottom: '6px' }}>{tip.title}</h4>
                <p style={{ fontSize: '0.875rem', color: '#6b7280', lineHeight: 1.5 }}>{tip.desc}</p>
              </div>
            ))}
          </div>
        </>
      ) : (
        /* Progress View */
        <div style={{ maxWidth: '700px', margin: '0 auto' }}>
          <ValidationProgress currentStage={currentStage} />
          
          {/* Did You Know Tip */}
          <div style={{
            marginTop: '32px',
            background: 'linear-gradient(135deg, rgba(0, 173, 239, 0.05) 0%, rgba(255, 140, 0, 0.05) 100%)',
            borderRadius: '16px',
            padding: '20px 24px',
            display: 'flex',
            gap: '16px',
            alignItems: 'flex-start',
          }}>
            <span style={{ fontSize: '1.5rem' }}>💡</span>
            <div>
              <h4 style={{ fontWeight: 600, color: '#1f2937', marginBottom: '4px' }}>Did you know?</h4>
              <p style={{ fontSize: '0.9rem', color: '#6b7280', lineHeight: 1.6 }}>
                Good OKRs follow the "Measure What Matters" framework. The best key results 
                are specific, measurable, and time-bound.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default NewSessionPage;
