import dotenv from 'dotenv'
import { fileURLToPath } from 'node:url'
import express from 'express'
import cors from 'cors'
import rateLimit from 'express-rate-limit'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import { createServer } from 'node:http'
import { Server } from 'socket.io'
import { body, validationResult } from 'express-validator'
import { User, Match, Ball, Prediction, Chat } from './models.js'

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) })

const app = express()
const httpServer = createServer(app)
const allowedOrigins = [
  process.env.CLIENT_URL,
  'https://krikbuzzlive-indol.vercel.app',
  'https://krikbuzzlive-mocha.vercel.app'
].filter(Boolean)

const corsOptions = {
  origin(origin, callback) {
    if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin) || /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)) {
      callback(null, true)
      return
    }
    callback(new Error('Origin not allowed'))
  },
  credentials: true
}

const io = new Server(httpServer, { cors: corsOptions })

app.use(cors(corsOptions))
app.use(express.json({ limit: '100kb' }))

app.options('*', cors(corsOptions))

app.get('/', (req, res) => {
  res.json({ status: 'ok', service: 'Krikbuzz Live API' })
})

const PORT = Number(process.env.PORT || 5000)
const JWT_SECRET = process.env.JWT_SECRET || 'krikbuzz-dev-secret'
const mongoEnabled = Boolean(process.env.MONGO_URI)
const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase()
const adminPassword = process.env.ADMIN_PASSWORD
let mongoReady = false

if (!adminEmail || !adminPassword) {
  throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD must be set in the environment')
}

if (mongoEnabled) {
  try {
    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 3000 })
    mongoReady = true
    console.log('MongoDB connected')
  } catch (error) {
    console.warn(`MongoDB unavailable: ${error.message}. Using in-memory store.`)
  }
}

const users = new Map()
const balls = new Map()
const predictions = new Map()
const chats = []
const chatTimes = new Map()
const seedAdminPassword = await bcrypt.hash(adminPassword, 10)
users.set(adminEmail, {
  id: 'admin-1',
  name: 'Match Admin',
  email: adminEmail,
  password: seedAdminPassword,
  role: 'admin',
  avatar: 'https://api.dicebear.com/9.x/initials/svg?seed=Match%20Admin',
  createdAt: new Date()
})

if (mongoReady) {
  await User.updateOne(
    { email: adminEmail },
    {
      $set: {
        name: 'Match Admin',
        email: adminEmail,
        password: seedAdminPassword,
        role: 'admin',
        avatar: 'https://api.dicebear.com/9.x/initials/svg?seed=Match%20Admin'
      }
    },
    { upsert: true }
  )
}

const bowlerLineup = [
  { name: 'M. Starc', balls: 0, overs: '0.0', wickets: 0, runs: 0, economy: '0.00' },
  { name: 'P. Cummins', balls: 0, overs: '0.0', wickets: 0, runs: 0, economy: '0.00' },
  { name: 'A. Zampa', balls: 0, overs: '0.0', wickets: 0, runs: 0, economy: '0.00' },
  { name: 'G. Maxwell', balls: 0, overs: '0.0', wickets: 0, runs: 0, economy: '0.00' },
  { name: 'M. Stoinis', balls: 0, overs: '0.0', wickets: 0, runs: 0, economy: '0.00' },
  { name: 'J. Hazlewood', balls: 0, overs: '0.0', wickets: 0, runs: 0, economy: '0.00' }
]

const demo = {
  matchId: 'demo',
  teamA: {
    name: 'India',
    short: 'IND',
    color: '#1d56a8',
    logo: 'IND',
    score: 178,
    wickets: 4,
    squad: [
      { name: 'Rohit Sharma', role: 'Batter' },
      { name: 'S. Gill', role: 'Batter' },
      { name: 'Virat Kohli', role: 'Batter' },
      { name: 'S. Yadav', role: 'Batter' },
      { name: 'R. Pant', role: 'Wicket-keeper' },
      { name: 'H. Pandya', role: 'All-rounder' },
      { name: 'R. Jadeja', role: 'All-rounder' },
      { name: 'A. Patel', role: 'Bowler' },
      { name: 'Kuldeep Yadav', role: 'Bowler' },
      { name: 'J. Bumrah', role: 'Bowler' },
      { name: 'M. Siraj', role: 'Bowler' }
    ]
  },
  teamB: {
    name: 'Australia',
    short: 'AUS',
    color: '#d9a528',
    logo: 'AUS',
    score: 200,
    wickets: 6,
    squad: [
      { name: 'T. Head', role: 'Batter' },
      { name: 'D. Warner', role: 'Batter' },
      { name: 'M. Marsh', role: 'All-rounder' },
      { name: 'G. Maxwell', role: 'All-rounder' },
      { name: 'S. Smith', role: 'Batter' },
      { name: 'J. Inglis', role: 'Wicket-keeper' },
      { name: 'M. Stoinis', role: 'All-rounder' },
      { name: 'P. Cummins', role: 'Bowler' },
      { name: 'M. Starc', role: 'Bowler' },
      { name: 'A. Zampa', role: 'Bowler' },
      { name: 'J. Hazlewood', role: 'Bowler' }
    ]
  },
  status: 'live',
  currentInnings: 1,
  score: 0,
  wickets: 0,
  legalBalls: 0,
  target: 201,
  currentBatsmen: [
    { name: 'S. Gill', runs: 0, balls: 0, fours: 0, sixes: 0, strikeRate: '0.00' },
    { name: 'Rohit Sharma', runs: 0, balls: 0, fours: 0, sixes: 0, strikeRate: '0.00' }
  ],
  strikerIndex: 0,
  currentBowler: bowlerLineup[0],
  currentBowlerIndex: 0,
  bowlerBallsInOver: 0,
  partnershipRuns: 0,
  partnershipBalls: 0,
  partnershipPlayers: ['S. Gill', 'Rohit Sharma'],
  nextBatterIndex: 2,
  lastSeq: 0,
  inningsEnded: false,
  result: null
}

