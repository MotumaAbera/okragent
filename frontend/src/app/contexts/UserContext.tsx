import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';

interface UserInfo {
  id: string;
  email: string | null;
  hasRecoveryEmail: boolean;
  isNewUser: boolean;
}

interface UserContextType {
  userId: string | null;
  userInfo: UserInfo | null;
  isLoading: boolean;
  isNewUser: boolean;
  showEmailPrompt: boolean;
  setShowEmailPrompt: (show: boolean) => void;
  registerEmail: (email: string) => Promise<void>;
  refreshUser: () => Promise<void>;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

const USER_ID_KEY = 'okr_anonymous_user_id';
const EMAIL_PROMPT_DISMISSED_KEY = 'okr_email_prompt_dismissed';

// Generate a UUID v4
function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

export function UserProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null>(null);
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isNewUser, setIsNewUser] = useState(false);
  const [showEmailPrompt, setShowEmailPrompt] = useState(false);

  // Initialize user on mount
  useEffect(() => {
    initializeUser();
  }, []);

  const initializeUser = async () => {
    setIsLoading(true);
    
    // Check localStorage for existing user ID
    let storedUserId = localStorage.getItem(USER_ID_KEY);
    let newUser = false;
    
    if (!storedUserId) {
      // Generate new anonymous user ID
      storedUserId = generateUUID();
      localStorage.setItem(USER_ID_KEY, storedUserId);
      newUser = true;
      setIsNewUser(true);
    }
    
    setUserId(storedUserId);
    
    // Fetch user info from backend
    try {
      const response = await fetch('/api/user/me', {
        headers: {
          'X-User-Id': storedUserId
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setUserInfo({
          id: data.id,
          email: data.email,
          hasRecoveryEmail: data.has_recovery_email,
          isNewUser: newUser
        });
        
        // Show email prompt for users who haven't dismissed it and don't have email
        const dismissed = localStorage.getItem(EMAIL_PROMPT_DISMISSED_KEY);
        if (!dismissed && !data.has_recovery_email) {
          // Delay showing prompt to not interrupt initial experience
          // Show after 3 seconds for new users, 5 seconds for returning users
          const delay = newUser ? 3000 : 5000;
          setTimeout(() => setShowEmailPrompt(true), delay);
        }
      }
    } catch (error) {
      console.error('Failed to fetch user info:', error);
      // Still set basic info even if fetch fails
      setUserInfo({
        id: storedUserId,
        email: null,
        hasRecoveryEmail: false,
        isNewUser: newUser
      });
    } finally {
      setIsLoading(false);
    }
  };

  const refreshUser = async () => {
    if (!userId) return;
    
    try {
      const response = await fetch('/api/user/me', {
        headers: {
          'X-User-Id': userId
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setUserInfo({
          id: data.id,
          email: data.email,
          hasRecoveryEmail: data.has_recovery_email,
          isNewUser: isNewUser
        });
      }
    } catch (error) {
      console.error('Failed to refresh user:', error);
    }
  };

  const registerEmail = async (email: string) => {
    if (!userId) throw new Error('No user ID');
    
    const response = await fetch('/api/user/recovery-email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Id': userId
      },
      body: JSON.stringify({ email })
    });
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail || 'Failed to register email');
    }
    
    // Refresh user info
    await refreshUser();
    
    // Mark prompt as handled
    localStorage.setItem(EMAIL_PROMPT_DISMISSED_KEY, 'true');
    setShowEmailPrompt(false);
  };

  const handleSetShowEmailPrompt = (show: boolean) => {
    setShowEmailPrompt(show);
    if (!show) {
      // User dismissed the prompt
      localStorage.setItem(EMAIL_PROMPT_DISMISSED_KEY, 'true');
    }
  };

  return (
    <UserContext.Provider
      value={{
        userId,
        userInfo,
        isLoading,
        isNewUser,
        showEmailPrompt,
        setShowEmailPrompt: handleSetShowEmailPrompt,
        registerEmail,
        refreshUser
      }}
    >
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  const context = useContext(UserContext);
  if (context === undefined) {
    throw new Error('useUser must be used within a UserProvider');
  }
  return context;
}

// Hook to get user ID for API calls
export function useUserId(): string | null {
  const { userId } = useUser();
  return userId;
}

