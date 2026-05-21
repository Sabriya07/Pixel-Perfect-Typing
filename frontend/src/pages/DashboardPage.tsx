import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';

interface DashboardResult {
  _id: string;
  wpm: number;
  accuracy: number;
  mode: 'practice' | 'test';
  errors: number;
  timeTaken?: number;
  createdAt: string;
}

const DashboardPage = () => {
  const [results, setResults] = useState<DashboardResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('token');

    if (!token) {
      setLoading(false);
      return;
    }

    axios.get('/api/results', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => setResults(res.data))
      .catch(() => setError('Unable to load your typing history right now.'))
      .finally(() => setLoading(false));
  }, []);

  const summary = useMemo(() => {
    if (results.length === 0) {
      return {
        totalSessions: 0,
        bestWpm: 0,
        averageAccuracy: 0,
        averageErrors: 0,
      };
    }

    const totalAccuracy = results.reduce((sum, item) => sum + item.accuracy, 0);
    const totalErrors = results.reduce((sum, item) => sum + (item.errors || 0), 0);

    return {
      totalSessions: results.length,
      bestWpm: Math.max(...results.map((item) => item.wpm)),
      averageAccuracy: Math.round(totalAccuracy / results.length),
      averageErrors: (totalErrors / results.length).toFixed(1),
    };
  }, [results]);

  const token = localStorage.getItem('token');

  return (
    <div className="page-shell">
      <h1 className="page-title">Your Typing Dashboard</h1>

      {!token ? (
        <div className="panel-card panel-card-center">
          <p className="panel-copy">Log in to see your saved sessions, average accuracy, and best speed.</p>
          <p className="panel-accent">Your dashboard starts filling in as soon as you save results.</p>
        </div>
      ) : loading ? (
        <div className="panel-card panel-card-center">
          <p className="panel-copy">Loading your results...</p>
        </div>
      ) : error ? (
        <div className="panel-card panel-card-center">
          <p className="panel-copy">{error}</p>
        </div>
      ) : (
        <>
          <div className="stats-grid">
            <div className="summary-card">
              <span className="summary-label">Sessions</span>
              <strong className="summary-value">{summary.totalSessions}</strong>
            </div>
            <div className="summary-card">
              <span className="summary-label">Best WPM</span>
              <strong className="summary-value">{summary.bestWpm}</strong>
            </div>
            <div className="summary-card">
              <span className="summary-label">Avg Accuracy</span>
              <strong className="summary-value">{summary.averageAccuracy}%</strong>
            </div>
            <div className="summary-card">
              <span className="summary-label">Avg Errors</span>
              <strong className="summary-value">{summary.averageErrors}</strong>
            </div>
          </div>

          <div className="leaderboard-card history-card">
            <div className="leaderboard-header">Recent Sessions</div>
            {results.length === 0 ? (
              <div className="leaderboard-empty">No saved sessions yet. Complete a test while logged in to populate this page.</div>
            ) : (
              <table className="leaderboard-table">
                <thead>
                  <tr>
                    <th>Mode</th>
                    <th>WPM</th>
                    <th>Accuracy</th>
                    <th>Errors</th>
                    <th>Time</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {results.slice(0, 8).map((entry) => (
                    <tr key={entry._id}>
                      <td className="mode-pill-cell">
                        <span className={`mode-pill mode-${entry.mode}`}>{entry.mode}</span>
                      </td>
                      <td><strong>{entry.wpm}</strong></td>
                      <td>{entry.accuracy}%</td>
                      <td>{entry.errors ?? 0}</td>
                      <td>{entry.timeTaken ?? 0}s</td>
                      <td>{new Date(entry.createdAt).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default DashboardPage;