const batterStats = new Map(
  demo.teamA.squad.map((player, index) => [player.name, {
    lineupNumber: index + 1,
    name: player.name,
    role: player.role,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    wicket: null,
    strikeRate: '0.00'
  }])
)

async function persistMatchState() {
  if (!mongoReady) return

  try {
    await Match.updateOne(
      { matchId: 'demo' },
      {
        matchId: 'demo',
        state: {
          demo: JSON.parse(JSON.stringify(demo)),
          batterStats: [...batterStats.values()].map(item => JSON.parse(JSON.stringify(item))),
          bowlerLineup: bowlerLineup.map(item => JSON.parse(JSON.stringify(item)))
        }
      },
      { upsert: true }
    )
  } catch (error) {
    console.warn(`Could not persist match state: ${error.message}`)
  }
}

async function restoreMatchState() {
  if (!mongoReady) return

  try {
    const saved = await Match.findOne({ matchId: 'demo' }).lean()
    if (!saved?.state?.demo) return

    Object.assign(demo, JSON.parse(JSON.stringify(saved.state.demo)))

    if (Array.isArray(saved.state.bowlerLineup)) {
      bowlerLineup.splice(0, bowlerLineup.length, ...saved.state.bowlerLineup)
      demo.currentBowler = bowlerLineup[demo.currentBowlerIndex] || bowlerLineup[0]
    }

    if (Array.isArray(saved.state.batterStats)) {
      batterStats.clear()
      saved.state.batterStats.forEach(item => batterStats.set(item.name, item))
    }
  } catch (error) {
    console.warn(`Could not restore match state: ${error.message}`)
  }
}

async function restorePredictions() {
  if (!mongoReady) return

  try {
    const saved = await Prediction.find({ matchId: 'demo' }).lean()
    predictions.clear()
    for (const item of saved) {
      const userId = item.userId?.toString()
      const prediction = {
        userId,
        name: item.name,
        matchId: item.matchId,
        innings: item.innings,
        over: item.over,
        bucket: item.bucket,
        actualRuns: item.actualRuns ?? null,
        points: item.points || 0,
        status: item.status || 'locked'
      }
      predictions.set(`${userId}:${prediction.innings}:${prediction.over}`, prediction)
    }
  } catch (error) {
    console.warn(`Could not restore predictions: ${error.message}`)
  }
}

await restoreMatchState()
await restorePredictions()
if (mongoReady) await persistMatchState()

function oversText(legalBalls) {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`
}

function runRate(score, legalBalls) {
  return legalBalls ? (score * 6 / legalBalls).toFixed(2) : '0.00'
}

function ballsText(legalBalls) {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`
}

function matchSnapshot() {
  const overs = oversText(demo.legalBalls)
  const ballsLeft = 120 - demo.legalBalls
  return {
    ...demo,
    overs,
    runRate: runRate(demo.score, demo.legalBalls),
    requiredRunRate: ballsLeft > 0 ? ((demo.target - demo.score) * 6 / ballsLeft).toFixed(2) : '0.00',
    ballsLeft,
    partnership: {
      runs: demo.partnershipRuns,
      balls: demo.partnershipBalls,
      ballsText: ballsText(demo.partnershipBalls),
      players: demo.partnershipPlayers
    },
    lastDeliveries: [...balls.values()].slice(-6).reverse(),
    battingScorecard: [...batterStats.values()],
    bowlingScorecard: bowlerLineup.map((bowler, index) => ({ ...bowler, lineupNumber: index + 1 }))
  }
}

function signToken(user) {
  return jwt.sign({ sub: user.id, name: user.name, role: user.role }, JWT_SECRET, { expiresIn: '7d' })
}

async function findUserByEmail(email) {
  if (mongoReady) return User.findOne({ email: email.toLowerCase() })
  return users.get(email.toLowerCase()) || null
}

async function findUserById(id) {
  if (mongoReady) {
    try { return await User.findById(id).lean() }
    catch { return null }
  }
  return [...users.values()].find(user => user.id === id) || null
}

async function createUser(payload) {
  if (mongoReady) return User.create(payload)
  const id = `u-${users.size + 1}`
  const user = { id, ...payload, createdAt: new Date() }
  users.set(payload.email.toLowerCase(), user)
  return user
}

function auth(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer /, '')
  if (!token) return res.status(401).json({ error: 'Authentication required' })
  try {
    req.user = jwt.verify(token, JWT_SECRET)
    next()
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' })
  }
}

function publicUser(user) {
  return {
    id: user.id || user._id?.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    avatar: user.avatar || `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(user.name)}`
  }
}

async function persistBall(ball) {
  if (mongoReady) {
    try { await Ball.updateOne({ matchId: ball.matchId, seq: ball.seq }, ball, { upsert: true }) } catch {}
  }
  balls.set(ball.seq, ball)
  if (balls.size > 2000) balls.delete([...balls.keys()][0])
}

function fallbackCommentary(ball) {
  const batterName = ball.facedBatter?.name || ball.batter?.name
  const bowlerName = ball.bowler?.name
  if (ball.wicket?.type) return `${batterName || ball.wicket.player} is dismissed by ${bowlerName || 'the bowler'}! A huge moment in the contest.`
  if (ball.extras?.type === 'wide') return `${batterName ? `${batterName} does not face` : 'No batter faces'} the wide from ${bowlerName || 'the bowler'}`
  if (ball.extras?.type === 'no-ball') return `${batterName || 'The batter'} faces a no-ball from ${bowlerName || 'the bowler'}${ball.runs ? ` and takes ${ball.runs} run${ball.runs === 1 ? '' : 's'}` : ''}.`
  if (ball.runs === 6) return `${batterName || 'The batter'} connects cleanly and scores six against ${bowlerName || 'the bowler'}.`
  if (ball.runs === 4) return `${batterName || 'The batter'} finds the boundary for four against ${bowlerName || 'the bowler'}.`
  if (ball.runs === 0) return `${batterName || 'The batter'} is beaten and cannot score from ${bowlerName || 'the bowler'}'s delivery.`
  return `${batterName || 'The batter'} takes ${ball.runs} run${ball.runs === 1 ? '' : 's'} from ${bowlerName || 'the bowler'}.`
}

