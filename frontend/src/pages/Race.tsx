import { useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import io from 'socket.io-client';

const socketUrl = `${window.location.protocol}//${window.location.hostname}:5000`;
const socket = io(socketUrl, { autoConnect: true });

interface RacePlayer {
  userId: string;
  name: string;
  progress: number;
  wpm: number;
  accuracy: number;
  isFinished: boolean;
  isOnline: boolean;
  joinedAt: number;
}

interface RaceRoom {
  roomCode: string;
  hostUserId: string;
  status: 'waiting' | 'countdown' | 'active' | 'finished';
  text: string;
  countdown: number | null;
  startedAt: number | null;
  createdAt: number;
  timeLimitSeconds: number;
  winnerUserId: string | null;
  finishedReason: 'all_finished' | 'time_up' | 'player_left' | null;
  players: RacePlayer[];
}

interface MatchFinishedPayload {
  room: RaceRoom;
  winnerUserId: string | null;
  finishedReason: RaceRoom['finishedReason'];
  players: Array<RacePlayer & { isWinner: boolean }>;
}

const defaultStats = {
  input: '',
  wpm: 0,
  accuracy: 100,
  progress: 0,
};

const Race = () => {
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [room, setRoom] = useState<RaceRoom | null>(null);
  const [matchResult, setMatchResult] = useState<MatchFinishedPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [input, setInput] = useState(defaultStats.input);
  const [wpm, setWpm] = useState(defaultStats.wpm);
  const [accuracy, setAccuracy] = useState(defaultStats.accuracy);
  const [progress, setProgress] = useState(defaultStats.progress);
  const [timeLeft, setTimeLeft] = useState(0);
  const [socketConnected, setSocketConnected] = useState(socket.connected);

  const inputRef = useRef<HTMLInputElement>(null);
  const hasSubmittedFinish = useRef(false);

  const token = localStorage.getItem('token');
  const userId = localStorage.getItem('userId');

  const resetLocalRaceState = () => {
    setInput(defaultStats.input);
    setWpm(defaultStats.wpm);
    setAccuracy(defaultStats.accuracy);
    setProgress(defaultStats.progress);
    setTimeLeft(0);
    hasSubmittedFinish.current = false;
  };

  const joinSocketRoom = (nextRoomCode: string) => {
    if (!token) {
      return;
    }

    socket.emit('joinRace', { roomCode: nextRoomCode, token });
  };

  const createRoom = async () => {
    if (!token) {
      setError('Please log in before creating a multiplayer room.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await axios.post('/api/rooms/create', {}, {
        headers: { Authorization: `Bearer ${token}` },
      });

      setRoom(response.data);
      setMatchResult(null);
      resetLocalRaceState();
      setRoomCodeInput(response.data.roomCode);
      joinSocketRoom(response.data.roomCode);
    } catch (err) {
      setError(axios.isAxiosError(err) ? err.response?.data?.message || 'Unable to create room.' : 'Unable to create room.');
    } finally {
      setLoading(false);
    }
  };

  const joinRoom = async () => {
    if (!token) {
      setError('Please log in before joining a multiplayer room.');
      return;
    }

    const normalizedRoomCode = roomCodeInput.trim().toUpperCase();
    if (!normalizedRoomCode) {
      setError('Enter a room code to join.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await axios.post('/api/rooms/join', { roomCode: normalizedRoomCode }, {
        headers: { Authorization: `Bearer ${token}` },
      });

      setRoom(response.data);
      setMatchResult(null);
      resetLocalRaceState();
      setRoomCodeInput(response.data.roomCode);
      joinSocketRoom(response.data.roomCode);
    } catch (err) {
      setError(axios.isAxiosError(err) ? err.response?.data?.message || 'Unable to join room.' : 'Unable to join room.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const handleConnect = () => {
      setSocketConnected(true);
      setError('');
    };

    const handleDisconnect = () => {
      setSocketConnected(false);
    };

    const handleRoomState = (nextRoom: RaceRoom) => {
      setRoom(nextRoom);

      if (nextRoom.status === 'waiting') {
        setMatchResult(null);
      }

      if (nextRoom.status === 'active') {
        setMatchResult(null);
        if (!nextRoom.startedAt) {
          return;
        }

        setTimeLeft(Math.max(nextRoom.timeLimitSeconds - Math.floor((Date.now() - nextRoom.startedAt) / 1000), 0));
        window.setTimeout(() => inputRef.current?.focus(), 150);
      }
    };

    const handleMatchFinished = (payload: MatchFinishedPayload) => {
      setRoom(payload.room);
      setMatchResult(payload);
    };

    const handleRoomError = (payload: { message: string }) => {
      setError(payload.message);
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('roomState', handleRoomState);
    socket.on('matchFinished', handleMatchFinished);
    socket.on('roomError', handleRoomError);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('roomState', handleRoomState);
      socket.off('matchFinished', handleMatchFinished);
      socket.off('roomError', handleRoomError);
    };
  }, []);

  useEffect(() => {
    if (!room || room.status !== 'active' || !room.startedAt) {
      return;
    }

    const tick = () => {
      const elapsedSeconds = Math.floor((Date.now() - room.startedAt!) / 1000);
      setTimeLeft(Math.max(room.timeLimitSeconds - elapsedSeconds, 0));
    };

    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [room?.roomCode, room?.status, room?.startedAt, room?.timeLimitSeconds]);

  useEffect(() => {
    if (room?.status === 'countdown') {
      resetLocalRaceState();
    }

    if (room?.status === 'finished') {
      hasSubmittedFinish.current = true;
    }
  }, [room?.status]);

  const currentPlayer = useMemo(
    () => room?.players.find((player) => player.userId === userId) ?? null,
    [room, userId]
  );

  const opponent = useMemo(
    () => room?.players.find((player) => player.userId !== userId) ?? null,
    [room, userId]
  );

  const finishRace = (finalInput: string, finalWpm: number, finalAccuracy: number, finalProgress: number) => {
    if (!room || hasSubmittedFinish.current) {
      return;
    }

    hasSubmittedFinish.current = true;
    socket.emit('finishRace', {
      roomCode: room.roomCode,
      wpm: finalWpm,
      accuracy: finalAccuracy,
      progress: finalProgress,
    });
    setInput(finalInput);
  };

  const handleTyping = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!room || room.status !== 'active' || !room.startedAt) {
      return;
    }

    let nextValue = event.target.value;
    if (nextValue.length > room.text.length) {
      nextValue = nextValue.slice(0, room.text.length);
    }

    const elapsedMinutes = Math.max((Date.now() - room.startedAt) / 60000, 1 / 60000);
    let correctCharacters = 0;

    for (let index = 0; index < nextValue.length; index += 1) {
      if (nextValue[index] === room.text[index]) {
        correctCharacters += 1;
      }
    }

    const nextAccuracy = nextValue.length > 0 ? Math.round((correctCharacters / nextValue.length) * 100) : 100;
    const nextWpm = Math.round((correctCharacters / 5) / elapsedMinutes);
    const nextProgress = room.text.length > 0 ? Math.min(Math.round((nextValue.length / room.text.length) * 100), 100) : 0;

    setInput(nextValue);
    setAccuracy(nextAccuracy);
    setWpm(nextWpm);
    setProgress(nextProgress);

    socket.emit('updateProgress', {
      roomCode: room.roomCode,
      progress: nextProgress,
      wpm: nextWpm,
      accuracy: nextAccuracy,
    });

    if (nextValue.length === room.text.length) {
      finishRace(nextValue, nextWpm, nextAccuracy, 100);
    }
  };

  const leaveRoomView = () => {
    setRoom(null);
    setMatchResult(null);
    setError('');
    setRoomCodeInput('');
    resetLocalRaceState();
  };

  const leaderboardRows = matchResult?.players ?? (room?.players.map((player) => ({
    ...player,
    isWinner: player.userId === room.winnerUserId,
  })) ?? []);

  return (
    <div className="page-shell multiplayer-shell">
      <h1 className="page-title">Multiplayer Typing Race</h1>
      <p className="panel-copy multiplayer-intro">
        Create a room, share the code, and race live against one other player on the same text.
      </p>
      <div className={`socket-status ${socketConnected ? 'connected' : 'disconnected'}`}>
        <span className="socket-status-dot" />
        <span>{socketConnected ? 'Realtime server connected' : 'Realtime server disconnected'}</span>
      </div>

      {!token ? (
        <div className="panel-card panel-card-center">
          <p className="panel-copy">Login is required for multiplayer rooms because matches are tracked to your account.</p>
        </div>
      ) : !room ? (
        <div className="multiplayer-grid">
          <div className="panel-card multiplayer-card">
            <h2 className="multiplayer-title">Create Room</h2>
            <p className="panel-copy">Start a private head-to-head room and share the code with a friend.</p>
            <button type="button" className="btn btn-primary multiplayer-action" onClick={createRoom} disabled={loading}>
              {loading ? 'Creating...' : 'Create Room'}
            </button>
          </div>

          <div className="panel-card multiplayer-card">
            <h2 className="multiplayer-title">Join Room</h2>
            <p className="panel-copy">Enter the six-character room code to join an existing match.</p>
            <input
              type="text"
              maxLength={6}
              value={roomCodeInput}
              onChange={(event) => setRoomCodeInput(event.target.value.toUpperCase())}
              className="form-input room-code-input"
              placeholder="ROOM01"
            />
            <button type="button" className="btn btn-secondary multiplayer-action" onClick={joinRoom} disabled={loading}>
              {loading ? 'Joining...' : 'Join Room'}
            </button>
          </div>
        </div>
      ) : (
        <div className="multiplayer-room-layout">
          <div className="leaderboard-card multiplayer-room-card">
            <div className="leaderboard-header multiplayer-room-header">
              <div>
                <div className="multiplayer-title">Room {room.roomCode}</div>
                <div className="multiplayer-subtitle">{room.status === 'waiting' ? 'Waiting for second player' : room.status === 'countdown' ? 'Match starting soon' : room.status === 'active' ? 'Race in progress' : 'Match finished'}</div>
              </div>
              <button type="button" className="btn btn-secondary" onClick={leaveRoomView}>Leave View</button>
            </div>

            <div className="multiplayer-summary-grid">
              {room.players.map((player) => (
                <div key={player.userId} className={`summary-card multiplayer-player-card ${player.userId === userId ? 'current-player-card' : ''}`}>
                  <span className="summary-label">{player.userId === userId ? 'You' : 'Opponent'}</span>
                  <strong className="summary-value summary-player-name">{player.name}</strong>
                  <div className="multiplayer-stat-line">Online: <span>{player.isOnline ? 'Yes' : 'No'}</span></div>
                  <div className="multiplayer-stat-line">WPM: <span>{player.wpm}</span></div>
                  <div className="multiplayer-stat-line">Accuracy: <span>{player.accuracy}%</span></div>
                  <div className="race-progress-track">
                    <div className="race-progress-fill" style={{ width: `${player.progress}%` }} />
                  </div>
                  <div className="multiplayer-stat-line">Progress: <span>{player.progress}%</span></div>
                </div>
              ))}
            </div>

            {room.status === 'waiting' && (
              <div className="panel-card panel-card-center waiting-room-panel">
                <p className="panel-copy">Share room code <strong>{room.roomCode}</strong> with another player. The countdown begins automatically when both players connect.</p>
              </div>
            )}

            {room.status === 'countdown' && (
              <div className="countdown-panel">
                <div className="countdown-number">{room.countdown ?? 0}</div>
                <p className="panel-copy">Both players are ready. Get your hands on the keyboard.</p>
              </div>
            )}

            {(room.status === 'active' || room.status === 'finished') && (
              <div className="typing-card multiplayer-typing-card">
                <div className="stats-bar multiplayer-stats-bar">
                  <div>Time Left: <span>{timeLeft}s</span></div>
                  <div>Your WPM: <span>{wpm}</span></div>
                  <div>Your Accuracy: <span>{accuracy}%</span></div>
                  <div>Your Progress: <span>{progress}%</span></div>
                </div>

                <div className="text-display multiplayer-text-display">
                  {room.text.split('').map((char, index) => {
                    const isTyped = index < input.length;
                    const isCorrect = isTyped && input[index] === char;
                    const isCurrent = room.status === 'active' && index === input.length;

                    return (
                      <span
                        key={`${char}-${index}`}
                        className={isCurrent ? 'current' : isCorrect ? 'correct' : isTyped ? 'incorrect' : 'pending'}
                      >
                        {char}
                      </span>
                    );
                  })}
                </div>

                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={handleTyping}
                  disabled={room.status !== 'active' || Boolean(matchResult)}
                  className="hidden-input"
                  placeholder={room.status === 'active' ? 'Type here to race...' : 'Waiting for result...'}
                />
              </div>
            )}

            {matchResult && (
              <div className="panel-card multiplayer-result-panel">
                <h2 className="multiplayer-title">
                  {matchResult.winnerUserId === userId ? 'You won the race' : matchResult.winnerUserId ? 'Opponent won the race' : 'Race complete'}
                </h2>
                <p className="panel-copy">Finished because: {(matchResult.finishedReason || 'all_finished').replace('_', ' ')}</p>

                <div className="leaderboard-card history-card">
                  <div className="leaderboard-header">Final Match Result</div>
                  <table className="leaderboard-table">
                    <thead>
                      <tr>
                        <th>Player</th>
                        <th>WPM</th>
                        <th>Accuracy</th>
                        <th>Progress</th>
                        <th>Result</th>
                      </tr>
                    </thead>
                    <tbody>
                      {leaderboardRows.map((player) => (
                        <tr key={player.userId}>
                          <td>{player.name}{player.userId === userId ? ' (You)' : ''}</td>
                          <td><strong>{player.wpm}</strong></td>
                          <td>{player.accuracy}%</td>
                          <td>{player.progress}%</td>
                          <td>{player.isWinner ? 'Winner' : 'Runner-up'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          <div className="panel-card multiplayer-side-card">
            <h2 className="multiplayer-title">Match Notes</h2>
            <p className="panel-copy">Text stays identical for both players, progress updates live through Socket.IO, and final results are stored automatically for the multiplayer leaderboard.</p>
            <div className="multiplayer-side-info">
              <div className="multiplayer-stat-line">Players joined: <span>{room.players.length}/2</span></div>
              <div className="multiplayer-stat-line">Room host: <span>{room.hostUserId === userId ? 'You' : room.players.find((player) => player.userId === room.hostUserId)?.name || 'Unknown'}</span></div>
              <div className="multiplayer-stat-line">Opponent: <span>{opponent?.name || 'Waiting...'}</span></div>
              <div className="multiplayer-stat-line">Current status: <span>{room.status}</span></div>
              <div className="multiplayer-stat-line">Timer: <span>{room.timeLimitSeconds}s</span></div>
              <div className="multiplayer-stat-line">Your latest server progress: <span>{currentPlayer?.progress ?? 0}%</span></div>
            </div>
          </div>
        </div>
      )}

      {error && <p className="form-error multiplayer-error">{error}</p>}
    </div>
  );
};

export default Race;
