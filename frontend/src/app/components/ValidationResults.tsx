import React, { useState } from 'react';
import { ValidationResponse } from '../services/api';

interface ValidationResultsProps {
  result: ValidationResponse;
  onReset: () => void;
}

const ValidationResults: React.FC<ValidationResultsProps> = ({ result, onReset }) => {
  const [showFullReport, setShowFullReport] = useState(false);
  
  const verdict = result.verdict || 'UNKNOWN';
  const verdictConfig = getVerdictConfig(verdict);

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
      {/* Verdict Card - Compact */}
      <div style={{
        borderRadius: '20px',
        padding: '24px 32px',
        display: 'flex',
        alignItems: 'center',
        gap: '24px',
        background: verdictConfig.bgGradient,
        border: `2px solid ${verdictConfig.borderColor}`
      }}>
        {/* Icon */}
        <div style={{
          width: '64px',
          height: '64px',
          borderRadius: '50%',
          backgroundColor: verdictConfig.iconBg,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0
        }}>
          <span style={{ fontSize: '32px', lineHeight: 1 }}>{verdictConfig.icon}</span>
        </div>

        {/* Verdict Text */}
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '4px', color: verdictConfig.textColor }}>
            {verdictConfig.title}
          </h2>
          <p style={{ fontSize: '1rem', color: verdictConfig.subtextColor, margin: 0 }}>
            {verdictConfig.subtitle}
          </p>
        </div>
      </div>

      {/* Report Card */}
      <div style={{
        backgroundColor: 'white',
        borderRadius: '24px',
        boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)',
        overflow: 'hidden'
      }}>
        {/* Header */}
        <div style={{
          padding: '24px',
          borderBottom: '1px solid #e5e7eb',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{
              width: '48px',
              height: '48px',
              borderRadius: '12px',
              background: 'linear-gradient(135deg, #00adef 0%, #0095d0 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}>
              <svg style={{ width: '24px', height: '24px', color: 'white' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <div>
              <h3 style={{ fontWeight: 700, color: '#1f2937', fontSize: '1.125rem' }}>Detailed Report</h3>
              <p style={{ fontSize: '0.875rem', color: '#6b7280' }}>AI-generated analysis with recommendations</p>
            </div>
          </div>
          <button
            onClick={() => setShowFullReport(!showFullReport)}
            style={{
              color: '#00adef',
              fontWeight: 600,
              fontSize: '0.875rem',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 16px',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: 'transparent',
              cursor: 'pointer'
            }}
          >
            {showFullReport ? 'Collapse' : 'Expand'}
            <svg 
              style={{ 
                width: '16px', 
                height: '16px', 
                transition: 'transform 0.2s',
                transform: showFullReport ? 'rotate(180deg)' : 'rotate(0deg)'
              }} 
              fill="none" 
              stroke="currentColor" 
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
        </div>

        {/* Report Content */}
        <div style={{
          transition: 'max-height 0.3s ease',
          overflow: 'hidden',
          maxHeight: showFullReport ? '5000px' : '400px',
          position: 'relative'
        }}>
          <div style={{ padding: '32px' }}>
            <ReportContent content={result.report || ''} />
          </div>
          
          {/* Gradient overlay when collapsed */}
          {!showFullReport && (
            <div style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              height: '80px',
              background: 'linear-gradient(to top, white, transparent)',
              pointerEvents: 'none'
            }} />
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div style={{ display: 'flex', gap: '16px', paddingTop: '8px' }}>
        <button
          onClick={onReset}
          style={{
            flex: 1,
            padding: '16px 24px',
            background: 'linear-gradient(135deg, #00adef 0%, #0095d0 100%)',
            color: 'white',
            borderRadius: '16px',
            fontWeight: 600,
            fontSize: '1.125rem',
            border: 'none',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px',
            boxShadow: '0 8px 24px rgba(0, 173, 239, 0.35)'
          }}
        >
          <svg style={{ width: '20px', height: '20px' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Validate Another OKR
        </button>
        <button
          onClick={() => copyToClipboard(result.report || '')}
          style={{
            flex: 1,
            padding: '16px 24px',
            backgroundColor: 'white',
            border: '2px solid #e5e7eb',
            color: '#374151',
            borderRadius: '16px',
            fontWeight: 600,
            fontSize: '1.125rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px'
          }}
        >
          <svg style={{ width: '20px', height: '20px' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
          </svg>
          Copy Report
        </button>
      </div>
    </div>
  );
};

// Report content parser with improved markdown rendering
const ReportContent: React.FC<{ content: string }> = ({ content }) => {
  const lines = content.split('\n');
  
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {lines.map((line, index) => {
        const trimmedLine = line.trim();
        
        // Main heading (# ) or Objective line at start
        if (trimmedLine.startsWith('# ') || (index === 0 && trimmedLine.toLowerCase().startsWith('objective'))) {
          const text = trimmedLine.startsWith('# ') ? trimmedLine.replace('# ', '') : trimmedLine;
          return (
            <div key={index} style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '12px',
              marginTop: index === 0 ? '0' : '20px',
              paddingBottom: '12px',
              borderBottom: '2px solid #e5e7eb'
            }}>
              <div style={{ width: '4px', height: '24px', borderRadius: '4px', backgroundColor: '#00adef' }} />
              <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#1f2937', margin: 0 }}>{text}</h2>
            </div>
          );
        }
        
        // Sub-subheading (### ) - Most common in reports
        if (trimmedLine.startsWith('### ')) {
          const text = trimmedLine.replace('### ', '');
          const config = getSectionConfig(text);
          
          return (
            <div key={index} style={{ marginTop: '16px', marginBottom: '4px' }}>
              <h4 style={{ 
                fontSize: '0.95rem', 
                fontWeight: 700, 
                color: config.color,
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                margin: 0
              }}>
                {config.icon && <span style={{ fontSize: '1rem' }}>{config.icon}</span>}
                {text}
              </h4>
            </div>
          );
        }
        
        // Subheading (## )
        if (trimmedLine.startsWith('## ')) {
          const text = trimmedLine.replace('## ', '');
          const config = getSectionConfig(text);
          
          return (
            <div key={index} style={{ marginTop: '20px', marginBottom: '8px' }}>
              <h3 style={{ 
                fontSize: '1rem', 
                fontWeight: 700, 
                color: config.color,
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                margin: 0
              }}>
                {config.icon && <span style={{ fontSize: '1.1rem' }}>{config.icon}</span>}
                {text}
              </h3>
            </div>
          );
        }
        
        // Section heading in bold format (**Section Name**)
        if (trimmedLine.match(/^\*\*[^*]+\*\*$/)) {
          const text = trimmedLine.replace(/\*\*/g, '');
          const config = getSectionConfig(text);
          
          return (
            <div key={index} style={{ marginTop: '16px', marginBottom: '4px' }}>
              <h4 style={{ 
                fontSize: '0.95rem', 
                fontWeight: 700, 
                color: config.color,
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                margin: 0
              }}>
                {config.icon && <span style={{ fontSize: '1rem' }}>{config.icon}</span>}
                {text}
              </h4>
            </div>
          );
        }
        
        // Bullet point with dash
        if (trimmedLine.startsWith('- ')) {
          const text = trimmedLine.replace('- ', '');
          return (
            <div key={index} style={{ 
              display: 'flex', 
              alignItems: 'flex-start', 
              gap: '12px',
              paddingLeft: '4px'
            }}>
              <span style={{ 
                width: '6px', 
                height: '6px', 
                borderRadius: '50%', 
                backgroundColor: '#ff8c00',
                marginTop: '8px',
                flexShrink: 0
              }} />
              <span style={{ color: '#4b5563', lineHeight: 1.6, fontSize: '0.95rem' }}>{text}</span>
            </div>
          );
        }
        
        // Numbered item
        if (/^\d+\.\s/.test(trimmedLine)) {
          const match = trimmedLine.match(/^(\d+)\.\s(.*)$/);
          if (match) {
            const [, num, text] = match;
            return (
              <div key={index} style={{ 
                display: 'flex', 
                alignItems: 'flex-start', 
                gap: '12px',
                paddingLeft: '4px'
              }}>
                <span style={{ 
                  minWidth: '24px', 
                  height: '24px', 
                  borderRadius: '50%', 
                  backgroundColor: 'rgba(0, 173, 239, 0.1)',
                  color: '#00adef',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  {num}
                </span>
                <span style={{ color: '#4b5563', lineHeight: 1.6, fontSize: '0.95rem', paddingTop: '2px' }}>{text}</span>
              </div>
            );
          }
        }
        
        // KR lines (KR1:, KR2:, etc.)
        if (/^KR\d+:/i.test(trimmedLine)) {
          return (
            <div key={index} style={{ 
              display: 'flex', 
              alignItems: 'flex-start', 
              gap: '12px',
              paddingLeft: '4px'
            }}>
              <span style={{ 
                width: '6px', 
                height: '6px', 
                borderRadius: '50%', 
                backgroundColor: '#10b981',
                marginTop: '8px',
                flexShrink: 0
              }} />
              <span style={{ color: '#4b5563', lineHeight: 1.6, fontSize: '0.95rem' }}>{trimmedLine}</span>
            </div>
          );
        }
        
        // Objective line (special formatting)
        if (trimmedLine.toLowerCase().startsWith('objective:') && index > 0) {
          return (
            <div key={index} style={{ 
              backgroundColor: '#f0f9ff',
              padding: '12px 16px',
              borderRadius: '10px',
              borderLeft: '3px solid #00adef',
              marginTop: '8px'
            }}>
              <span style={{ color: '#0369a1', fontWeight: 600, lineHeight: 1.6, fontSize: '0.95rem' }}>{trimmedLine}</span>
            </div>
          );
        }
        
        // Key Results label
        if (trimmedLine.toLowerCase() === 'key results:') {
          return (
            <div key={index} style={{ marginTop: '8px', marginBottom: '4px' }}>
              <span style={{ color: '#374151', fontWeight: 600, fontSize: '0.9rem' }}>{trimmedLine}</span>
            </div>
          );
        }
        
        // Bold text in line (not full line bold)
        if (trimmedLine.includes('**') && !trimmedLine.match(/^\*\*[^*]+\*\*$/)) {
          const parts = trimmedLine.split(/\*\*(.*?)\*\*/g);
          return (
            <p key={index} style={{ color: '#4b5563', lineHeight: 1.6, margin: 0, fontSize: '0.95rem', paddingLeft: '4px' }}>
              {parts.map((part, i) => 
                i % 2 === 1 ? <strong key={i} style={{ color: '#1f2937', fontWeight: 600 }}>{part}</strong> : part
              )}
            </p>
          );
        }
        
        // Empty line
        if (!trimmedLine) {
          return <div key={index} style={{ height: '6px' }} />;
        }
        
        // Regular text
        return (
          <p key={index} style={{ color: '#4b5563', lineHeight: 1.6, margin: 0, fontSize: '0.95rem', paddingLeft: '4px' }}>
            {trimmedLine}
          </p>
        );
      })}
    </div>
  );
};

function getSectionConfig(text: string): { color: string; icon: string | null } {
  const lowerText = text.toLowerCase();
  
  if (lowerText.includes('verdict')) {
    if (lowerText.includes('passed')) {
      return { color: '#059669', icon: '✅' };
    } else if (lowerText.includes('failed') || lowerText.includes('needs fix')) {
      return { color: '#dc2626', icon: null };
    }
    return { color: '#0369a1', icon: '📋' };
  }
  
  if (lowerText.includes('failed rules') || lowerText.includes('issues')) {
    return { color: '#ea580c', icon: '⚠️' };
  }
  
  if (lowerText.includes('fixable')) {
    return { color: '#ea580c', icon: '🔧' };
  }
  
  if (lowerText.includes('why this matters')) {
    return { color: '#7c3aed', icon: '💡' };
  }
  
  if (lowerText.includes('guided rewrite') || lowerText.includes('recommendation')) {
    return { color: '#059669', icon: '✨' };
  }
  
  if (lowerText.includes('level')) {
    return { color: '#0369a1', icon: '📊' };
  }
  
  return { color: '#374151', icon: null };
}

function getVerdictConfig(verdict: string) {
  switch (verdict.toUpperCase()) {
    case 'PASSED':
      return {
        icon: '🎉',
        title: 'OKR Passed Validation!',
        subtitle: 'Your OKR meets all the quality standards. Great job!',
        bgGradient: 'linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)',
        borderColor: '#86efac',
        iconBg: '#bbf7d0',
        textColor: '#047857',
        subtextColor: '#059669'
      };
    case 'NEEDS FIX':
      return {
        icon: '🔧',
        title: 'Some Improvements Needed',
        subtitle: 'Your OKR is close but needs a few adjustments.',
        bgGradient: 'linear-gradient(135deg, #fff7ed 0%, #ffedd5 100%)',
        borderColor: '#fed7aa',
        iconBg: '#fde68a',
        textColor: '#c2410c',
        subtextColor: '#ea580c'
      };
    case 'FAILED':
      return {
        icon: '📋',
        title: 'Revisions Required',
        subtitle: 'Your OKR needs significant changes. See the report for guidance.',
        bgGradient: 'linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%)',
        borderColor: '#fecaca',
        iconBg: '#fecaca',
        textColor: '#b91c1c',
        subtextColor: '#dc2626'
      };
    default:
      return {
        icon: '❓',
        title: 'Validation Complete',
        subtitle: 'Review the detailed report below.',
        bgGradient: 'linear-gradient(135deg, #f9fafb 0%, #f3f4f6 100%)',
        borderColor: '#d1d5db',
        iconBg: '#e5e7eb',
        textColor: '#374151',
        subtextColor: '#6b7280'
      };
  }
}

function copyToClipboard(text: string) {
  navigator.clipboard.writeText(text).then(() => {
    alert('Report copied to clipboard!');
  });
}

export default ValidationResults;