async function generateCommentary(ball) {
  if (!process.env.GROQ_API_KEY) return fallbackCommentary(ball)
  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${process.env.GROQ_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL || 'openai/gpt-oss-20b',
        messages: [
          { role: 'system', content: 'Write exactly one natural, concise cricket commentary sentence using only the supplied ball facts. Name the batter who faced or missed the delivery and the bowler. Clearly mention wides, no-balls, wickets, and runs. Do not invent fielders, pitch movement, or boundaries unless the facts establish them.' },
          { role: 'user', content: JSON.stringify(ball) }
        ],
        max_tokens: 40
      })
    })
    if (!response.ok) return fallbackCommentary(ball)
    const data = await response.json()
    return data.choices?.[0]?.message?.content?.trim() || fallbackCommentary(ball)
  } catch {
    return fallbackCommentary(ball)
  }
}

async function askGroq(messages, options = {}) {
  if (!process.env.GROQ_API_KEY) return null
  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL || 'openai/gpt-oss-20b',
        messages,
        temperature: options.temperature ?? 0.3,
        max_tokens: options.maxTokens ?? 180
      })
    })
    if (!response.ok) return null
    const data = await response.json()
    return data.choices?.[0]?.message?.content?.trim() || null
  } catch {
    return null
  }
}

function generateBall() {
  demo.lastSeq += 1
  const overNumber = Math.floor(demo.legalBalls / 6) + 1
  let ballNumber = demo.bowlerBallsInOver + 1
  const batterBeforeDelivery = demo.currentBatsmen[demo.strikerIndex]
  const strikerIndexBeforeDelivery = demo.strikerIndex
  const strikerNameBeforeDelivery = batterBeforeDelivery.name
  const nonStrikerIndexBeforeDelivery = strikerIndexBeforeDelivery === 0 ? 1 : 0
  const nonStrikerNameBeforeDelivery = demo.currentBatsmen[nonStrikerIndexBeforeDelivery]?.name || null
  const batterLineupNumber = demo.teamA.squad.findIndex(player => player.name === batterBeforeDelivery?.name) + 1
  const creaseBeforeDelivery = demo.currentBatsmen.map((batter, index) => ({
    name: batter.name,
    lineupNumber: demo.teamA.squad.findIndex(player => player.name === batter.name) + 1,
    role: index === strikerIndexBeforeDelivery ? 'striker' : 'non-striker'
  }))
  const bowlerBeforeDelivery = demo.currentBowler
  const roll = Math.random()
  let runs = 0
  let extras = null
  let wicket = null
  let isLegal = true

  if (roll < 0.055) {
    wicket = { type: 'caught', player: batterBeforeDelivery.name }
  } else if (roll < 0.09) {
    extras = { type: 'wide', runs: 1 }
    isLegal = false
  } else if (roll < 0.115) {
    extras = { type: 'no-ball', runs: 1 }
    runs = 0
    isLegal = false
  } else {
    const outcomes = [0, 1, 1, 2, 3, 4, 4, 6]
    runs = outcomes[Math.floor(Math.random() * outcomes.length)]
  }
  if (extras) ballNumber = demo.bowlerBallsInOver + 1

  const totalRuns = runs + (extras?.runs || 0)
  const batter = demo.currentBatsmen[demo.strikerIndex]
  const bowler = demo.currentBowler
  const battingStat = batterStats.get(batter.name)
  if (isLegal) batter.balls += 1
  batter.runs += runs
  batter.strikeRate = batter.balls ? (batter.runs * 100 / batter.balls).toFixed(2) : '0.00'
  if (runs === 4) batter.fours += 1
  if (runs === 6) batter.sixes += 1
  if (battingStat) {
    if (isLegal) battingStat.balls += 1
    battingStat.runs += runs
    battingStat.fours += runs === 4 ? 1 : 0
    battingStat.sixes += runs === 6 ? 1 : 0
    battingStat.strikeRate = battingStat.balls
      ? (battingStat.runs * 100 / battingStat.balls).toFixed(2)
      : '0.00'
  }
  bowler.runs += totalRuns
  demo.partnershipRuns += totalRuns
  if (isLegal) demo.partnershipBalls += 1
  if (wicket) {
    demo.wickets += 1
    bowler.wickets += 1
    if (battingStat) battingStat.wicket = `${bowler.name} c & b`
    if (demo.wickets < 10) {
      const squad = demo.teamA.squad
      const replacement = squad[Math.min(demo.nextBatterIndex, squad.length - 1)]
      demo.nextBatterIndex += 1
      demo.currentBatsmen[demo.strikerIndex] = {
        name: replacement.name,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        strikeRate: '0.00'
      }
      const replacementName = demo.currentBatsmen[demo.strikerIndex].name
      const nonStrikerName = demo.currentBatsmen[demo.strikerIndex === 0 ? 1 : 0]?.name
      demo.partnershipRuns = 0
      demo.partnershipBalls = 0
      demo.partnershipPlayers = nonStrikerName
        ? [nonStrikerName, replacementName]
        : [replacementName]
    } else {
      demo.currentBatsmen = []
      demo.partnershipRuns = 0
      demo.partnershipBalls = 0
      demo.partnershipPlayers = []
    }
    wicket.player = batter.name
  }

  if (isLegal) demo.legalBalls += 1
  demo.score += totalRuns

  if (isLegal) {
    demo.bowlerBallsInOver += 1
    bowler.balls += 1
    bowler.overs = oversText(bowler.balls)
    bowler.economy = (bowler.runs * 6 / bowler.balls).toFixed(2)
  }
  if (!wicket && runs % 2 === 1) {
    demo.strikerIndex = demo.strikerIndex === 0 ? 1 : 0
  }

  if (isLegal && demo.bowlerBallsInOver === 6) {
    demo.strikerIndex = demo.strikerIndex === 0 ? 1 : 0
    demo.bowlerBallsInOver = 0
    demo.currentBowlerIndex = (demo.currentBowlerIndex + 1) % bowlerLineup.length
    demo.currentBowler = bowlerLineup[demo.currentBowlerIndex]
  }

  const facedBatter = extras?.type === 'wide'
    ? null
    : {
        name: batterBeforeDelivery.name,
        lineupNumber: batterLineupNumber,
        wasStriker: true
      }
  const atCreaseAfter = demo.currentBatsmen.length
    ? [
        demo.currentBatsmen[demo.strikerIndex],
        demo.currentBatsmen[demo.strikerIndex === 0 ? 1 : 0]
      ].filter(Boolean).map(batter => ({
        name: batter.name,
        lineupNumber: demo.teamA.squad.findIndex(player => player.name === batter.name) + 1,
        role: demo.strikerIndex === (demo.currentBatsmen.indexOf(batter)) ? 'striker' : 'non-striker'
      }))
    : []

  const ball = {
    matchId: 'demo',
    seq: demo.lastSeq,
    innings: demo.currentInnings,
    over: overNumber,
    ball: ballNumber,
    deliveryLabel: `${overNumber}.${ballNumber}${extras?.type === 'wide' ? 'wd' : extras?.type === 'no-ball' ? 'nb' : ''}`,
    batter: facedBatter,
    facedBatter,
    atCreaseBefore: creaseBeforeDelivery,
    atCreaseAfter,
    bowler: { name: bowlerBeforeDelivery.name },
    strikerIndex: strikerIndexBeforeDelivery,
    strikerName: strikerNameBeforeDelivery,
    nonStrikerName: nonStrikerNameBeforeDelivery,
    crease: {
      striker: wicket
        ? { name: batterBeforeDelivery.name, lineupNumber: batterLineupNumber }
        : {
            name: demo.currentBatsmen[demo.strikerIndex]?.name,
            lineupNumber: demo.teamA.squad.findIndex(player => player.name === demo.currentBatsmen[demo.strikerIndex]?.name) + 1
          },
      nonStriker: {
        name: demo.currentBatsmen[demo.strikerIndex === 0 ? 1 : 0]?.name,
        lineupNumber: demo.teamA.squad.findIndex(player => player.name === demo.currentBatsmen[demo.strikerIndex === 0 ? 1 : 0]?.name) + 1
      },
      beforeDelivery: creaseBeforeDelivery
    },
    runs,
    extras,
    totalRuns,
    wicket,
    isLegal,
    scoreAfter: demo.score,
    wicketsAfter: demo.wickets,
    partnershipAfter: {
      runs: demo.partnershipRuns,
      balls: demo.partnershipBalls
    },
    batterAfter: {
      name: batterBeforeDelivery.name,
      runs: batterBeforeDelivery.runs,
      balls: batterBeforeDelivery.balls,
      fours: batterBeforeDelivery.fours,
      sixes: batterBeforeDelivery.sixes,
      strikeRate: batterBeforeDelivery.strikeRate
    },
    bowlerAfter: {
      name: bowlerBeforeDelivery.name,
      wickets: bowlerBeforeDelivery.wickets,
      runs: bowlerBeforeDelivery.runs,
      overs: bowlerBeforeDelivery.overs,
      economy: bowlerBeforeDelivery.economy
    },
    commentary: fallbackCommentary({
      runs,
      extras,
      wicket,
      facedBatter,
      bowler: { name: bowlerBeforeDelivery.name }
    }),
    timestamp: new Date().toISOString()
  }

  persistBall(ball)
  io.of('/ws').emit('ball', { type: 'ball', seq: ball.seq, ball })
  io.of('/ws').emit('match', matchSnapshot())

  generateCommentary(ball).then(async commentary => {
    ball.commentary = commentary
    await persistBall(ball)
    io.of('/ws').emit('commentary', { seq: ball.seq, commentary })
  })

  if (demo.score >= demo.target && !demo.inningsEnded) {
    demo.status = 'completed'
    demo.inningsEnded = true
    const wicketsRemaining = Math.max(0, 10 - demo.wickets)
    demo.result = `${demo.teamA.name} won by ${wicketsRemaining} wicket${wicketsRemaining === 1 ? '' : 's'}`
  } else if (demo.wickets >= 10 && !demo.inningsEnded) {
    demo.status = 'completed'
    demo.inningsEnded = true
    demo.result = `${demo.teamB.name} won by ${demo.target - demo.score} runs`
  } else if (demo.legalBalls >= 120 && !demo.inningsEnded) {
    demo.status = 'completed'
    demo.inningsEnded = true
    demo.result = demo.score >= demo.target
      ? `${demo.teamA.name} won`
      : `${demo.teamB.name} won by ${demo.target - demo.score} runs`
  }

  if (demo.inningsEnded) io.of('/ws').emit('match', matchSnapshot())
  persistMatchState()
}

