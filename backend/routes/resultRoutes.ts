import express from 'express';
import { saveResult, getUserResults } from '../controllers/resultController';
import { protect } from '../middleware/auth';

const router = express.Router();

router.post('/', protect, saveResult);
router.get('/', protect, getUserResults);

export default router;