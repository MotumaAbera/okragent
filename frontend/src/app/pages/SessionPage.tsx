import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  getSession,
  getSubmission,
  submitOKR,
  SessionDetail,
  SubmissionDetail,
} from '../services/sessionApi';
import { sendMessage, getChatHistory, initChat, ChatMessage } from '../services/chatApi';
import { downloadExport } from '../services/exportApi';
import MarkdownRenderer from '../components/MarkdownRenderer';
import ValidationProgress, { ValidationStage } from '../components/ValidationProgress';

const VALIDATION_STAGES: ValidationStage[] = [
  'parsing',
  'classifying',
  'validating_objectives',
  'validating_results',
  'checking_relationships',
  'generating_report',
];

const SessionPage: React.FC = () => {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();

  // Session state
  const [session, setSession] = useState<SessionDetail | null>(null);
  const [currentSubmission, setCurrentSubmission] = useState<SubmissionDetail | null>(null);
  const [selectedVersion, setSelectedVersion] = useState<number>(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Edit state
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationStage, setValidationStage] = useState<ValidationStage>('idle');

  // Chat state
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [showChat, setShowChat] = useState(true);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Load session and initial data
  useEffect(() => {
    if (sessionId) {
      loadSession();
    }
  }, [sessionId]);

  // Load submission when version changes
  useEffect(() => {
    if (sessionId && selectedVersion) {
      loadSubmission(selectedVersion);
    }
  }, [sessionId, selectedVersion]);

  // Scroll chat to bottom on new messages
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const loadSession = async () => {
    if (!sessionId) return;
    try {
      setLoading(true);
      const data = await getSession(sessionId);
      setSession(data);

      // Set to latest version
      const latestVersion = Math.max(...data.submissions.map((s) => s.version), 1);
      setSelectedVersion(latestVersion);

      // Load chat
      const chatData = await getChatHistory(sessionId);
      setMessages(chatData.messages);

      // Initialize chat if empty
      if (chatData.messages.length === 0) {
        const initialMsg = await initChat(sessionId);
        if (initialMsg) {
          setMessages([initialMsg]);
        }
      }

      setError(null);
    } catch (err) {
      setError('Failed to load session');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const loadSubmission = async (version: number) => {
    if (!sessionId) return;
    try {
      const data = await getSubmission(sessionId, version);
      setCurrentSubmission(data);
      setEditText(data.raw_input);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSubmitNewVersion = async () => {
    if (!sessionId || !editText.trim() || editText.length < 20) return;

    setIsSubmitting(true);
    setValidationStage('parsing');

    // Simulate stage progression (actual API is async, so we simulate progress)
    let stageIndex = 0;
    const stageInterval = setInterval(() => {
      if (stageIndex < VALIDATION_STAGES.length - 1) {
        stageIndex++;
        setValidationStage(VALIDATION_STAGES[stageIndex]);
      }
    }, 5000);

    try {
      const newSubmission = await submitOKR(sessionId, editText);

      clearInterval(stageInterval);
      setValidationStage('complete');

      // Short delay to show completion
      await new Promise((resolve) => setTimeout(resolve, 500));

      // Refresh session to get updated submissions list
      await loadSession();

      // Switch to new version
      setSelectedVersion(newSubmission.version);
      setIsEditing(false);
      setValidationStage('idle');
    } catch (err) {
      clearInterval(stageInterval);
      setError('Failed to submit new version');
      console.error(err);
      setValidationStage('idle');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendMessage = async () => {
    if (!sessionId || !chatInput.trim() || isSending) return;

    const messageText = chatInput.trim();
    setChatInput('');
    setIsSending(true);

    try {
      const response = await sendMessage(sessionId, messageText);
      setMessages((prev) => [...prev, response.user_message, response.assistant_message]);
    } catch (err) {
      setError('Failed to send message');
      console.error(err);
    } finally {
      setIsSending(false);
    }
  };

  const handleExport = async (format: 'md' | 'pdf') => {
    if (!sessionId || !session) return;
    try {
      await downloadExport(sessionId, format, session.title);
    } catch (err) {
      setError('Failed to export');
      console.error(err);
    }
  };

  const getVerdictStyle = (verdict: string | null) => {
    switch (verdict) {
      case 'PASSED':
        return { bg: '#dcfce7', border: '#86efac', text: '#166534', icon: '✅' };
      case 'NEEDS FIX':
        return { bg: '#fef3c7', border: '#fcd34d', text: '#92400e', icon: '🔧' };
      case 'FAILED':
        return { bg: '#fee2e2', border: '#fca5a5', text: '#991b1b', icon: '❌' };
      default:
        return { bg: '#f3f4f6', border: '#d1d5db', text: '#4b5563', icon: '⏳' };
    }
  };

  const formatTimestamp = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (loading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div style={{ textAlign: 'center' }}>
          <div
            style={{
              width: '48px',
              height: '48px',
              border: '4px solid #e5e7eb',
              borderTop: '4px solid #00adef',
              borderRadius: '50%',
              margin: '0 auto',
              animation: 'spin 1s linear infinite',
            }}
          />
          <p style={{ marginTop: '16px', color: '#6b7280' }}>Loading session...</p>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (!session || !currentSubmission) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div style={{ textAlign: 'center' }}>
          <p style={{ color: '#ef4444', marginBottom: '16px' }}>Session not found</p>
          <button
            onClick={() => navigate('/')}
            style={{
              padding: '12px 24px',
              background: '#00adef',
              color: 'white',
              border: 'none',
              borderRadius: '12px',
              cursor: 'pointer',
            }}
          >
            Go Home
          </button>
        </div>
      </div>
    );
  }

  const verdictStyle = getVerdictStyle(currentSubmission.verdict);

  // Show validation progress view when submitting
  if (isSubmitting && validationStage !== 'idle') {
    return (
      <div style={{ minHeight: '100vh', padding: '32px' }}>
        {/* Header */}
        <div style={{ marginBottom: '32px' }}>
          <h1
            style={{
              fontWeight: 700,
              color: '#1f2937',
              fontSize: '1.5rem',
              marginBottom: '8px',
            }}
          >
            Creating Version {(session?.submissions.length || 0) + 1}
          </h1>
          <p style={{ color: '#6b7280' }}>
            Validating your updated OKR against Coop Bank's standards
          </p>
        </div>

        {/* Progress Component */}
        <div style={{ maxWidth: '700px' }}>
          <ValidationProgress currentStage={validationStage} />
        </div>

        {/* Cancel Button */}
        <div style={{ marginTop: '24px' }}>
          <button
            onClick={() => {
              setIsSubmitting(false);
              setValidationStage('idle');
            }}
            style={{
              padding: '12px 24px',
              borderRadius: '12px',
              border: '1px solid #e5e7eb',
              background: 'white',
              color: '#6b7280',
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh' }}>
      {/* Header */}
      <header
        style={{
          background: 'white',
          borderBottom: '1px solid #e5e7eb',
          padding: '12px 24px',
          position: 'sticky',
          top: 0,
          zIndex: 10,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ flex: 1, minWidth: 0 }}>
            <h1
              style={{
                fontWeight: 600,
                color: '#1f2937',
                fontSize: '1rem',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {session.title}
            </h1>
            <p style={{ fontSize: '0.75rem', color: '#6b7280' }}>
              {session.submissions.length} version{session.submissions.length !== 1 ? 's' : ''} •
              Last updated {formatTimestamp(session.updated_at)}
            </p>
          </div>

          {/* Export Buttons */}
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={() => handleExport('md')}
              style={{
                padding: '8px 16px',
                borderRadius: '8px',
                border: '1px solid #e5e7eb',
                background: 'white',
                cursor: 'pointer',
                fontSize: '0.875rem',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <svg
                style={{ width: '16px', height: '16px' }}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                />
              </svg>
              MD
            </button>
            <button
              onClick={() => handleExport('pdf')}
              style={{
                padding: '8px 16px',
                borderRadius: '8px',
                border: '1px solid #e5e7eb',
                background: 'white',
                cursor: 'pointer',
                fontSize: '0.875rem',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <svg
                style={{ width: '16px', height: '16px' }}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                />
              </svg>
              PDF
            </button>
          </div>
        </div>
      </header>

      {/* Error Banner */}
      {error && (
        <div
          style={{
            background: '#fef2f2',
            borderBottom: '1px solid #fecaca',
            padding: '12px 24px',
            color: '#dc2626',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px',
          }}
        >
          {error}
          <button
            onClick={() => setError(null)}
            style={{
              textDecoration: 'underline',
              background: 'none',
              border: 'none',
              color: 'inherit',
              cursor: 'pointer',
            }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Content */}
      <main
        style={{
          padding: '24px',
          display: 'grid',
          gridTemplateColumns: showChat ? '1fr 380px' : '1fr',
          gap: '24px',
          minHeight: 'calc(100vh - 80px)',
        }}
      >
        {/* Left Panel - OKR & Report */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Version Selector */}
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
            <select
              value={selectedVersion}
              onChange={(e) => setSelectedVersion(Number(e.target.value))}
              style={{
                padding: '10px 16px',
                borderRadius: '10px',
                border: '1px solid #e5e7eb',
                background: 'white',
                fontWeight: 500,
                cursor: 'pointer',
              }}
            >
              {session.submissions.map((sub) => (
                <option key={sub.version} value={sub.version}>
                  Version {sub.version} - {sub.verdict || 'Pending'} (
                  {formatTimestamp(sub.created_at)})
                </option>
              ))}
            </select>

            {!isEditing && (
              <button
                onClick={() => setIsEditing(true)}
                style={{
                  padding: '10px 20px',
                  borderRadius: '10px',
                  border: 'none',
                  background: 'linear-gradient(135deg, #00adef 0%, #0095d0 100%)',
                  color: 'white',
                  fontWeight: 500,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <svg
                  style={{ width: '18px', height: '18px' }}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 4v16m8-8H4"
                  />
                </svg>
                New Version
              </button>
            )}
          </div>

          {/* OKR Card */}
          <div
            style={{
              background: 'white',
              borderRadius: '20px',
              padding: '24px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '16px',
              }}
            >
              <h3 style={{ fontWeight: 600, color: '#1f2937' }}>
                {isEditing ? 'Edit OKR' : 'Your OKR'}
              </h3>
              <div
                style={{
                  padding: '6px 14px',
                  borderRadius: '8px',
                  background: verdictStyle.bg,
                  color: verdictStyle.text,
                  fontSize: '0.875rem',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <span>{verdictStyle.icon}</span>
                {currentSubmission.verdict || 'Pending'}
              </div>
            </div>

            {isEditing ? (
              <div>
                <textarea
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  style={{
                    width: '100%',
                    height: '200px',
                    padding: '16px',
                    borderRadius: '12px',
                    border: '1px solid #e5e7eb',
                    fontSize: '0.95rem',
                    resize: 'none',
                    outline: 'none',
                    fontFamily: 'inherit',
                    lineHeight: 1.6,
                  }}
                />
                <div style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
                  <button
                    onClick={() => {
                      setIsEditing(false);
                      setEditText(currentSubmission.raw_input);
                    }}
                    style={{
                      padding: '12px 24px',
                      borderRadius: '10px',
                      border: '1px solid #e5e7eb',
                      background: 'white',
                      fontWeight: 500,
                      cursor: 'pointer',
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSubmitNewVersion}
                    disabled={editText.length < 20}
                    style={{
                      flex: 1,
                      padding: '12px 24px',
                      borderRadius: '10px',
                      border: 'none',
                      background:
                        editText.length >= 20
                          ? 'linear-gradient(135deg, #00adef 0%, #0095d0 100%)'
                          : '#e5e7eb',
                      color: editText.length >= 20 ? 'white' : '#9ca3af',
                      fontWeight: 500,
                      cursor: editText.length >= 20 ? 'pointer' : 'not-allowed',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                    }}
                  >
                    <svg
                      style={{ width: '18px', height: '18px' }}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                    Submit & Validate
                  </button>
                </div>
              </div>
            ) : (
              <pre
                style={{
                  whiteSpace: 'pre-wrap',
                  fontFamily: 'inherit',
                  fontSize: '0.95rem',
                  color: '#374151',
                  lineHeight: 1.7,
                  margin: 0,
                }}
              >
                {currentSubmission.raw_input}
              </pre>
            )}
          </div>

          {/* Report Card */}
          {currentSubmission.report_markdown && (
            <div
              style={{
                background: 'white',
                borderRadius: '20px',
                padding: '24px',
                boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
                flex: 1,
              }}
            >
              <h3
                style={{
                  fontWeight: 600,
                  color: '#1f2937',
                  marginBottom: '20px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                }}
              >
                <svg
                  style={{ width: '20px', height: '20px', color: '#00adef' }}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
                Validation Report
              </h3>
              <div
                style={{
                  maxHeight: '500px',
                  overflowY: 'auto',
                  paddingRight: '8px',
                }}
              >
                <MarkdownRenderer content={currentSubmission.report_markdown} />
              </div>
            </div>
          )}
        </div>

        {/* Right Panel - Chat */}
        {showChat && (
          <div
            style={{
              background: 'white',
              borderRadius: '20px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
              display: 'flex',
              flexDirection: 'column',
              height: 'calc(100vh - 128px)',
              position: 'sticky',
              top: '80px',
            }}
          >
            {/* Chat Header */}
            <div
              style={{
                padding: '16px 20px',
                borderBottom: '1px solid #f0f0f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '10px',
                    background: 'linear-gradient(135deg, #00adef 0%, #0095d0 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <svg
                    style={{ width: '18px', height: '18px', color: 'white' }}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                    />
                  </svg>
                </div>
                <div>
                  <h4 style={{ fontWeight: 600, color: '#1f2937', fontSize: '0.95rem' }}>
                    OKR Coach
                  </h4>
                  <p style={{ fontSize: '0.75rem', color: '#6b7280' }}>
                    Ask for help improving your OKRs
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowChat(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#9ca3af',
                  padding: '4px',
                }}
              >
                <svg
                  style={{ width: '20px', height: '20px' }}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            {/* Messages */}
            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  style={{
                    alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
                    maxWidth: '90%',
                  }}
                >
                  <div
                    style={{
                      padding: '12px 16px',
                      borderRadius:
                        msg.role === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                      background:
                        msg.role === 'user'
                          ? 'linear-gradient(135deg, #00adef 0%, #0095d0 100%)'
                          : '#fef3c7',
                      color: msg.role === 'user' ? 'white' : '#92400e',
                      fontSize: '0.9rem',
                      lineHeight: 1.6,
                    }}
                  >
                    {msg.content}
                  </div>
                </div>
              ))}
              {isSending && (
                <div style={{ alignSelf: 'flex-start', maxWidth: '85%' }}>
                  <div
                    style={{
                      padding: '12px 16px',
                      borderRadius: '16px 16px 16px 4px',
                      background: '#f3f4f6',
                      display: 'flex',
                      gap: '4px',
                    }}
                  >
                    <div
                      style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        background: '#9ca3af',
                        animation: 'bounce 1s infinite',
                      }}
                    />
                    <div
                      style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        background: '#9ca3af',
                        animation: 'bounce 1s infinite 0.2s',
                      }}
                    />
                    <div
                      style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        background: '#9ca3af',
                        animation: 'bounce 1s infinite 0.4s',
                      }}
                    />
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Input */}
            <div
              style={{
                padding: '16px',
                borderTop: '1px solid #f0f0f0',
                display: 'flex',
                gap: '12px',
              }}
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleSendMessage()}
                placeholder="Ask about your OKRs..."
                style={{
                  flex: 1,
                  padding: '12px 16px',
                  borderRadius: '12px',
                  border: '1px solid #e5e7eb',
                  fontSize: '0.9rem',
                  outline: 'none',
                }}
              />
              <button
                onClick={handleSendMessage}
                disabled={!chatInput.trim() || isSending}
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '12px',
                  border: 'none',
                  background: chatInput.trim()
                    ? 'linear-gradient(135deg, #00adef 0%, #0095d0 100%)'
                    : '#e5e7eb',
                  color: 'white',
                  cursor: chatInput.trim() ? 'pointer' : 'not-allowed',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <svg
                  style={{ width: '20px', height: '20px' }}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
                  />
                </svg>
              </button>
            </div>
          </div>
        )}

        {/* Chat Toggle Button (when hidden) */}
        {!showChat && (
          <button
            onClick={() => setShowChat(true)}
            style={{
              position: 'fixed',
              bottom: '24px',
              right: '24px',
              width: '56px',
              height: '56px',
              borderRadius: '50%',
              border: 'none',
              background: 'linear-gradient(135deg, #00adef 0%, #0095d0 100%)',
              color: 'white',
              cursor: 'pointer',
              boxShadow: '0 4px 12px rgba(0, 173, 239, 0.4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <svg
              style={{ width: '24px', height: '24px' }}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
              />
            </svg>
          </button>
        )}
      </main>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes bounce {
          0%, 80%, 100% { transform: translateY(0); }
          40% { transform: translateY(-6px); }
        }
      `}</style>
    </div>
  );
};

export default SessionPage;