function scorePredictions(completedOver) {
  for (const [key, p] of predictions) {
    if (p.innings === demo.currentInnings && p.over === completedOver && p.status === 'locked') {
      const bucketIndex = { '0-5': 0, '6-10': 1, '11+': 2 }
      const actualRuns = p.actualRuns || 0
      const actual = actualRuns <= 5 ? 0 : actualRuns <= 10 ? 1 : 2
      const distance = Math.abs(bucketIndex[p.bucket] - actual)
      p.points = distance === 0 ? 10 : distance === 1 ? 3 : 0
      p.status = 'scored'
      predictions.set(key, p)
      if (mongoReady) {
        Prediction.updateOne(
          { userId: p.userId, matchId: 'demo', innings: p.innings, over: p.over },
          { $set: { actualRuns: p.actualRuns, points: p.points, status: p.status } }
        ).catch(() => {})
      }
    }
  }
  io.of('/ws').emit('leaderboard', buildLeaderboard())
}

async function resetMatch() {
  demo.currentInnings = 1
  demo.score = 0
  demo.wickets = 0
  demo.legalBalls = 0
  demo.status = 'live'
  demo.teamA.score = demo.score
  demo.teamA.wickets = demo.wickets
  demo.partnershipRuns = 0
  demo.partnershipBalls = 0
  demo.partnershipPlayers = ['S. Gill', 'Rohit Sharma']
  demo.currentBatsmen = [
    { name: 'S. Gill', runs: 0, balls: 0, fours: 0, sixes: 0, strikeRate: '0.00' },
    { name: 'Rohit Sharma', runs: 0, balls: 0, fours: 0, sixes: 0, strikeRate: '0.00' }
  ]
  demo.strikerIndex = 0
  demo.currentBowlerIndex = 0
  demo.currentBowler = bowlerLineup[0]
  demo.bowlerBallsInOver = 0
  demo.nextBatterIndex = 2
  demo.lastSeq = 0
  demo.inningsEnded = false
  demo.result = null
  balls.clear()
  chats.length = 0
  predictions.clear()
  bowlerLineup.forEach(bowler => {
    bowler.balls = 0
    bowler.overs = '0.0'
    bowler.wickets = 0
    bowler.runs = 0
    bowler.economy = '0.00'
  })
  batterStats.forEach(player => {
    player.runs = 0
    player.balls = 0
    player.fours = 0
    player.sixes = 0
    player.wicket = null
    player.strikeRate = '0.00'
  })
  previousOver = 0
  io.of('/ws').emit('match', matchSnapshot())
  await persistMatchState()

  if (mongoReady) {
    await Promise.all([
      Ball.deleteMany({ matchId: 'demo' }),
      Chat.deleteMany({ matchId: 'demo' }),
      Prediction.deleteMany({ matchId: 'demo' })
    ]).catch(error => console.warn(`Could not clear demo match collections: ${error.message}`))
  }
}

