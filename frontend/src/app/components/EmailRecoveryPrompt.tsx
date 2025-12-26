import React, { useState } from 'react';
import { useUser } from '../contexts/UserContext';

const EmailRecoveryPrompt: React.FC = () => {
  const { showEmailPrompt, setShowEmailPrompt, registerEmail } = useUser();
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
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-8">
      <div 
        className="bg-white rounded-3xl shadow-2xl animate-fadeIn w-full max-w-xl overflow-hidden"
        style={{ boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)' }}
      >
        {success ? (
          /* Success State */
          <div className="p-16 text-center">
            <div className="w-24 h-24 bg-green-50 rounded-full flex items-center justify-center mx-auto mb-8">
              <svg className="w-12 h-12 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h3 className="text-3xl font-bold text-gray-800 mb-4">Email Saved!</h3>
            <p className="text-gray-500 text-lg">You can now recover your OKRs anytime.</p>
          </div>
        ) : (
          <>
            {/* Header with gradient background */}
            <div 
              className="px-12 py-14 text-center"
              style={{ background: 'linear-gradient(135deg, #00adef 0%, #0088cc 100%)' }}
            >
              {/* <div className="w-20 h-20 bg-white/20 backdrop-blur rounded-2xl flex items-center justify-center mx-auto mb-6">
                <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div> */}
              <br />
              <h2 className="text-3xl font-bold text-white mb-3">
                Protect Your Work
              </h2>
              <p className="text-white/80 text-lg">
                Add a recovery email to keep your OKRs safe
                <br/>
              </p>
              <br />
            </div>

            {/* Body */}
            <div className="px-12 py-10 text-center">
              {/* Info box */}
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 mb-10 flex items-start gap-5">
                <div className="w-10 h-10 bg-amber-400 rounded-xl flex items-center justify-center flex-shrink-0">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                
                <p className="text-amber-800 text-base leading-relaxed">
                  Without a recovery email, you'll lose access to your OKR sessions if you clear your browser data.
                </p>
              </div>
              <br />

              {/* Form */}
              <form onSubmit={handleSubmit}>
                <div className="mb-8">
                  <label htmlFor="recovery-email" className="block text-base font-semibold text-gray-700 mb-3">
                    Your Email Address
                  </label>
                  <input
                    type="email"
                    id="recovery-email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full px-5 py-5 rounded-xl border-2 border-gray-200 text-lg outline-none focus:border-[#00adef] transition-colors"
                    disabled={isSubmitting}
                    autoFocus
                  />
                  {error && (
                    <p className="text-red-500 text-sm mt-3 flex items-center gap-2">
                      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                      {error}
                    </p>
                  )}
                </div>
                <br />
                <div className="flex flex-col gap-4">
                  <button
                    type="submit"
                    disabled={isSubmitting || !email.trim()}
                    className={`w-full py-5 rounded-xl font-semibold text-lg transition-all
                      ${isSubmitting || !email.trim()
                        ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                        : 'bg-[#00adef] text-white hover:bg-[#0095d0] shadow-lg shadow-[#00adef]/30 cursor-pointer'}
                    `}
                  >
                    {isSubmitting ? (
                      <span className="flex items-center justify-center gap-3">
                        <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Saving...
                      </span>
                    ) : (
                      'Save Email'
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleSkip}
                    className="w-full py-4 rounded-xl font-medium text-gray-500 text-lg hover:text-gray-700 hover:bg-gray-100 transition-colors"
                  >
                    Maybe later
                  </button>
                </div>
              </form>

              {/* Footer note */}
              <p className="text-sm text-gray-400 text-center mt-10">
                We only use this for account recovery.
              </p>
              <br />
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default EmailRecoveryPrompt;

