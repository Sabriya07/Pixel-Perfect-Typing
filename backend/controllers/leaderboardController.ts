import { Request, Response } from 'express';
import Result from '../models/Result';
import Match from '../models/Match';

export const getLeaderboard = async (req: Request, res: Response) => {
  const { mode = 'test', limit = '10', scope = 'solo' } = req.query;

  try {
    if (scope === 'multiplayer') {
      const leaderboard = await Match.aggregate([
        {
          $match: {
            status: 'finished',
          }
        },
        { $unwind: '$players' },
        {
          $group: {
            _id: '$players.user',
            name: { $first: '$players.name' },
            wins: {
              $sum: {
                $cond: ['$players.isWinner', 1, 0]
              }
            },
            averageWpm: { $avg: '$players.wpm' },
            matchesPlayed: { $sum: 1 },
            bestAccuracy: { $max: '$players.accuracy' },
          }
        },
        {
          $project: {
            _id: 0,
            userId: '$_id',
            name: 1,
            wins: 1,
            matchesPlayed: 1,
            averageWpm: { $round: ['$averageWpm', 0] },
            bestAccuracy: 1,
          }
        },
        { $sort: { wins: -1, averageWpm: -1, bestAccuracy: -1 } },
        { $limit: Number(limit) }
      ]);

      return res.json(leaderboard);
    }

    const leaderboard = await Result.find({ mode: mode as string })
      .sort({ wpm: -1, accuracy: -1, errors: 1 })
      .limit(Number(limit))
      .populate('user', 'name');
    res.json(leaderboard);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch leaderboard' });
  }
};
