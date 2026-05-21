import { useState, useEffect } from 'react';
import axios from 'axios';

interface SoloLeaderboardEntry {
  user?: {
    name?: string;
  };
  wpm: number;
  accuracy: number;
  errors?: number;
  mode: 'test';
  createdAt: string;
}

interface MultiplayerLeaderboardEntry {
  userId: string;
  name: string;
  wins: number;
  averageWpm: number;
  matchesPlayed: number;
  bestAccuracy: number;
}

const Leaderboard = () => {
  const [scope, setScope] = useState<'solo' | 'multiplayer'>('multiplayer');
  const [leaderboard, setLeaderboard] = useState<SoloLeaderboardEntry[]>([]);
  const [multiplayerLeaderboard, setMultiplayerLeaderboard] = useState<MultiplayerLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    axios.get(`/api/leaderboard?${scope === 'solo' ? 'mode=test&scope=solo' : 'scope=multiplayer'}`)
      .then((res) => {
        if (scope === 'solo') {
          setLeaderboard(res.data);
        } else {
          setMultiplayerLeaderboard(res.data);
        }
      })
      .catch(() => {
        if (scope === 'solo') {
          setLeaderboard([]);
        } else {
          setMultiplayerLeaderboard([]);
        }
      })
      .finally(() => setLoading(false));
  }, [scope]);

  return (
    <div className="leaderboard-container">
      <h1 className="page-title">Global Leaderboard</h1>
      <div className="leaderboard-mode-switcher">
        <button type="button" className={`leaderboard-mode-btn ${scope === 'multiplayer' ? 'active' : ''}`} onClick={() => setScope('multiplayer')}>
          Multiplayer
        </button>
        <button type="button" className={`leaderboard-mode-btn ${scope === 'solo' ? 'active' : ''}`} onClick={() => setScope('solo')}>
          Solo Test
        </button>
      </div>

      <div className="leaderboard-card">
        <div className="leaderboard-header">
          {scope === 'multiplayer' ? 'Top Multiplayer Racers' : 'Top Typists - Test Mode'}
        </div>

        <table className="leaderboard-table">
          <thead>
            {scope === 'multiplayer' ? (
              <tr>
                <th>Rank</th>
                <th>Player</th>
                <th>Wins</th>
                <th>Avg WPM</th>
                <th>Matches</th>
                <th>Best Accuracy</th>
              </tr>
            ) : (
              <tr>
                <th>Rank</th>
                <th>Player</th>
                <th>WPM</th>
                <th>Accuracy</th>
                <th>Errors</th>
                <th>Date</th>
              </tr>
            )}
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="leaderboard-empty">Loading leaderboard...</td>
              </tr>
            ) : scope === 'multiplayer' && multiplayerLeaderboard.length > 0 ? (
              multiplayerLeaderboard.map((entry, index) => (
                <tr key={`${entry.userId}-${index}`}>
                  <td className={index === 0 ? 'rank-1' : index === 1 ? 'rank-2' : index === 2 ? 'rank-3' : ''}>#{index + 1}</td>
                  <td>{entry.name}</td>
                  <td><strong>{entry.wins}</strong></td>
                  <td>{entry.averageWpm}</td>
                  <td>{entry.matchesPlayed}</td>
                  <td>{entry.bestAccuracy}%</td>
                </tr>
              ))
            ) : scope === 'solo' && leaderboard.length > 0 ? (
              leaderboard.map((entry, index) => (
                <tr key={`${entry.createdAt}-${index}`}>
                  <td className={index === 0 ? 'rank-1' : index === 1 ? 'rank-2' : index === 2 ? 'rank-3' : ''}>#{index + 1}</td>
                  <td>{entry.user?.name || 'Anonymous'}</td>
                  <td><strong>{entry.wpm}</strong></td>
                  <td>{entry.accuracy}%</td>
                  <td>{entry.errors ?? 0}</td>
                  <td>{new Date(entry.createdAt).toLocaleDateString()}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={6} className="leaderboard-empty">
                  No leaderboard results available yet for this mode.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default Leaderboard;
