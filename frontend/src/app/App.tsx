import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import NewSessionPage from './pages/NewSessionPage';
import SessionPage from './pages/SessionPage';
import WelcomePage from './pages/WelcomePage';

const App: React.FC = () => {
  return (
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
    </BrowserRouter>
  );
};

export default App;
