import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { listSessions, deleteSession, SessionSummary } from '../services/sessionApi';

interface SidebarProps {
  onNewSession?: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ onNewSession }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [isCollapsed, setIsCollapsed] = useState(false);

  // Get current session ID from URL
  const currentSessionId = location.pathname.match(/\/session\/([^/]+)/)?.[1];

  useEffect(() => {
    loadSessions();
  }, []);

  // Refresh sessions when location changes (new session created)
  useEffect(() => {
    if (location.pathname.startsWith('/session/')) {
      loadSessions();
    }
  }, [location.pathname]);

  const loadSessions = async () => {
    try {
      setLoading(true);
      const data = await listSessions();
      setSessions(data);
    } catch (err) {
      console.error('Failed to load sessions:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await deleteSession(sessionId);
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      setDeleteConfirm(null);
      // Navigate away if deleting current session
      if (currentSessionId === sessionId) {
        navigate('/');
      }
    } catch (err) {
      console.error('Failed to delete session:', err);
    }
  };

  const formatDateTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    // Time part
    const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (diffDays === 0) {
      if (diffMins < 1) return 'Just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      return `Today ${time}`;
    }
    if (diffDays === 1) return `Yesterday ${time}`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ` ${time}`;
  };

  const getVerdictColor = (verdict: string | null) => {
    switch (verdict) {
      case 'PASSED':
        return '#10b981';
      case 'NEEDS FIX':
        return '#f59e0b';
      case 'FAILED':
        return '#ef4444';
      default:
        return '#9ca3af';
    }
  };

  const getVerdictIcon = (verdict: string | null) => {
    switch (verdict) {
      case 'PASSED':
        return '✓';
      case 'NEEDS FIX':
        return '⚠';
      case 'FAILED':
        return '✕';
      default:
        return '○';
    }
  };

  if (isCollapsed) {
    return (
      <div
        style={{
          width: '60px',
          background: 'white',
          borderRight: '1px solid #e5e7eb',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          paddingTop: '16px',
        }}
      >
        <button
          onClick={() => setIsCollapsed(false)}
          style={{
            width: '40px',
            height: '40px',
            borderRadius: '10px',
            border: 'none',
            background: '#f3f4f6',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: '16px',
          }}
        >
          <svg style={{ width: '20px', height: '20px' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
          </svg>
        </button>
        <button
          onClick={() => {
            setIsCollapsed(false);
            onNewSession?.();
          }}
          style={{
            width: '40px',
            height: '40px',
            borderRadius: '10px',
            border: 'none',
            background: 'linear-gradient(135deg, #00adef 0%, #0095d0 100%)',
            color: 'white',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <svg style={{ width: '20px', height: '20px' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
        </button>
      </div>
    );
  }

  return (
    <div
      style={{
        width: '300px',
        background: 'white',
        borderRight: '1px solid #e5e7eb',
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        flexShrink: 0,
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '16px',
          borderBottom: '1px solid #e5e7eb',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
        }}
      >
        <div
          style={{
            width: '40px',
            height: '40px',
            borderRadius: '10px',
            background: 'linear-gradient(135deg, #00adef 0%, #0095d0 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <svg style={{ width: '22px', height: '22px', color: 'white' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <div style={{ flex: 1 }}>
          <h1 style={{ fontWeight: 700, color: '#1f2937', fontSize: '1rem' }}>Coop OKR</h1>
          <p style={{ fontSize: '0.75rem', color: '#6b7280' }}>AI Validator</p>
        </div>
        <button
          onClick={() => setIsCollapsed(true)}
          style={{
            width: '32px',
            height: '32px',
            borderRadius: '8px',
            border: 'none',
            background: '#f3f4f6',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <svg style={{ width: '16px', height: '16px' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
          </svg>
        </button>
      </div>

      {/* New Session Button */}
      <div style={{ padding: '16px' }}>
        <button
          onClick={() => {
            navigate('/new');
            onNewSession?.();
          }}
          style={{
            width: '100%',
            padding: '12px 16px',
            borderRadius: '12px',
            border: 'none',
            background: 'linear-gradient(135deg, #00adef 0%, #0095d0 100%)',
            color: 'white',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            boxShadow: '0 2px 8px rgba(0, 173, 239, 0.3)',
          }}
        >
          <svg style={{ width: '18px', height: '18px' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          New OKR Session
        </button>
      </div>

      {/* Sessions List */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '0 8px 16px' }}>
        <div style={{ padding: '8px 8px 12px', fontSize: '0.75rem', fontWeight: 600, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Sessions ({sessions.length})
        </div>

        {loading ? (
          <div style={{ padding: '24px', textAlign: 'center' }}>
            <div
              style={{
                width: '24px',
                height: '24px',
                border: '2px solid #e5e7eb',
                borderTop: '2px solid #00adef',
                borderRadius: '50%',
                margin: '0 auto',
                animation: 'spin 1s linear infinite',
              }}
            />
          </div>
        ) : sessions.length === 0 ? (
          <div style={{ padding: '24px 16px', textAlign: 'center', color: '#9ca3af', fontSize: '0.875rem' }}>
            No sessions yet
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {sessions.map((session) => {
              const isActive = session.id === currentSessionId;
              const verdictColor = getVerdictColor(session.latest_verdict);

              return (
                <div
                  key={session.id}
                  onClick={() => navigate(`/session/${session.id}`)}
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    background: isActive ? 'rgba(0, 173, 239, 0.08)' : 'transparent',
                    border: isActive ? '1px solid rgba(0, 173, 239, 0.2)' : '1px solid transparent',
                    cursor: 'pointer',
                    transition: 'background 0.15s, border-color 0.15s',
                  }}
                  onMouseOver={(e) => {
                    if (!isActive) {
                      e.currentTarget.style.background = '#f9fafb';
                    }
                  }}
                  onMouseOut={(e) => {
                    if (!isActive) {
                      e.currentTarget.style.background = 'transparent';
                    }
                  }}
                >
                  {/* Title */}
                  <div
                    style={{
                      fontWeight: 500,
                      color: isActive ? '#00adef' : '#1f2937',
                      fontSize: '0.875rem',
                      marginBottom: '6px',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {session.title}
                  </div>

                  {/* Meta row */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.75rem' }}>
                    {/* Verdict */}
                    <span
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        color: verdictColor,
                        fontWeight: 500,
                      }}
                    >
                      <span style={{ fontSize: '0.7rem' }}>{getVerdictIcon(session.latest_verdict)}</span>
                      {session.latest_verdict || 'Pending'}
                    </span>

                    <span style={{ color: '#d1d5db' }}>•</span>

                    {/* Version */}
                    <span style={{ color: '#9ca3af' }}>v{session.latest_version || 1}</span>

                    <span style={{ color: '#d1d5db' }}>•</span>

                    {/* Time */}
                    <span style={{ color: '#9ca3af' }}>{formatDateTime(session.updated_at)}</span>
                  </div>

                  {/* Delete on hover */}
                  {deleteConfirm === session.id ? (
                    <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                      <button
                        onClick={(e) => handleDelete(session.id, e)}
                        style={{
                          flex: 1,
                          padding: '6px',
                          borderRadius: '6px',
                          border: 'none',
                          background: '#ef4444',
                          color: 'white',
                          fontSize: '0.75rem',
                          fontWeight: 500,
                          cursor: 'pointer',
                        }}
                      >
                        Delete
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteConfirm(null);
                        }}
                        style={{
                          flex: 1,
                          padding: '6px',
                          borderRadius: '6px',
                          border: '1px solid #e5e7eb',
                          background: 'white',
                          fontSize: '0.75rem',
                          fontWeight: 500,
                          cursor: 'pointer',
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteConfirm(session.id);
                      }}
                      style={{
                        position: 'absolute',
                        right: '12px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        width: '28px',
                        height: '28px',
                        borderRadius: '6px',
                        border: 'none',
                        background: 'transparent',
                        cursor: 'pointer',
                        display: 'none',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#9ca3af',
                      }}
                    >
                      <svg style={{ width: '14px', height: '14px' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
};

export default Sidebar;

