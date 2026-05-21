import { Request, Response } from 'express';
import User from '../models/User';
import Match from '../models/Match';
import { createRoom, getRoom, joinRoom, sanitizeRoom } from '../services/multiplayerStore';

interface AuthRequest extends Request {
  user?: {
    id: string;
  };
}

const getCurrentUser = async (userId: string) => {
  const user = await User.findById(userId).select('name email');
  if (!user) {
    throw new Error('User not found');
  }

  return {
    userId: String(user._id),
    name: user.name,
    email: user.email,
  };
};

export const createGameRoom = async (req: AuthRequest, res: Response) => {
  try {
    const currentUser = await getCurrentUser(req.user!.id);
    const room = createRoom(currentUser);
    res.status(201).json(sanitizeRoom(room));
  } catch (error) {
    res.status(500).json({ message: error instanceof Error ? error.message : 'Unable to create room' });
  }
};

export const joinGameRoom = async (req: AuthRequest, res: Response) => {
  const roomCode = req.body.roomCode?.trim().toUpperCase();

  if (!roomCode) {
    return res.status(400).json({ message: 'Room code is required' });
  }

  try {
    const currentUser = await getCurrentUser(req.user!.id);
    const room = joinRoom(roomCode, currentUser);
    res.json(sanitizeRoom(room));
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to join room';
    const statusCode = message === 'Room not found' ? 404 : 400;
    res.status(statusCode).json({ message });
  }
};

export const getGameRoom = async (req: AuthRequest, res: Response) => {
  const roomCode = req.params.roomCode?.trim().toUpperCase();

  if (!roomCode) {
    return res.status(400).json({ message: 'Room code is required' });
  }

  const room = getRoom(roomCode);

  if (!room) {
    return res.status(404).json({ message: 'Room not found' });
  }

  res.json(sanitizeRoom(room));
};

export const getMatchResult = async (req: AuthRequest, res: Response) => {
  const roomCode = req.params.roomCode?.trim().toUpperCase();

  if (!roomCode) {
    return res.status(400).json({ message: 'Room code is required' });
  }

  try {
    const match = await Match.findOne({ roomCode })
      .populate('winner', 'name')
      .populate('players.user', 'name');

    if (!match) {
      return res.status(404).json({ message: 'Match result not found yet' });
    }

    res.json(match);
  } catch (error) {
    res.status(500).json({ message: 'Unable to fetch match result' });
  }
};
