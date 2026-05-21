import { Request, Response } from 'express';
import Result from '../models/Result';

export const saveResult = async (req: any, res: Response) => {
  try {
    const result = await Result.create({
      user: req.user.id,
      ...req.body
    });
    res.status(201).json(result);
  } catch (error) {
    res.status(500).json({ message: 'Failed to save result' });
  }
};

export const getUserResults = async (req: any, res: Response) => {
  try {
    const results = await Result.find({ user: req.user.id }).sort({ createdAt: -1 });
    res.json(results);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch results' });
  }
};