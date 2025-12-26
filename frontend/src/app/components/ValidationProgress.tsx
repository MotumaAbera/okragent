import React from 'react';

export type ValidationStage =
  | 'idle'
  | 'parsing'
  | 'classifying'
  | 'validating_objectives'
  | 'validating_results'
  | 'checking_relationships'
  | 'generating_report'
  | 'complete';

export interface StageInfo {
  title: string;
  description: string;
  icon: string;
}

export const STAGE_INFO: Record<ValidationStage, StageInfo> = {
  idle: { title: 'Ready', description: 'Waiting to start', icon: '⏳' },
  parsing: { title: 'Reading Your OKR', description: 'Understanding your objectives and key results', icon: '📖' },
  classifying: { title: 'Identifying OKR Type', description: 'Determining if strategic, tactical, or operational', icon: '🏷️' },
  validating_objectives: { title: 'Checking Objectives', description: 'Ensuring your objective is clear and inspiring', icon: '🎯' },
  validating_results: { title: 'Reviewing Key Results', description: 'Verifying your key results are measurable', icon: '📊' },
  checking_relationships: { title: 'Analyzing Alignment', description: 'Making sure key results support your objective', icon: '🔗' },
  generating_report: { title: 'Creating Your Report', description: 'Preparing personalized feedback and suggestions', icon: '📝' },
  complete: { title: 'Complete', description: 'Validation finished', icon: '✅' },
};

const STAGES: ValidationStage[] = [
  'parsing',
  'classifying',
  'validating_objectives',
  'validating_results',
  'checking_relationships',
  'generating_report',
];

interface ValidationProgressProps {
  currentStage: ValidationStage;
  compact?: boolean;
}

const ValidationProgress: React.FC<ValidationProgressProps> = ({ currentStage, compact = false }) => {
  const currentStageIndex = STAGES.indexOf(currentStage);
  const progressPercent = currentStage === 'idle' ? 0 : 
                          currentStage === 'complete' ? 100 :
                          ((currentStageIndex + 1) / STAGES.length) * 100;

  if (compact) {
    return (
      <div style={{
        background: 'white',
        borderRadius: '16px',
        padding: '24px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
      }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '20px' }}>
          <div style={{
            width: '48px', height: '48px',
            borderRadius: '50%',
            background: 'linear-gradient(135deg, #00adef 0%, #0095d0 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <div style={{
              width: '24px', height: '24px',
              border: '3px solid white',
              borderTop: '3px solid transparent',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite',
            }} />
          </div>
          <div>
            <h3 style={{ fontWeight: 600, color: '#1f2937', fontSize: '1rem' }}>
              Validating Your OKRs
            </h3>
            <p style={{ fontSize: '0.875rem', color: '#6b7280' }}>
              {STAGE_INFO[currentStage]?.title || 'Processing...'}
            </p>
          </div>
        </div>

        {/* Progress Bar */}
        <div style={{ marginBottom: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
            <span style={{ fontSize: '0.75rem', color: '#6b7280' }}>Progress</span>
            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#00adef' }}>
              {Math.round(progressPercent)}%
            </span>
          </div>
          <div style={{ height: '6px', background: '#e5e7eb', borderRadius: '3px', overflow: 'hidden' }}>
            <div
              style={{
                height: '100%',
                width: `${progressPercent}%`,
                background: 'linear-gradient(90deg, #00adef, #ff8c00)',
                borderRadius: '3px',
                transition: 'width 0.5s ease-out',
              }}
            />
          </div>
        </div>

        {/* Compact Stages */}
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {STAGES.map((stage, index) => {
            const isActive = currentStage === stage;
            const isComplete = currentStageIndex > index;
            const info = STAGE_INFO[stage];

            return (
              <div
                key={stage}
                style={{
                  padding: '6px 12px',
                  borderRadius: '20px',
                  background: isComplete ? '#dcfce7' : isActive ? 'rgba(0, 173, 239, 0.1)' : '#f3f4f6',
                  border: isActive ? '2px solid #00adef' : '2px solid transparent',
                  fontSize: '0.75rem',
                  fontWeight: 500,
                  color: isComplete ? '#166534' : isActive ? '#00adef' : '#6b7280',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                <span>{info.icon}</span>
                <span>{info.title}</span>
              </div>
            );
          })}
        </div>

        <style>{`
          @keyframes spin { to { transform: rotate(360deg); } }
        `}</style>
      </div>
    );
  }

  // Full view
  return (
    <div style={{
      background: 'white',
      borderRadius: '24px',
      padding: '48px 32px',
      boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
      textAlign: 'center',
    }}>
      {/* Spinner */}
      <div style={{
        width: '80px', height: '80px',
        margin: '0 auto 24px',
        position: 'relative',
      }}>
        <div style={{
          position: 'absolute',
          inset: 0,
          border: '4px solid #e5e7eb',
          borderRadius: '50%',
        }} />
        <div style={{
          position: 'absolute',
          inset: 0,
          border: '4px solid #00adef',
          borderTop: '4px solid transparent',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite',
        }} />
        <div style={{
          position: 'absolute',
          inset: '8px',
          background: 'linear-gradient(135deg, #00adef 0%, #0095d0 100%)',
          borderRadius: '50%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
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
          <div
            style={{
              height: '100%',
              width: `${progressPercent}%`,
              background: 'linear-gradient(90deg, #00adef, #ff8c00)',
              borderRadius: '4px',
              transition: 'width 0.5s ease-out',
            }}
          />
        </div>
      </div>

      {/* Stages */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {STAGES.map((stage, index) => {
          const info = STAGE_INFO[stage];
          const isActive = currentStage === stage;
          const isComplete = currentStageIndex > index;

          return (
            <div
              key={stage}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '12px 16px',
                borderRadius: '12px',
                background: isActive ? 'rgba(0, 173, 239, 0.1)' : isComplete ? '#f0fdf4' : '#f9fafb',
                border: isActive ? '2px solid #00adef' : '1px solid transparent',
              }}
            >
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  background: isComplete ? '#10b981' : isActive ? '#00adef' : '#e5e7eb',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {isComplete ? (
                  <svg style={{ width: '16px', height: '16px', color: 'white' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                  </svg>
                ) : isActive ? (
                  <div
                    style={{
                      width: '16px',
                      height: '16px',
                      border: '2px solid white',
                      borderTop: '2px solid transparent',
                      borderRadius: '50%',
                      animation: 'spin 1s linear infinite',
                    }}
                  />
                ) : (
                  <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#9ca3af' }}>
                    {index + 1}
                  </span>
                )}
              </div>
              <div style={{ flex: 1, textAlign: 'left' }}>
                <h4
                  style={{
                    fontWeight: 600,
                    color: isActive ? '#00adef' : isComplete ? '#10b981' : '#9ca3af',
                    fontSize: '0.9rem',
                  }}
                >
                  {info.title}
                </h4>
                <p style={{ fontSize: '0.8rem', color: '#6b7280' }}>{info.description}</p>
              </div>
              <span style={{ fontSize: '1.25rem' }}>{info.icon}</span>
            </div>
          );
        })}
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
};

export default ValidationProgress;
