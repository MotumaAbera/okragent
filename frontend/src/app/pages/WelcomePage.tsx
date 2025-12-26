import React from 'react';
import { useNavigate } from 'react-router-dom';

const WelcomePage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '32px',
    }}>
      <div style={{ textAlign: 'center', maxWidth: '600px' }}>
        {/* Icon */}
        <div style={{
          width: '100px',
          height: '100px',
          borderRadius: '24px',
          background: 'linear-gradient(135deg, #00adef 0%, #0095d0 100%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 32px',
          boxShadow: '0 8px 32px rgba(0, 173, 239, 0.3)',
        }}>
          <svg style={{ width: '50px', height: '50px', color: 'white' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>

        {/* Title */}
        <h1 style={{
          fontSize: '2.5rem',
          fontWeight: 800,
          color: '#1f2937',
          marginBottom: '16px',
          letterSpacing: '-0.02em',
        }}>
          Welcome to <span style={{ color: '#00adef' }}>Coop OKR</span>
        </h1>

        {/* Subtitle */}
        <p style={{
          fontSize: '1.25rem',
          color: '#6b7280',
          marginBottom: '48px',
          lineHeight: 1.6,
        }}>
          AI-powered OKR validation to help you craft effective<br />
          objectives and key results aligned with Coop Bank's standards.
        </p>

        {/* Features */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: '24px',
          marginBottom: '48px',
        }}>
          {[
            { icon: '🎯', title: 'Smart Validation', desc: 'AI-powered analysis' },
            { icon: '💬', title: 'OKR Coach', desc: 'Get personalized advice' },
            { icon: '📊', title: 'Track Progress', desc: 'Version history' },
          ].map((feature) => (
            <div
              key={feature.title}
              style={{
                background: 'white',
                borderRadius: '16px',
                padding: '24px 16px',
                boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
              }}
            >
              <div style={{ fontSize: '2rem', marginBottom: '12px' }}>{feature.icon}</div>
              <h3 style={{ fontWeight: 600, color: '#1f2937', marginBottom: '4px' }}>{feature.title}</h3>
              <p style={{ fontSize: '0.875rem', color: '#9ca3af' }}>{feature.desc}</p>
            </div>
          ))}
        </div>

        {/* CTA */}
        <button
          onClick={() => navigate('/new')}
          style={{
            padding: '18px 48px',
            background: 'linear-gradient(135deg, #00adef 0%, #0095d0 100%)',
            color: 'white',
            border: 'none',
            borderRadius: '16px',
            fontSize: '1.125rem',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '12px',
            boxShadow: '0 4px 16px rgba(0, 173, 239, 0.35)',
            transition: 'transform 0.2s, box-shadow 0.2s',
          }}
          onMouseOver={(e) => {
            e.currentTarget.style.transform = 'translateY(-2px)';
            e.currentTarget.style.boxShadow = '0 6px 24px rgba(0, 173, 239, 0.45)';
          }}
          onMouseOut={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = '0 4px 16px rgba(0, 173, 239, 0.35)';
          }}
        >
          <svg style={{ width: '24px', height: '24px' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Create Your First OKR
        </button>

        {/* Hint */}
        <p style={{
          marginTop: '24px',
          fontSize: '0.875rem',
          color: '#9ca3af',
        }}>
          Or select an existing session from the sidebar
        </p>
      </div>
    </div>
  );
};

export default WelcomePage;