let previousOver = Math.floor(demo.legalBalls / 6)
let simulatorTimer = null
let nextServerlessTick = Date.now() + 3000
if (process.env.VERCEL !== '1') {
  simulatorTimer = setInterval(() => {
  if (demo.inningsEnded) return
  generateBall()
  const over = Math.floor(demo.legalBalls / 6)
  if (over > previousOver) {
    const startSeq = demo.lastSeq - 5
    const runs = [...balls.values()].filter(b => b.seq > startSeq).reduce((sum, b) => sum + b.totalRuns, 0)
    for (const [key, p] of predictions) {
      if (p.innings === demo.currentInnings && p.over === over && p.status === 'locked') p.actualRuns = runs
    }
    scorePredictions(over)
    previousOver = over
  }
  }, 3000)
}

function buildLeaderboard() {
  const totals = new Map()
  for (const p of predictions.values()) {
    const item = totals.get(p.userId) || {
      userId: p.userId,
      name: p.name,
      avatar: p.avatar,
      points: 0,
      correct: 0,
      total: 0
    }
    if (!item.name && p.name) item.name = p.name
    if (!item.avatar && p.avatar) item.avatar = p.avatar
    item.total += 1
    if (p.status === 'scored') item.points += p.points
    if (p.status === 'scored' && p.points === 10) item.correct += 1
    totals.set(p.userId, item)
  }
  return [...totals].map(([, item]) => {
    const user = [...users.values()].find(u => u.id === item.userId)
    const displayName = item.name?.trim() || user?.name?.trim() || 'Unknown fan'
    const avatarSeed = encodeURIComponent(displayName)
    return {
      rank: 0,
      name: displayName,
      avatar: item.avatar || user?.avatar || `https://api.dicebear.com/9.x/initials/svg?seed=${avatarSeed}`,
      points: item.points,
      correct: item.correct,
      total: item.total
    }
  }).sort((a, b) =>
    b.points - a.points ||
    b.correct - a.correct ||
    b.total - a.total ||
    a.name.localeCompare(b.name)
  ).map((item, i) => ({ ...item, rank: i + 1 }))
}

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }))

app.post('/api/auth/signup', [
  body('name').trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters'),
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 6 })
], async (req, res) => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) return res.status(400).json({ error: errors.array()[0].msg, errors: errors.array() })
  try {
    if (await findUserByEmail(req.body.email)) return res.status(409).json({ error: 'Email already registered' })
    const password = await bcrypt.hash(req.body.password, 10)
    const user = await createUser({ name: req.body.name, email: req.body.email.toLowerCase(), password, role: 'fan', avatar: '' })
    const safe = publicUser(user)
    res.status(201).json({ token: signToken(safe), user: safe })
  } catch (error) {
    res.status(500).json({ error: 'Unable to create account' })
  }
})

app.post('/api/auth/login', [
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 6 })
], async (req, res) => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) return res.status(400).json({ error: errors.array()[0].msg })
  const user = await findUserByEmail(req.body.email)
  if (!user || !(await bcrypt.compare(req.body.password, user.password))) {
    return res.status(401).json({ error: 'Invalid email or password' })
  }
  const safe = publicUser(user)
  res.json({ token: signToken(safe), user: safe })
})

app.get('/api/matches', (_req, res) => res.json([matchSnapshot()]))

app.get('/api/matches/:id/tick', async (req, res) => {
  if (req.params.id !== 'demo') return res.status(404).json({ error: 'Match not found' })

  if (process.env.VERCEL === '1' && Date.now() >= nextServerlessTick && !demo.inningsEnded) {
    await restoreMatchState()
    await restorePredictions()
    if (!demo.inningsEnded) {
      generateBall()
      const over = Math.floor(demo.legalBalls / 6)
      if (over > previousOver) {
        const startSeq = demo.lastSeq - 5
        const runs = [...balls.values()].filter(b => b.seq > startSeq).reduce((sum, ball) => sum + ball.totalRuns, 0)
        for (const [key, prediction] of predictions) {
          if (prediction.innings === demo.currentInnings && prediction.over === over && prediction.status === 'locked') {
            prediction.actualRuns = runs
            predictions.set(key, prediction)
          }
        }
        scorePredictions(over)
        previousOver = over
      }
      await persistMatchState()
    }
    nextServerlessTick = Date.now() + 3000
  }

  res.json(matchSnapshot())
})

