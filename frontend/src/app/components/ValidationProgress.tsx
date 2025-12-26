import React from 'react';
import { ValidationStage, STAGE_INFO } from '../services/api';

interface ValidationProgressProps {
  currentStage: ValidationStage;
}

const STAGES: ValidationStage[] = [
  'parsing',
  'classifying',
  'validating_objectives',
  'validating_results',
  'checking_relationships',
  'generating_report'
];

const ValidationProgress: React.FC<ValidationProgressProps> = ({ currentStage }) => {
  const currentIndex = STAGES.indexOf(currentStage);
  const progressPercent = currentStage === 'idle' ? 0 : 
                          currentStage === 'complete' ? 100 : 
                          ((currentIndex + 1) / STAGES.length) * 100;

  return (
    <div className="animate-fade-in">
      {/* Main Progress Card */}
      <div style={{
        backgroundColor: 'white',
        borderRadius: '24px',
        boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)',
        padding: '40px',
        marginBottom: '32px'
      }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '40px' }}>
          <div style={{ 
            width: '80px', 
            height: '80px', 
            margin: '0 auto 24px', 
            position: 'relative' 
          }}>
            {/* Spinning ring */}
            <div style={{
              position: 'absolute',
              inset: 0,
              borderRadius: '50%',
              border: '4px solid #f3f4f6'
            }} />
            <div 
              style={{
                position: 'absolute',
                inset: 0,
                borderRadius: '50%',
                border: '4px solid #00adef',
                borderTopColor: 'transparent',
                animation: 'spin 1s linear infinite'
              }}
            />
            {/* Center icon */}
            <div style={{
              position: 'absolute',
              inset: '8px',
              background: 'linear-gradient(135deg, #00adef 0%, #0095d0 100%)',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(0, 173, 239, 0.3)'
            }}>
              <svg style={{ width: '32px', height: '32px', color: 'white' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
            </div>
          </div>
          <h2 style={{ fontSize: '1.75rem', fontWeight: 700, color: '#1f2937', marginBottom: '8px' }}>
            Analyzing Your OKRs
          </h2>
          <p style={{ color: '#6b7280', fontSize: '1rem' }}>
            Our AI is carefully reviewing your objectives and key results
          </p>
        </div>

        {/* Progress Bar */}
        <div style={{ marginBottom: '40px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <span style={{ fontSize: '0.875rem', fontWeight: 600, color: '#4b5563' }}>Progress</span>
            <span style={{ fontSize: '0.875rem', fontWeight: 700, color: '#00adef' }}>{Math.round(progressPercent)}%</span>
          </div>
          <div style={{ height: '10px', backgroundColor: '#f3f4f6', borderRadius: '9999px', overflow: 'hidden' }}>
            <div 
              style={{ 
                height: '100%', 
                background: 'linear-gradient(90deg, #00adef 0%, #ff8c00 100%)',
                borderRadius: '9999px',
                transition: 'width 0.5s ease-out',
                width: `${progressPercent}%`
              }}
            />
          </div>
        </div>

        {/* Stages List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {STAGES.map((stage, index) => {
            const info = STAGE_INFO[stage];
            const isActive = currentStage === stage;
            const isComplete = currentIndex > index;
            const isPending = currentIndex < index;

            let bgColor = '#f9fafb';
            let borderStyle = '1px solid transparent';
            let opacity = 1;

            if (isActive) {
              bgColor = 'rgba(0, 173, 239, 0.1)';
              borderStyle = '2px solid #00adef';
            } else if (isComplete) {
              bgColor = '#ecfdf5';
              borderStyle = '1px solid #d1fae5';
            } else if (isPending) {
              opacity = 0.6;
            }

            return (
              <div 
                key={stage}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '16px',
                  padding: '16px 20px',
                  borderRadius: '16px',
                  backgroundColor: bgColor,
                  border: borderStyle,
                  opacity,
                  transition: 'all 0.3s ease'
                }}
              >
                {/* Status Icon */}
                <div style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  backgroundColor: isComplete ? '#10b981' : isActive ? '#00adef' : '#e5e7eb'
                }}>
                  {isComplete ? (
                    <svg style={{ width: '22px', height: '22px', color: 'white' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : isActive ? (
                    <div style={{
                      width: '22px',
                      height: '22px',
                      border: '2px solid white',
                      borderTopColor: 'transparent',
                      borderRadius: '50%',
                      animation: 'spin 1s linear infinite'
                    }} />
                  ) : (
                    <span style={{ fontSize: '0.95rem', fontWeight: 700, color: '#9ca3af' }}>{index + 1}</span>
                  )}
                </div>

                {/* Stage Info */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <h4 style={{ 
                    fontWeight: 600, 
                    fontSize: '1rem',
                    marginBottom: '4px',
                    color: isActive ? '#00adef' : isComplete ? '#059669' : '#9ca3af'
                  }}>
                    {info.title}
                  </h4>
                  <p style={{ 
                    fontSize: '0.875rem', 
                    color: isActive || isComplete ? '#6b7280' : '#9ca3af',
                    margin: 0
                  }}>
                    {info.description}
                  </p>
                </div>

                {/* Stage Icon */}
                <div style={{ fontSize: '1.75rem', flexShrink: 0 }}>
                  {info.icon}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Tip Card - With more spacing from main card */}
      <div style={{
        background: 'linear-gradient(135deg, rgba(255, 140, 0, 0.05) 0%, rgba(0, 173, 239, 0.05) 100%)',
        borderRadius: '16px',
        padding: '24px',
        border: '1px solid rgba(255, 140, 0, 0.15)',
        display: 'flex',
        alignItems: 'flex-start',
        gap: '16px'
      }}>
        <div style={{ fontSize: '2rem', flexShrink: 0 }}>💡</div>
        <div>
          <h4 style={{ fontWeight: 600, color: '#1f2937', marginBottom: '6px', fontSize: '1rem' }}>Did you know?</h4>
          <p style={{ color: '#6b7280', fontSize: '0.9rem', lineHeight: 1.6, margin: 0 }}>
            Good OKRs should be ambitious yet achievable. Key Results should measure outcomes, not activities.
          </p>
        </div>
      </div>

      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default ValidationProgress;
