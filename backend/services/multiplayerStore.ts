export interface RoomUser {
  userId: string;
  name: string;
  email: string;
}

export interface RoomPlayer extends RoomUser {
  socketId: string | null;
  progress: number;
  wpm: number;
  accuracy: number;
  isFinished: boolean;
  joinedAt: number;
}

export interface RoomState {
  roomCode: string;
  hostUserId: string;
  status: 'waiting' | 'countdown' | 'active' | 'finished';
  text: string;
  players: RoomPlayer[];
  countdown: number | null;
  startedAt: number | null;
  createdAt: number;
  timeLimitSeconds: number;
  winnerUserId: string | null;
  finishedReason: 'all_finished' | 'time_up' | 'player_left' | null;
}

const ROOM_CODE_LENGTH = 6;
const MAX_PLAYERS = 2;
const MATCH_TIME_LIMIT_SECONDS = 120;

const multiplayerTexts = [
  'Typing races reward focus, rhythm, and calm hands under pressure. Stay steady, trust your pace, and let accuracy guide your speed to the finish line.',
  'A great multiplayer match feels like a sprint and a puzzle at the same time. Clean keystrokes, consistent timing, and quick recovery usually decide the winner.',
  'Fast typing is not only about moving quickly. The best performances come from reading ahead, staying relaxed, and keeping mistakes small before they spread.'
];

const rooms = new Map<string, RoomState>();

const randomText = () => multiplayerTexts[Math.floor(Math.random() * multiplayerTexts.length)];

const generateRoomCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';

  for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }

  return code;
};

const createUniqueRoomCode = () => {
  let roomCode = generateRoomCode();

  while (rooms.has(roomCode)) {
    roomCode = generateRoomCode();
  }

  return roomCode;
};

export const sanitizeRoom = (room: RoomState) => ({
  roomCode: room.roomCode,
  hostUserId: room.hostUserId,
  status: room.status,
  text: room.text,
  countdown: room.countdown,
  startedAt: room.startedAt,
  createdAt: room.createdAt,
  timeLimitSeconds: room.timeLimitSeconds,
  winnerUserId: room.winnerUserId,
  finishedReason: room.finishedReason,
  players: room.players.map((player) => ({
    userId: player.userId,
    name: player.name,
    progress: player.progress,
    wpm: player.wpm,
    accuracy: player.accuracy,
    isFinished: player.isFinished,
    isOnline: Boolean(player.socketId),
    joinedAt: player.joinedAt,
  })),
});

export const createRoom = (user: RoomUser) => {
  const roomCode = createUniqueRoomCode();
  const room: RoomState = {
    roomCode,
    hostUserId: user.userId,
    status: 'waiting',
    text: randomText(),
    players: [{
      ...user,
      socketId: null,
      progress: 0,
      wpm: 0,
      accuracy: 100,
      isFinished: false,
      joinedAt: Date.now(),
    }],
    countdown: null,
    startedAt: null,
    createdAt: Date.now(),
    timeLimitSeconds: MATCH_TIME_LIMIT_SECONDS,
    winnerUserId: null,
    finishedReason: null,
  };

  rooms.set(roomCode, room);
  return room;
};

export const getRoom = (roomCode: string) => rooms.get(roomCode.toUpperCase());

export const joinRoom = (roomCode: string, user: RoomUser) => {
  const normalizedRoomCode = roomCode.toUpperCase();
  const room = rooms.get(normalizedRoomCode);

  if (!room) {
    throw new Error('Room not found');
  }

  const existingPlayer = room.players.find((player) => player.userId === user.userId);
  if (existingPlayer) {
    existingPlayer.name = user.name;
    existingPlayer.email = user.email;
    return room;
  }

  if (room.players.length >= MAX_PLAYERS) {
    throw new Error('Room is full');
  }

  if (room.status === 'finished') {
    throw new Error('Match already finished');
  }

  room.players.push({
    ...user,
    socketId: null,
    progress: 0,
    wpm: 0,
    accuracy: 100,
    isFinished: false,
    joinedAt: Date.now(),
  });

  return room;
};

