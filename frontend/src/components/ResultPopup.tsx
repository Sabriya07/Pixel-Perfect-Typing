import { useEffect } from 'react';

interface ResultPopupProps {
  data: {
    wpm: number;
    accuracy: number;
    timeTaken: number;
    errors: number;
    mistakes: Record<string, number>;
    mode: 'practice' | 'test';
  };
  onClose: () => void;
}

const ResultPopup = ({ data, onClose }: ResultPopupProps) => {
  const mistakes = data.mistakes || {};

  useEffect(() => {
    const timer = setTimeout(onClose, 8000);
    return () => clearTimeout(timer);
  }, [onClose]);

  const sortedMistakes = Object.entries(mistakes)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  return (
    <div className="result-popup">
      <div className="result-content">
        <h2 className="result-title">
          {data.mode === 'practice' ? 'Great practice session' : 'Excellent test session'}
        </h2>

        <div className="result-stats">
          <p>Time taken: <strong>{data.timeTaken} seconds</strong></p>
          <p>WPM: <strong className="highlight-text">{Math.round(data.wpm)}</strong></p>
          <p>Accuracy: <strong className="highlight-text">{Math.round(data.accuracy)}%</strong></p>
          <p>Errors: <strong className="error-text">{data.errors}</strong></p>
        </div>

        {sortedMistakes.length > 0 ? (
          <>
            <h3 className="result-subtitle">Most Frequent Mistakes</h3>
            <div className="mistake-list">
              {sortedMistakes.map(([letter, count]) => (
                <div key={letter} className="mistake-item">
                  <span className="mistake-label">"{letter === ' ' ? 'Space' : letter}"</span>
                  <span className="mistake-count">
                    {count} time{count > 1 ? 's' : ''}
                  </span>
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="result-success">Perfect. No mistakes this time.</p>
        )}

        <button onClick={onClose} className="btn btn-primary result-close-btn">
          Close and Try Again
        </button>
      </div>
    </div>
  );
};

export default ResultPopup;
