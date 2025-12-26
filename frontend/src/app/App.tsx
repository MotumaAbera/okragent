import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { UserProvider } from './contexts/UserContext';
import Sidebar from './components/Sidebar';
import NewSessionPage from './pages/NewSessionPage';
import SessionPage from './pages/SessionPage';
import WelcomePage from './pages/WelcomePage';
import EmailRecoveryPrompt from './components/EmailRecoveryPrompt';

const App: React.FC = () => {
  return (
    <UserProvider>
      <BrowserRouter>
        <div style={{ display: 'flex', minHeight: '100vh' }}>
          {/* Sidebar */}
          <Sidebar />

          {/* Main Content */}
          <div style={{ flex: 1, background: 'linear-gradient(135deg, #f8fafc 0%, #f0f9ff 100%)' }}>
            <Routes>
              <Route path="/" element={<WelcomePage />} />
              <Route path="/new" element={<NewSessionPage />} />
              <Route path="/session/:sessionId" element={<SessionPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </div>
        
        {/* Email Recovery Prompt Modal */}
        <EmailRecoveryPrompt />
      </BrowserRouter>
    </UserProvider>
  );
};

export default App;