export const attachSocketToRoom = (roomCode: string, userId: string, socketId: string) => {
  const room = getRoom(roomCode);

  if (!room) {
    throw new Error('Room not found');
  }

  const player = room.players.find((entry) => entry.userId === userId);
  if (!player) {
    throw new Error('Player not found in room');
  }

  player.socketId = socketId;
  return room;
};

export const detachSocket = (socketId: string) => {
  for (const room of rooms.values()) {
    const player = room.players.find((entry) => entry.socketId === socketId);
    if (player) {
      player.socketId = null;
      return room;
    }
  }

  return null;
};

export const shouldStartCountdown = (room: RoomState) => (
  room.status === 'waiting' &&
  room.players.length === MAX_PLAYERS &&
  room.players.every((player) => Boolean(player.socketId))
);

export const setCountdown = (roomCode: string, countdown: number | null) => {
  const room = getRoom(roomCode);
  if (!room) {
    return null;
  }

  room.status = countdown === null ? room.status : 'countdown';
  room.countdown = countdown;
  return room;
};

export const startMatch = (roomCode: string) => {
  const room = getRoom(roomCode);
  if (!room) {
    return null;
  }

  room.status = 'active';
  room.startedAt = Date.now();
  room.countdown = null;
  room.finishedReason = null;
  room.winnerUserId = null;
  room.players = room.players.map((player) => ({
    ...player,
    progress: 0,
    wpm: 0,
    accuracy: 100,
    isFinished: false,
  }));

  return room;
};

export const updatePlayerProgress = (
  roomCode: string,
  userId: string,
  progress: number,
  wpm: number,
  accuracy: number,
) => {
  const room = getRoom(roomCode);
  if (!room) {
    return null;
  }

  const player = room.players.find((entry) => entry.userId === userId);
  if (!player) {
    return null;
  }

  player.progress = Math.max(0, Math.min(100, progress));
  player.wpm = Math.max(0, wpm);
  player.accuracy = Math.max(0, Math.min(100, accuracy));

  return room;
};

export const markPlayerFinished = (roomCode: string, userId: string, wpm: number, accuracy: number, progress = 100) => {
  const room = getRoom(roomCode);
  if (!room) {
    return null;
  }

  const player = room.players.find((entry) => entry.userId === userId);
  if (!player) {
    return null;
  }

  player.isFinished = true;
  player.progress = Math.max(player.progress, progress);
  player.wpm = Math.max(player.wpm, wpm);
  player.accuracy = accuracy;

  return room;
};

export const allPlayersFinished = (room: RoomState) => room.players.length === MAX_PLAYERS && room.players.every((player) => player.isFinished);

const comparePlayers = (a: RoomPlayer, b: RoomPlayer) => {
  if (b.wpm !== a.wpm) {
    return b.wpm - a.wpm;
  }

  if (b.accuracy !== a.accuracy) {
    return b.accuracy - a.accuracy;
  }

  if (b.progress !== a.progress) {
    return b.progress - a.progress;
  }

  return a.joinedAt - b.joinedAt;
};

export const finalizeRoom = (roomCode: string, reason: 'all_finished' | 'time_up' | 'player_left') => {
  const room = getRoom(roomCode);
  if (!room) {
    return null;
  }

  if (room.status === 'finished' && room.finishedReason) {
    return room;
  }

  room.status = 'finished';
  room.countdown = null;
  room.finishedReason = reason;

  const rankedPlayers = [...room.players].sort(comparePlayers);
  room.winnerUserId = rankedPlayers[0]?.userId ?? null;

  return room;
};

export const removeRoom = (roomCode: string) => {
  rooms.delete(roomCode.toUpperCase());
};
