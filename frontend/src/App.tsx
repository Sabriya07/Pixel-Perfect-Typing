import { useState } from 'react';
import './App.css';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import Test from './pages/Test';
import Race from './pages/Race';
import DashboardPage from './pages/DashboardPage';
import Leaderboard from './pages/Leaderboard';
import AuthModal from './components/AuthModal';
import ResultPopup from './components/ResultPopup';
import type { TypingResult } from './components/TypingTest';

function App() {
  const [currentPage, setCurrentPage] = useState<'home' | 'test' | 'race' | 'dashboard' | 'leaderboard'>('home');
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [resultData, setResultData] = useState<TypingResult | null>(null);

  const handleTestComplete = (data: TypingResult) => {
    setResultData(data);
    setShowResult(true);
  };

  return (
    <div className="app-container">
      <Navbar 
        currentPage={currentPage} 
        setCurrentPage={setCurrentPage} 
        showLogin={() => setShowAuthModal(true)} 
      />
      
      <div className="main-content">
        {currentPage === 'home' && <Home setCurrentPage={setCurrentPage} />}
        {currentPage === 'test' && <Test onTestComplete={handleTestComplete} />}
        {currentPage === 'race' && <Race />}
        {currentPage === 'dashboard' && <DashboardPage />}
        {currentPage === 'leaderboard' && <Leaderboard />}
      </div>

      <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />
      
      {showResult && resultData && (
        <ResultPopup 
          data={resultData} 
          onClose={() => setShowResult(false)} 
        />
      )}
    </div>
  );
}

export default App;