app.get('/api/matches/:id/balls', async (req, res) => {
  if (req.params.id !== 'demo') return res.status(404).json({ error: 'Match not found' })
  const since = Math.max(0, Number(req.query.since || 0))
  let replay = [...balls.values()].filter(b => b.seq > since).sort((a, b) => a.seq - b.seq)
  if (mongoReady) {
    try {
      replay = await Ball.find({ matchId: 'demo', seq: { $gt: since } }).sort({ seq: 1 }).lean()
    } catch {}
  }
  res.json({ balls: replay })
})

app.post('/api/matches/:id/predictions', auth, async (req, res) => {
  if (req.params.id !== 'demo') return res.status(404).json({ error: 'Match not found' })
  if (demo.inningsEnded) return res.status(409).json({ error: 'Predictions are closed because the match has ended' })
  const { innings, over, bucket } = req.body
  if (!['0-5', '6-10', '11+'].includes(bucket)) return res.status(400).json({ error: 'Invalid prediction bucket' })
  if (!Number.isInteger(Number(over)) || Number(over) < 1) return res.status(400).json({ error: 'Invalid over number' })
  const key = `${req.user.sub}:${innings}:${over}`
  if (predictions.has(key)) return res.status(409).json({ error: 'Prediction already submitted for this over' })
  const prediction = {
    userId: req.user.sub,
    name: req.user.name || 'Unknown fan',
    avatar: `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(req.user.name || 'Fan')}`,
    matchId: 'demo',
    innings: Number(innings),
    over: Number(over),
    bucket,
    points: 0,
    status: 'locked'
  }
  predictions.set(key, prediction)
  if (mongoReady) {
    await Prediction.create({
      userId: req.user.sub,
      name: prediction.name,
      matchId: prediction.matchId,
      innings: prediction.innings,
      over: prediction.over,
      bucket: prediction.bucket,
      actualRuns: prediction.actualRuns ?? null,
      points: prediction.points,
      status: prediction.status
    }).catch(() => {})
  }
  res.status(201).json({ prediction })
})

app.get('/api/matches/:id/predictions/history', auth, async (req, res) => {
  if (req.params.id !== 'demo') return res.status(404).json({ error: 'Match not found' })

  await restorePredictions()

  const history = [...predictions.values()]
    .filter(prediction => prediction.userId?.toString() === req.user.sub)
    .sort((a, b) => b.over - a.over)
    .map(prediction => ({
      matchId: prediction.matchId,
      innings: prediction.innings,
      over: prediction.over,
      bucket: prediction.bucket,
      actualRuns: prediction.actualRuns ?? null,
      points: prediction.points,
      status: prediction.status
    }))

  res.json(history)
})

app.post('/api/matches/:id/predictions/ai', auth, async (req, res) => {
  if (req.params.id !== 'demo') return res.status(404).json({ error: 'Match not found' })
  if (demo.inningsEnded) return res.status(409).json({ error: 'Predictions are closed because the match has ended' })
  if (!process.env.GROQ_API_KEY) return res.status(503).json({ error: 'Groq API key is not configured' })

  const snapshot = matchSnapshot()
  const response = await askGroq([
    {
      role: 'system',
      content: 'Predict the runs in the next over using only the supplied cricket match facts. Return only valid JSON with exactly these keys: bucket, confidence, reason. bucket must be one of 0-5, 6-10, 11+. confidence must be an integer from 1 to 100. reason must be one concise cricket reason.'
    },
    {
      role: 'user',
      content: JSON.stringify({
        nextOver: Math.floor(snapshot.legalBalls / 6) + 1,
        score: snapshot.score,
        wickets: snapshot.wickets,
        target: snapshot.target,
        overs: snapshot.overs,
        ballsLeft: snapshot.ballsLeft,
        runRate: snapshot.runRate,
        requiredRunRate: snapshot.requiredRunRate,
        currentBatsmen: snapshot.currentBatsmen,
        currentBowler: snapshot.currentBowler,
        lastDeliveries: snapshot.lastDeliveries
      })
    }
  ], { temperature: 0.15, maxTokens: 300 })

  if (response) {
    try {
      const cleaned = response.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim()
      const jsonMatch = cleaned.match(/\{[\s\S]*\}/)
      if (!jsonMatch) throw new Error('Missing JSON')
      const prediction = JSON.parse(jsonMatch[0])
      if (!['0-5', '6-10', '11+'].includes(prediction.bucket)) throw new Error('Invalid bucket')
      return res.json({
        bucket: prediction.bucket,
        confidence: Math.max(1, Math.min(100, Number(prediction.confidence) || 50)),
        reason: String(prediction.reason || 'Based on the current match state'),
        source: 'groq'
      })
    } catch {}
  }

  const requiredRunRate = Number(snapshot.requiredRunRate) || 0
  const wicketPressure = snapshot.wickets >= 7
  const bucket = wicketPressure ? '0-5' : requiredRunRate > 10 ? '11+' : requiredRunRate > 7 ? '6-10' : '0-5'
  const confidence = wicketPressure ? 72 : requiredRunRate > 10 ? 68 : 58
  return res.json({
    bucket,
    confidence,
    reason: wicketPressure
      ? 'Wicket pressure makes a low-scoring over more likely.'
      : requiredRunRate > 10
        ? 'The required run rate suggests a high-scoring over.'
        : 'The current chase rate indicates a moderate over.',
    source: 'match-data'
  })
})

app.get('/api/matches/:id/leaderboard', (req, res) => {
  if (req.params.id !== 'demo') return res.status(404).json({ error: 'Match not found' })
  res.json(buildLeaderboard())
})

