import React from 'react';

const Header: React.FC = () => {
  return (
    <header style={{ 
      backgroundColor: 'white', 
      borderBottom: '1px solid #e5e7eb'
    }}>
      <div style={{ 
        maxWidth: '1100px', 
        margin: '0 auto', 
        padding: '16px 24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          {/* Logo */}
          <div style={{ 
            width: '44px', 
            height: '44px', 
            borderRadius: '12px',
            background: 'linear-gradient(135deg, #00adef 0%, #0095d0 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 12px rgba(0, 173, 239, 0.3)'
          }}>
            <svg style={{ width: '24px', height: '24px', color: 'white' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <h1 style={{ fontWeight: 700, color: '#1f2937', fontSize: '1.125rem', marginBottom: '2px' }}>
              Coop OKR Validator
            </h1>
            <p style={{ fontSize: '0.875rem', color: '#6b7280' }}>AI-Powered Governance</p>
          </div>
        </div>
        
        <div>
          <span style={{ 
            padding: '8px 16px',
            backgroundColor: 'rgba(0, 173, 239, 0.1)',
            color: '#00adef',
            fontSize: '0.875rem',
            fontWeight: 600,
            borderRadius: '9999px'
          }}>
            Beta
          </span>
        </div>
      </div>
    </header>
  );
};

export default Header;
