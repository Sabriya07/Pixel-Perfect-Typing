import mongoose from 'mongoose';

const resultSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  wpm: { type: Number, required: true },
  accuracy: { type: Number, required: true },
  rawWpm: { type: Number, default: 0 },
  mode: { type: String, enum: ['practice', 'test'], required: true },
  duration: { type: Number },
  timeTaken: { type: Number, default: 0 },
  errors: { type: Number, default: 0 },
}, { timestamps: true });

export default mongoose.model('Result', resultSchema);
