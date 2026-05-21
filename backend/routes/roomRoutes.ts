import express from 'express';
import { createGameRoom, getGameRoom, getMatchResult, joinGameRoom } from '../controllers/roomController';
import { protect } from '../middleware/auth';

const router = express.Router();

router.post('/create', protect, createGameRoom);
router.post('/join', protect, joinGameRoom);
router.get('/:roomCode', protect, getGameRoom);
router.get('/:roomCode/result', protect, getMatchResult);

export default router;
