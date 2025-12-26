import React, { useState } from 'react';
import { useUser } from '../contexts/UserContext';

const EmailRecoveryPrompt: React.FC = () => {
  const { showEmailPrompt, setShowEmailPrompt, registerEmail, userInfo } = useUser();
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  if (!showEmailPrompt) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      await registerEmail(email);
      setSuccess(true);
      setTimeout(() => {
        setShowEmailPrompt(false);
      }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to register email');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSkip = () => {
    setShowEmailPrompt(false);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl animate-fadeIn">
        {success ? (
          <div className="text-center py-4">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h3 className="text-xl font-bold text-gray-800 mb-2">Email Saved!</h3>
            <p className="text-gray-600">You can use this email to recover your data.</p>
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-gradient-to-br from-primary to-blue-700 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-gray-800 mb-2">
                Protect Your Work
              </h2>
              <p className="text-gray-600">
                Add a recovery email to access your OKRs from any device or if you clear your browser data.
              </p>
            </div>

            {/* Warning */}
            <div className="bg-orange-50 border border-orange-200 rounded-xl p-4 mb-6">
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 bg-orange-400 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className="text-white text-sm font-bold">!</span>
                </div>
                <p className="text-sm text-orange-800">
                  Without a recovery email, clearing your browser data will <strong>permanently delete</strong> access to your OKR sessions.
                </p>
              </div>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="recovery-email" className="block text-sm font-medium text-gray-700 mb-1">
                  Recovery Email
                </label>
                <input
                  type="email"
                  id="recovery-email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your.email@example.com"
                  className="w-full p-3 rounded-xl border border-gray-200 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
                  disabled={isSubmitting}
                />
                {error && (
                  <p className="text-red-600 text-sm mt-1">{error}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting || !email.trim()}
                className={`w-full p-4 rounded-xl font-semibold text-white transition-all
                  ${isSubmitting || !email.trim()
                    ? 'bg-gray-300 cursor-not-allowed'
                    : 'bg-gradient-to-r from-primary to-blue-700 hover:shadow-lg cursor-pointer'}
                `}
              >
                {isSubmitting ? (
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Saving...
                  </div>
                ) : (
                  'Save Recovery Email'
                )}
              </button>

              <button
                type="button"
                onClick={handleSkip}
                className="w-full p-3 rounded-xl font-medium text-gray-600 hover:bg-gray-100 transition-colors"
              >
                Skip for now
              </button>
            </form>

            {/* Note */}
            <p className="text-xs text-gray-500 text-center mt-4">
              We'll only use this email for account recovery. No spam, ever.
            </p>
          </>
        )}
      </div>
    </div>
  );
};

export default EmailRecoveryPrompt;