const chatLimiter = rateLimit({ windowMs: 10000, max: 5, standardHeaders: true, legacyHeaders: false })
app.post('/api/matches/:id/chat', auth, chatLimiter, async (req, res) => {
  if (req.params.id !== 'demo') return res.status(404).json({ error: 'Match not found' })
  const text = String(req.body.text || '').trim().replace(/[<>]/g, '')
  if (!text || text.length > 500) return res.status(400).json({ error: 'Message must be between 1 and 500 characters' })
  const banned = /\b(hate|idiot|abuse|kill)\b/i
  if (banned.test(text)) return res.status(422).json({ error: 'Message removed by AI moderation' })
  const user = await findUserById(req.user.sub)
  const displayName = req.user.name || user?.name || 'Fan'
  const avatarSeed = encodeURIComponent(displayName)
  const message = {
    id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    userId: req.user.sub,
    name: displayName,
    avatar: user?.avatar || `https://api.dicebear.com/9.x/initials/svg?seed=${avatarSeed}`,
    matchId: 'demo',
    text,
    createdAt: new Date().toISOString()
  }
  chats.push(message)
  if (chats.length > 200) chats.shift()
  if (mongoReady) Chat.create({
    userId: req.user.sub,
    name: displayName,
    matchId: 'demo',
    text
  }).catch(() => {})
  io.of('/ws').emit('chat', message)
  res.status(201).json(message)
})

app.get('/api/matches/:id/chat', async (req, res) => {
  if (req.params.id !== 'demo') return res.status(404).json({ error: 'Match not found' })

  if (mongoReady) {
    try {
      const saved = await Chat.find({ matchId: 'demo' })
        .sort({ createdAt: 1 })
        .limit(50)
        .lean()
      const savedMessages = saved.map(item => ({
        id: item._id?.toString(),
        userId: item.userId?.toString(),
        name: item.name,
        avatar: `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(item.name || 'Fan')}`,
        matchId: item.matchId,
        text: item.text,
        createdAt: item.createdAt
      }))

      const seen = new Set(savedMessages.map(item => `${item.name}:${item.text}:${item.createdAt}`))
      for (const message of chats) {
        if (!seen.has(`${message.name}:${message.text}:${message.createdAt}`)) {
          savedMessages.push(message)
        }
      }

      return res.json(savedMessages.slice(-50))
    } catch (error) {
      console.warn(`Could not load chat history: ${error.message}`)
    }
  }

  res.json(chats.slice(-50))
})

