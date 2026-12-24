import mongoose from 'mongoose'

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['fan', 'admin'], default: 'fan' },
  avatar: { type: String, default: '' }
}, { timestamps: true })

const matchSchema = new mongoose.Schema({
  matchId: { type: String, required: true, unique: true },
  state: mongoose.Schema.Types.Mixed,
  teamA: mongoose.Schema.Types.Mixed,
  teamB: mongoose.Schema.Types.Mixed,
  status: { type: String, default: 'live' },
  currentInnings: { type: Number, default: 1 },
  score: { type: Number, default: 178 },
  wickets: { type: Number, default: 4 },
  legalBalls: { type: Number, default: 104 },
  target: { type: Number, default: 201 },
  currentBatsmen: mongoose.Schema.Types.Mixed,
  currentBowler: mongoose.Schema.Types.Mixed,
  lastSeq: { type: Number, default: 0 }
})

const ballSchema = new mongoose.Schema({
  matchId: { type: String, required: true, index: true },
  seq: { type: Number, required: true },
  innings: Number, over: Number, ball: Number,
  batter: mongoose.Schema.Types.Mixed, bowler: mongoose.Schema.Types.Mixed,
  runs: Number, extras: mongoose.Schema.Types.Mixed,
  totalRuns: Number, wicket: mongoose.Schema.Types.Mixed,
  isLegal: { type: Boolean, default: true },
  commentary: String, timestamp: { type: Date, default: Date.now }
})
ballSchema.index({ matchId: 1, seq: 1 }, { unique: true })

const predictionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true, trim: true, default: 'Unknown fan' },
  matchId: { type: String, required: true },
  innings: { type: Number, required: true },
  over: { type: Number, required: true },
  bucket: { type: String, enum: ['0-5', '6-10', '11+'], required: true },
  actualRuns: { type: Number, default: null },
  points: { type: Number, default: 0 },
  status: { type: String, enum: ['locked', 'scored'], default: 'locked' },
  createdAt: { type: Date, default: Date.now }
})
predictionSchema.index({ userId: 1, matchId: 1, innings: 1, over: 1 }, { unique: true })

const chatSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true, trim: true, default: 'Unknown fan' },
  matchId: { type: String, required: true },
  text: { type: String, required: true, maxlength: 500 },
  createdAt: { type: Date, default: Date.now }
})
chatSchema.index({ matchId: 1, createdAt: -1 })

export const User = mongoose.model('User', userSchema)
export const Match = mongoose.model('Match', matchSchema)
export const Ball = mongoose.model('Ball', ballSchema)
export const Prediction = mongoose.model('Prediction', predictionSchema)
export const Chat = mongoose.model('Chat', chatSchema)
