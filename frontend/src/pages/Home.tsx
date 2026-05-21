import { BarChart3, Keyboard, Swords, Trophy } from 'lucide-react';
import '../App.css';

interface HomeProps {
  setCurrentPage: (page: 'home' | 'test' | 'race' | 'dashboard' | 'leaderboard') => void;
}

const Home = ({ setCurrentPage }: HomeProps) => {
  return (
    <div className="home-hero">
      <h1 className="home-title">Master Your Typing Skills</h1>
      <p className="home-subtitle">
        Fun, fast, and cheerful typing practice with real-time feedback.
      </p>

      <div className="feature-grid">
        <button type="button" className="feature-card" onClick={() => setCurrentPage('test')}>
          <div className="feature-icon" aria-hidden="true">
            <Keyboard size={52} strokeWidth={2.2} />
          </div>
          <div className="feature-title">Practice / Test</div>
          <p className="feature-copy">
            Choose between free Practice mode or structured Test mode.
          </p>
        </button>

        <button type="button" className="feature-card" onClick={() => setCurrentPage('dashboard')}>
          <div className="feature-icon" aria-hidden="true">
            <BarChart3 size={52} strokeWidth={2.2} />
          </div>
          <div className="feature-title">Your Progress</div>
          <p className="feature-copy">
            Track your improvement and review your typing history.
          </p>
        </button>

        <button type="button" className="feature-card" onClick={() => setCurrentPage('race')}>
          <div className="feature-icon" aria-hidden="true">
            <Swords size={52} strokeWidth={2.2} />
          </div>
          <div className="feature-title">Multiplayer Race</div>
          <p className="feature-copy">
            Open a room, invite another player with a code, and race live.
          </p>
        </button>

        <button type="button" className="feature-card" onClick={() => setCurrentPage('leaderboard')}>
          <div className="feature-icon" aria-hidden="true">
            <Trophy size={52} strokeWidth={2.2} />
          </div>
          <div className="feature-title">Leaderboard</div>
          <p className="feature-copy">
            Compare your speed and accuracy with other typists.
          </p>
        </button>
      </div>
    </div>
  );
};

export default Home;