app.post('/api/matches/:id/ask', auth, async (req, res) => {
  if (req.params.id !== 'demo') return res.status(404).json({ error: 'Match not found' })
  const question = String(req.body.question || '').trim()
  if (!question) return res.status(400).json({ error: 'Question is required' })
  const snapshot = matchSnapshot()
  const matchQuestionNormalized = question.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim()
  const battingStats = snapshot.battingScorecard || []
  const bowlingStats = snapshot.bowlingScorecard || []
  const normalizeName = name => String(name).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim()
  const mentionedBatter = battingStats.find(player => matchQuestionNormalized.includes(normalizeName(player.name)))
  const mentionedBowler = bowlingStats.find(player => matchQuestionNormalized.includes(normalizeName(player.name)))

  if (mentionedBatter && /\b(runs|score|batting|balls|fours|sixes|strike)\b/.test(matchQuestionNormalized)) {
    return res.json({
      answer: `${mentionedBatter.name} has scored ${mentionedBatter.runs} runs from ${mentionedBatter.balls} balls, with ${mentionedBatter.fours} fours and ${mentionedBatter.sixes} sixes. Strike rate: ${mentionedBatter.strikeRate}.`,
      source: 'match-data'
    })
  }
  if (mentionedBowler && /\b(wickets|runs|bowling|bowler|economy|overs)\b/.test(matchQuestionNormalized)) {
    return res.json({
      answer: `${mentionedBowler.name} has ${mentionedBowler.wickets} wickets, conceded ${mentionedBowler.runs} runs in ${mentionedBowler.overs} overs, with an economy of ${mentionedBowler.economy}.`,
      source: 'match-data'
    })
  }
  if (/\b(at the crease|who is batting|who is on strike|striker)\b/.test(matchQuestionNormalized)) {
    const creaseAnswer = snapshot.currentBatsmen?.length
      ? `At the crease: ${snapshot.currentBatsmen.map((player, index) => `${player.name}${index === snapshot.strikerIndex ? ' is on strike' : ' is the non-striker' } (${player.runs} runs from ${player.balls} balls)`).join('; ')}.`
      : 'There are no batsmen currently at the crease.'
    return res.json({ answer: creaseAnswer, source: 'match-data' })
  }
  if (/\b(current bowler|bowling now)\b/.test(matchQuestionNormalized)) {
    return res.json({
      answer: `${snapshot.currentBowler.name} is the current bowler with ${snapshot.currentBowler.wickets} wickets and ${snapshot.currentBowler.runs} runs conceded.`,
      source: 'match-data'
    })
  }
  const groqAnswer = await askGroq([
    {
      role: 'system',
      content: 'You are a cricket match assistant. Use only the supplied match facts and ball history. Answer naturally and precisely. For player questions, search battingScorecard, bowlingScorecard, currentBatsmen, and squad names. Do not invent facts, compare a player unless present, or return a generic unavailable message. If the supplied facts do not contain the answer, explain exactly what live information is missing.'
    },
    {
      role: 'user',
      content: JSON.stringify({
        question,
        match: {
          teamA: snapshot.teamA,
          teamB: snapshot.teamB,
          score: snapshot.score,
          wickets: snapshot.wickets,
          target: snapshot.target,
          overs: snapshot.overs,
          runRate: snapshot.runRate,
          requiredRunRate: snapshot.requiredRunRate,
          ballsLeft: snapshot.ballsLeft,
          status: snapshot.status,
          result: snapshot.result,
          currentBatsmen: snapshot.currentBatsmen,
          currentBowler: snapshot.currentBowler,
          battingScorecard: snapshot.battingScorecard,
          bowlingScorecard: snapshot.bowlingScorecard,
          lastDeliveries: snapshot.lastDeliveries
        }
      })
    }
  ], { temperature: 0.2, maxTokens: 220 })
  if (groqAnswer) return res.json({ answer: groqAnswer, source: 'groq' })

  const q = question.toLowerCase()
  let answer
  const normalizedQuestion = q.replace(/[^a-z0-9\s]/g, ' ')
  const allBatters = snapshot.battingScorecard || []
  const allBowlers = snapshot.bowlingScorecard || []
  const normalizedName = name => name.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim()
  const fallbackBatter = allBatters.find(player => normalizedQuestion.includes(normalizedName(player.name)))
  const fallbackBowler = allBowlers.find(player => normalizedQuestion.includes(normalizedName(player.name)))

  if (fallbackBatter && (normalizedQuestion.includes('run') || normalizedQuestion.includes('score') || normalizedQuestion.includes('bat'))) {
    answer = `${fallbackBatter.name} has scored ${fallbackBatter.runs} runs from ${fallbackBatter.balls} balls, with ${fallbackBatter.fours} fours and ${fallbackBatter.sixes} sixes. Strike rate: ${fallbackBatter.strikeRate}.`
  } else if (fallbackBowler && (normalizedQuestion.includes('wicket') || normalizedQuestion.includes('bowler') || normalizedQuestion.includes('over') || normalizedQuestion.includes('econom'))) {
    answer = `${fallbackBowler.name} has ${fallbackBowler.wickets} wickets, conceded ${fallbackBowler.runs} runs in ${fallbackBowler.overs} overs, with an economy of ${fallbackBowler.economy}.`
  } else if (normalizedQuestion.includes('top scorer') || normalizedQuestion.includes('highest run') || normalizedQuestion.includes('most runs')) {
    const top = [...allBatters].sort((a, b) => b.runs - a.runs)[0]
    answer = top ? `${top.name} is the top run-scorer with ${top.runs} runs from ${top.balls} balls.` : 'No batting data is available yet.'
  } else if (normalizedQuestion.includes('best bowler') || normalizedQuestion.includes('highest wicket') || normalizedQuestion.includes('most wicket')) {
    const top = [...allBowlers].filter(player => player.balls > 0).sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0]
    answer = top ? `${top.name} has taken the most wickets: ${top.wickets} for ${top.runs} runs.` : 'No bowling data is available yet.'
  } else if (normalizedQuestion.includes('how many runs') && normalizedQuestion.includes('india')) answer = `India have scored ${snapshot.score} runs for ${snapshot.wickets} wickets.`
  else if (normalizedQuestion.includes('run rate')) answer = `The current run rate is ${snapshot.runRate} runs per over. Required run rate is ${snapshot.requiredRunRate}.`
  else if (normalizedQuestion.includes('current bowler') || normalizedQuestion.includes('bowling now')) answer = `${snapshot.currentBowler.name} is the current bowler with ${snapshot.currentBowler.wickets} wickets and ${snapshot.currentBowler.runs} runs conceded.`
  else if (normalizedQuestion.includes('wickets')) answer = `${snapshot.wickets} wickets have fallen.`
  else if (normalizedQuestion.includes('at the crease') || normalizedQuestion.includes('batsmen') || normalizedQuestion.includes('striker')) {
    answer = snapshot.currentBatsmen?.length
      ? `At the crease: ${snapshot.currentBatsmen.map((player, index) => `${player.name}${index === snapshot.strikerIndex ? ' is on strike' : ''} (${player.runs} runs from ${player.balls} balls)`).join('; ')}.`
      : 'There are no batsmen currently at the crease.'
  } else if (normalizedQuestion.includes('required') || normalizedQuestion.includes('need to win')) answer = `India need ${Math.max(0, snapshot.target - snapshot.score)} more runs to win from ${snapshot.ballsLeft} balls.`
  else if (normalizedQuestion.includes('last over') || normalizedQuestion.includes('happened')) {
    const last = snapshot.lastDeliveries.slice(0, 6).map(b => `${b.over}.${b.ball}: ${b.wicket?.type ? 'Wicket' : `${b.totalRuns} run${b.totalRuns === 1 ? '' : 's'}`}`).join(', ')
    answer = last ? `Last over deliveries: ${last}.` : 'There is no delivery data available yet.'
  } else if (normalizedQuestion.includes('strike rate')) {
    const top = [...allBatters].sort((a, b) => Number(b.strikeRate) - Number(a.strikeRate))[0]
    answer = top ? `${top.name} has the highest strike rate at ${top.strikeRate}.` : 'No strike-rate data is available yet.'
  } else if (normalizedQuestion.includes('score') || normalizedQuestion.includes('how many runs')) {
    answer = `India are ${snapshot.score}/${snapshot.wickets} after ${snapshot.overs} overs, chasing ${snapshot.target}.`
  } else {
    answer = `I can answer from the live facts: India are ${snapshot.score}/${snapshot.wickets} after ${snapshot.overs} overs, chasing ${snapshot.target}. ${snapshot.currentBatsmen?.length ? `At the crease: ${snapshot.currentBatsmen.map(player => player.name).join(' and ')}.` : ''}`
  }
  res.json({ answer, source: 'match-data' })
})

app.post('/api/matches/:id/simulate', auth, async (req, res) => {
  if (req.params.id !== 'demo') return res.status(404).json({ error: 'Match not found' })
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access required' })
  await restoreMatchState()
  if (demo.inningsEnded) return res.status(409).json({ error: 'Match has ended', result: demo.result })
  generateBall()
  await persistMatchState()
  res.json({ status: 'simulated', match: matchSnapshot() })
})

app.post('/api/matches/:id/restart', auth, async (req, res) => {
  if (req.params.id !== 'demo') return res.status(404).json({ error: 'Match not found' })
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access required' })
  await resetMatch()
  res.json({ status: 'restarted', match: matchSnapshot() })
})

app.use((req, res) => res.status(404).json({ error: 'Route not found' }))

const ws = io.of('/ws')
ws.on('connection', socket => {
  const since = Math.max(0, Number(socket.handshake.query.since || 0))
  const replay = [...balls.values()].filter(b => b.seq > since).sort((a, b) => a.seq - b.seq)
  for (const ball of replay) socket.emit('ball', { type: 'ball', seq: ball.seq, ball })
  socket.emit('match', matchSnapshot())
})

if (process.env.VERCEL !== '1') {
  httpServer.listen(PORT, () => {
    console.log(`Krikbuzz Live server running at http://localhost:${PORT}`)
    console.log('Match simulator started for matchId=demo')
  })
}

export default app
