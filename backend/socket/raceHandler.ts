import { Server, Socket } from 'socket.io';
import jwt, { JwtPayload } from 'jsonwebtoken';
import Match from '../models/Match';
import {
  allPlayersFinished,
  attachSocketToRoom,
  detachSocket,
  finalizeRoom,
  getRoom,
  markPlayerFinished,
  removeRoom,
  sanitizeRoom,
  setCountdown,
  shouldStartCountdown,
  startMatch,
  updatePlayerProgress,
} from '../services/multiplayerStore';

interface JoinRacePayload {
  roomCode: string;
  token: string;
}

interface UpdateProgressPayload {
  roomCode: string;
  progress: number;
  wpm: number;
  accuracy: number;
}

interface FinishRacePayload {
  roomCode: string;
  wpm: number;
  accuracy: number;
  progress?: number;
}

interface TokenPayload extends JwtPayload {
  id: string;
}

const countdownTimers = new Map<string, NodeJS.Timeout>();
const matchTimers = new Map<string, NodeJS.Timeout>();
const cleanupTimers = new Map<string, NodeJS.Timeout>();

const emitRoomState = (io: Server, roomCode: string) => {
  const room = getRoom(roomCode);
  if (!room) {
    return;
  }

  io.to(roomCode).emit('roomState', sanitizeRoom(room));
};

const clearRoomTimers = (roomCode: string) => {
  const countdownTimer = countdownTimers.get(roomCode);
  if (countdownTimer) {
    clearInterval(countdownTimer);
    countdownTimers.delete(roomCode);
  }

  const matchTimer = matchTimers.get(roomCode);
  if (matchTimer) {
    clearTimeout(matchTimer);
    matchTimers.delete(roomCode);
  }
};

const scheduleRoomCleanup = (roomCode: string) => {
  const existingTimer = cleanupTimers.get(roomCode);
  if (existingTimer) {
    clearTimeout(existingTimer);
  }

  const cleanupTimer = setTimeout(() => {
    removeRoom(roomCode);
    cleanupTimers.delete(roomCode);
  }, 5 * 60 * 1000);

  cleanupTimers.set(roomCode, cleanupTimer);
};

const getUserIdFromToken = (token: string) => {
  const decoded = jwt.verify(token, process.env.JWT_SECRET!) as TokenPayload | string;

  if (typeof decoded === 'string' || !decoded.id) {
    throw new Error('Invalid token');
  }

  return decoded.id;
};

const persistMatch = async (roomCode: string) => {
  const room = getRoom(roomCode);

  if (!room || room.players.length < 2 || room.status !== 'finished' || !room.finishedReason) {
    return null;
  }

  return Match.findOneAndUpdate(
    { roomCode },
    {
      roomCode,
      text: room.text,
      status: 'finished',
      startedAt: room.startedAt ? new Date(room.startedAt) : undefined,
      finishedAt: new Date(),
      finishedReason: room.finishedReason,
      winner: room.winnerUserId,
      players: room.players.map((player) => ({
        user: player.userId,
        name: player.name,
        wpm: player.wpm,
        accuracy: player.accuracy,
        progress: player.progress,
        completed: player.isFinished,
        isWinner: player.userId === room.winnerUserId,
      })),
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
};

const finalizeAndBroadcast = async (io: Server, roomCode: string, reason: 'all_finished' | 'time_up' | 'player_left') => {
  const room = finalizeRoom(roomCode, reason);
  if (!room) {
    return;
  }

  clearRoomTimers(roomCode);
  await persistMatch(roomCode);
  emitRoomState(io, roomCode);

  io.to(roomCode).emit('matchFinished', {
    room: sanitizeRoom(room),
    winnerUserId: room.winnerUserId,
    finishedReason: room.finishedReason,
    players: room.players.map((player) => ({
      userId: player.userId,
      name: player.name,
      wpm: player.wpm,
      accuracy: player.accuracy,
      progress: player.progress,
      isWinner: player.userId === room.winnerUserId,
      isFinished: player.isFinished,
    })),
  });

  scheduleRoomCleanup(roomCode);
};

const beginCountdown = (io: Server, roomCode: string) => {
  if (countdownTimers.has(roomCode)) {
    return;
  }

  const seededRoom = setCountdown(roomCode, 3);
  if (!seededRoom) {
    return;
  }

  emitRoomState(io, roomCode);

  const timer = setInterval(() => {
    const room = getRoom(roomCode);

    if (!room || room.status === 'finished') {
      clearRoomTimers(roomCode);
      return;
    }

    if (room.players.some((player) => !player.socketId)) {
      room.status = 'waiting';
      room.countdown = null;
      clearRoomTimers(roomCode);
      emitRoomState(io, roomCode);
      return;
    }

    if ((room.countdown ?? 0) > 1) {
      setCountdown(roomCode, (room.countdown ?? 0) - 1);
      emitRoomState(io, roomCode);
      return;
    }

    clearInterval(timer);
    countdownTimers.delete(roomCode);

    const activeRoom = startMatch(roomCode);
    if (!activeRoom) {
      return;
    }

    emitRoomState(io, roomCode);
    io.to(roomCode).emit('matchStarted', {
      room: sanitizeRoom(activeRoom),
      startedAt: activeRoom.startedAt,
    });

    const matchTimer = setTimeout(() => {
      void finalizeAndBroadcast(io, roomCode, 'time_up');
    }, activeRoom.timeLimitSeconds * 1000);

    matchTimers.set(roomCode, matchTimer);
  }, 1000);

  countdownTimers.set(roomCode, timer);
};

export const handleTypingRace = (socket: Socket, io: Server) => {
  socket.on('joinRace', ({ roomCode, token }: JoinRacePayload) => {
    try {
      const userId = getUserIdFromToken(token);
      const room = attachSocketToRoom(roomCode.toUpperCase(), userId, socket.id);

      socket.data.userId = userId;
      socket.data.roomCode = room.roomCode;
      socket.join(room.roomCode);

      emitRoomState(io, room.roomCode);

      if (shouldStartCountdown(room)) {
        beginCountdown(io, room.roomCode);
      }
    } catch (error) {
      socket.emit('roomError', {
        message: error instanceof Error ? error.message : 'Unable to join race socket',
      });
    }
  });

  socket.on('updateProgress', ({ roomCode, progress, wpm, accuracy }: UpdateProgressPayload) => {
    const userId = socket.data.userId as string | undefined;
    if (!userId) {
      return;
    }

    const room = updatePlayerProgress(roomCode.toUpperCase(), userId, progress, wpm, accuracy);
    if (!room) {
      return;
    }

    emitRoomState(io, room.roomCode);
  });

  socket.on('finishRace', ({ roomCode, wpm, accuracy, progress = 100 }: FinishRacePayload) => {
    const userId = socket.data.userId as string | undefined;
    if (!userId) {
      return;
    }

    const room = markPlayerFinished(roomCode.toUpperCase(), userId, wpm, accuracy, progress);
    if (!room) {
      return;
    }

    emitRoomState(io, room.roomCode);

    if (allPlayersFinished(room)) {
      void finalizeAndBroadcast(io, room.roomCode, 'all_finished');
    }
  });

  socket.on('disconnect', () => {
    const room = detachSocket(socket.id);
    if (!room) {
      return;
    }

    if (room.status === 'active' && room.players.length === 2) {
      void finalizeAndBroadcast(io, room.roomCode, 'player_left');
      return;
    }

    if (room.status === 'countdown') {
      room.status = 'waiting';
      room.countdown = null;
      clearRoomTimers(room.roomCode);
    }

    emitRoomState(io, room.roomCode);
  });
};
