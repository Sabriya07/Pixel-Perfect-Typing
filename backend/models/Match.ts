import mongoose from 'mongoose';

const matchPlayerSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true },
  wpm: { type: Number, default: 0 },
  accuracy: { type: Number, default: 0 },
  progress: { type: Number, default: 0 },
  completed: { type: Boolean, default: false },
  isWinner: { type: Boolean, default: false },
}, { _id: false });

const matchSchema = new mongoose.Schema({
  roomCode: { type: String, required: true, unique: true },
  text: { type: String, required: true },
  status: { type: String, enum: ['waiting', 'active', 'finished'], default: 'finished' },
  startedAt: { type: Date },
  finishedAt: { type: Date, default: Date.now },
  finishedReason: { type: String, enum: ['all_finished', 'time_up', 'player_left'], required: true },
  winner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  players: {
    type: [matchPlayerSchema],
    validate: {
      validator: (players: unknown[]) => players.length === 2,
      message: 'A multiplayer match must store exactly 2 players.'
    }
  }
}, { timestamps: true });

export default mongoose.model('Match', matchSchema);
