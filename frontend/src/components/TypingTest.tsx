import { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';

export interface TypingResult {
  wpm: number;
  accuracy: number;
  timeTaken: number;
  errors: number;
  mistakes: Record<string, number>;
  mode: 'practice' | 'test';
}

interface TypingTestProps {
  onTestComplete: (data: TypingResult) => void;
}

const TypingTest = ({ onTestComplete }: TypingTestProps) => {
  const [sessionMode, setSessionMode] = useState<'practice' | 'test'>('test');
  const [text, setText] = useState("");
  const [input, setInput] = useState("");
  const [startTime, setStartTime] = useState<number | null>(null);
  const [wpm, setWpm] = useState(0);
  const [accuracy, setAccuracy] = useState(100);
  const [errors, setErrors] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [redFlash, setRedFlash] = useState(false);
  const [timeElapsed, setTimeElapsed] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const practiceRef = useRef<HTMLDivElement>(null);

  // Live Timer
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (startTime && !isFinished) {
      interval = setInterval(() => {
        setTimeElapsed(Math.floor((Date.now() - startTime) / 1000));
      }, 200);
    }
    return () => clearInterval(interval);
  }, [startTime, isFinished]);

  // Load text
  useEffect(() => {
    if (sessionMode === 'test') {
      axios.get('https://api.quotable.io/random?minLength=120')
        .then(res => setText(res.data.content))
        .catch(() => setText("The quick brown fox jumps over the lazy dog."));
    } else {
      setText("main attractions include landscapes such as the Ramble and Lake or Hallett Nature Sanctuary. It is by far the most important source of energy for life on Earth. The wars extinguished the");
    }
  }, [sessionMode]);

  const isGuest = !localStorage.getItem('token');

  const calculateStats = useCallback((currentInput: string) => {
    if (!startTime) return;

    const elapsed = (Date.now() - startTime) / 60000;
    const typedLen = currentInput.length;

    let correct = 0;
    for (let i = 0; i < Math.min(typedLen, text.length); i++) {
      if (currentInput[i] === text[i]) correct++;
    }

    const currentWpm = elapsed > 0 ? Math.round((correct / 5) / elapsed) : 0;
    const currentAccuracy = typedLen > 0 ? Math.round((correct / typedLen) * 100) : 100;

    setWpm(currentWpm);
    setAccuracy(currentAccuracy);
    setErrors(typedLen - correct);
  }, [startTime, text]);

  // Sound effects
  const playSound = (isCorrect: boolean) => {
    try {
      const audio = new Audio(isCorrect 
        ? 'https://freesound.org/data/previews/66/66930_931655-lq.mp3'  // soft click
        : 'https://freesound.org/data/previews/341/341695_3248244-lq.mp3' // error beep
      );
      audio.volume = 0.4;
      audio.play();
    } catch (e) {
      // Silent fail if sound doesn't work
    }
  };

  const handlePracticeKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (isFinished || sessionMode !== 'practice') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Tab') return;

    e.preventDefault();

    if (!startTime) setStartTime(Date.now());

    let nextValue = input;

    if (e.key === 'Backspace') {
      nextValue = input.slice(0, -1);
    } else if (e.key.length === 1) {
      nextValue = input + e.key;
      const isCorrect = e.key === text[input.length];
      playSound(isCorrect);

      if (!isCorrect) {
        setRedFlash(true);
        setTimeout(() => setRedFlash(false), 800);
      }
    }

    setInput(nextValue);
    calculateStats(nextValue);

    if (nextValue.length >= text.length) {
      finishSession(nextValue);
    }
  };

  const handleInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isFinished || sessionMode === 'practice') return;

    let value = e.target.value;
    if (!startTime) setStartTime(Date.now());

    if (value.length > text.length) value = value.slice(0, text.length);
    setInput(value);
    calculateStats(value);

    if (value.length >= text.length) {
      finishSession(value);
    }
  };

  const finishSession = (finalInput: string) => {
    setIsFinished(true);
    const timeTaken = startTime ? Math.round((Date.now() - startTime) / 1000) : 0;

    const mistakes: Record<string, number> = {};
    for (let i = 0; i < Math.min(finalInput.length, text.length); i++) {
      if (finalInput[i] !== text[i]) {
        const char = finalInput[i] || '?';
        mistakes[char] = (mistakes[char] || 0) + 1;
      }
    }

    const result: TypingResult = {
      wpm,
      accuracy,
      timeTaken,
      errors,
      mistakes,
      mode: sessionMode
    };

    if (!isGuest) {
      axios.post('/api/results', result, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      }).catch(() => {});
    }

    onTestComplete(result);
  };

  const restart = () => {
    setInput("");
    setStartTime(null);
    setWpm(0);
    setAccuracy(100);
    setErrors(0);
    setIsFinished(false);
    setRedFlash(false);
    setTimeElapsed(0);
    if (sessionMode === 'practice') practiceRef.current?.focus();
    else inputRef.current?.focus();
  };

  return (
    <div className={`typing-card ${redFlash ? 'red-flash' : ''}`}>
      <div className="mode-selector">
        <button 
          onClick={() => { setSessionMode('test'); restart(); }}
          className={`mode-btn ${sessionMode === 'test' ? 'active' : ''}`}
        >
          Test Session
        </button>
        <button 
          onClick={() => { setSessionMode('practice'); restart(); }}
          className={`mode-btn ${sessionMode === 'practice' ? 'active' : ''}`}
        >
          Practice Session
        </button>
      </div>

      <div className="stats-bar">
        <div>WPM: <span>{wpm}</span></div>
        <div>Accuracy: <span>{accuracy}%</span></div>
        <div>Time: <span style={{ color: '#3b82f6', fontWeight: 700 }}>{timeElapsed}s</span></div>
        <div>Errors: <span style={{ color: '#ef4444' }}>{errors}</span></div>
      </div>

      {/* Paragraph with Beautiful Cursor */}
      <div
        ref={practiceRef}
        className="text-display"
        tabIndex={sessionMode === 'practice' ? 0 : -1}
        onKeyDown={sessionMode === 'practice' ? handlePracticeKeyDown : undefined}
      >
        {text.split('').map((char, i) => {
          const isTyped = i < input.length;
          const isCorrect = isTyped && input[i] === char;
          const isCurrent = i === input.length && sessionMode === 'practice';

          return (
            <span
              key={i}
              className={
                isCurrent ? 'current' :
                isCorrect ? 'correct' :
                isTyped ? 'incorrect' : 'pending'
              }
            >
              {char}
              {isCurrent && <span className="blinking-cursor">|</span>}
            </span>
          );
        })}

        {input.length >= text.length && sessionMode === 'practice' && (
          <span className="current">&nbsp;</span>
        )}
      </div>

      {sessionMode === 'test' && (
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={handleInput}
          onPaste={(e) => e.preventDefault()}
          disabled={isFinished}
          className="hidden-input"
          autoFocus
        />
      )}

      {isFinished && (
        <div style={{ marginTop: '35px', display: 'flex', gap: '15px' }}>
          <button onClick={restart} className="btn btn-primary">Try Again</button>
          <button onClick={() => window.location.reload()} className="btn btn-secondary">New Session</button>
        </div>
      )}
    </div>
  );
};

export default TypingTest;