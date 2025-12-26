import React, { useState } from 'react';

interface OKRInputProps {
  onValidate: (okrText: string) => void;
}

const EXAMPLE_OKR = `Objective: Become the most trusted digital bank in Ethiopia

KR1: Increase NPS from 45 to 70 by end of Q4
KR2: Reduce customer complaints by 30% by Q3
KR3: Launch mobile banking app with 4.5+ rating by Q2`;

const OKRInput: React.FC<OKRInputProps> = ({ onValidate }) => {
  const [okrText, setOkrText] = useState('');
  const [isFocused, setIsFocused] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (okrText.trim()) {
      onValidate(okrText.trim());
    }
  };

  const handleUseExample = () => {
    setOkrText(EXAMPLE_OKR);
  };

  const charCount = okrText.length;
  const isValid = charCount >= 20;

  return (
    <div className="animate-fade-in">
      <form onSubmit={handleSubmit}>
        {/* Input Card */}
        <div 
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '24px',
            overflow: 'hidden',
            transition: 'all 0.3s ease',
            boxShadow: isFocused 
              ? '0 8px 40px rgba(0, 173, 239, 0.2), 0 0 0 3px #00adef' 
              : '0 4px 30px rgba(0, 0, 0, 0.08)'
          }}
        >
          {/* Textarea */}
          <div style={{ padding: '32px' }}>
            <label style={{ 
              display: 'block', 
              fontSize: '1rem', 
              fontWeight: 600, 
              color: '#374151', 
              marginBottom: '16px' 
            }}>
              Enter your Objective and Key Results
            </label>
            <textarea
              value={okrText}
              onChange={(e) => setOkrText(e.target.value)}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              placeholder="Objective: [Your objective here]&#10;&#10;KR1: [First key result]&#10;KR2: [Second key result]&#10;KR3: [Third key result]"
              style={{
                width: '100%',
                height: '200px',
                padding: '20px',
                backgroundColor: '#f9fafb',
                borderRadius: '16px',
                border: '1px solid #e5e7eb',
                resize: 'none',
                color: '#1f2937',
                fontSize: '1rem',
                lineHeight: 1.6,
                outline: 'none',
                transition: 'all 0.2s ease'
              }}
            />
            
            {/* Character count and example button */}
            <div style={{ 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'space-between', 
              marginTop: '16px' 
            }}>
              <button
                type="button"
                onClick={handleUseExample}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 16px',
                  color: '#00adef',
                  fontWeight: 600,
                  fontSize: '0.875rem',
                  backgroundColor: 'transparent',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  transition: 'background-color 0.2s'
                }}
                onMouseOver={(e) => e.currentTarget.style.backgroundColor = 'rgba(0, 173, 239, 0.1)'}
                onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
              >
                <svg style={{ width: '16px', height: '16px' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                Use example
              </button>
              <span style={{ 
                fontSize: '0.875rem', 
                fontWeight: 500,
                color: charCount < 20 ? '#9ca3af' : '#10b981'
              }}>
                {charCount} characters
              </span>
            </div>
          </div>

          {/* Submit Button */}
          <div style={{ padding: '0 32px 32px' }}>
            <button
              type="submit"
              disabled={!isValid}
              style={{
                width: '100%',
                padding: '16px',
                borderRadius: '16px',
                fontWeight: 600,
                fontSize: '1.125rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '12px',
                border: 'none',
                transition: 'all 0.3s ease',
                background: isValid ? 'linear-gradient(135deg, #00adef 0%, #0095d0 100%)' : '#f3f4f6',
                color: isValid ? 'white' : '#9ca3af',
                boxShadow: isValid ? '0 8px 24px rgba(0, 173, 239, 0.35)' : 'none',
                cursor: isValid ? 'pointer' : 'not-allowed',
              }}
            >
              <svg style={{ width: '20px', height: '20px' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Validate My OKRs
            </button>
          </div>
        </div>

        {/* Tips Section */}
        <div style={{ 
          marginTop: '40px', 
          display: 'grid', 
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: '20px'
        }}>
          <TipCard 
            icon="🎯" 
            title="Clear Objective" 
            description="Describe what you want to achieve, not how" 
          />
          <TipCard 
            icon="📊" 
            title="Measurable KRs" 
            description="Include numbers, percentages, or dates" 
          />
          <TipCard 
            icon="⏰" 
            title="Time-bound" 
            description="Set clear deadlines for each key result" 
          />
        </div>
      </form>
    </div>
  );
};

interface TipCardProps {
  icon: string;
  title: string;
  description: string;
}

const TipCard: React.FC<TipCardProps> = ({ icon, title, description }) => (
  <div 
    style={{
      backgroundColor: 'white',
      borderRadius: '16px',
      padding: '20px',
      boxShadow: '0 2px 12px rgba(0, 0, 0, 0.06)',
      transition: 'transform 0.2s ease'
    }}
  >
    <div style={{ fontSize: '2rem', marginBottom: '12px' }}>{icon}</div>
    <h4 style={{ fontWeight: 600, color: '#1f2937', fontSize: '1rem', marginBottom: '8px' }}>{title}</h4>
    <p style={{ color: '#6b7280', fontSize: '0.875rem', lineHeight: 1.5 }}>{description}</p>
  </div>
);

export default OKRInput;
