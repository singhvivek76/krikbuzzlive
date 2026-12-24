import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { io } from 'socket.io-client'
import {
  Activity, BarChart3, ChevronRight, CircleUserRound, Crown, Home,
  LogOut, Menu, MessageCircle, Search, Send, ShieldCheck, Sparkles, Trophy,
  Users, X, Zap, Sun, Moon, Mic, Square, Volume2, VolumeX
} from 'lucide-react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

const API_URL = (import.meta.env.VITE_API_URL || 'https://krikbuzzlive-334j.vercel.app').replace(/\/$/, '')
const api = axios.create({ baseURL: `${API_URL}/api` })
api.interceptors.request.use(config => {
  const token = localStorage.getItem('krikbuzz_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

const AuthContext = createContext(null)

function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('krikbuzz_user')) } catch { return null }
  })
  const login = (token, nextUser) => {
    localStorage.setItem('krikbuzz_token', token)
    localStorage.setItem('krikbuzz_user', JSON.stringify(nextUser))
    setUser(nextUser)
  }
  const logout = () => {
    localStorage.removeItem('krikbuzz_token')
    localStorage.removeItem('krikbuzz_user')
    setUser(null)
  }
  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>
}
const useAuth = () => useContext(AuthContext)

function useLiveMatch() {
  const [match, setMatch] = useState(null)
  const [balls, setBalls] = useState([])
  const [chat, setChat] = useState([])
  const [leaderboard, setLeaderboard] = useState([])
  const [lastSeq, setLastSeq] = useState(0)

  useEffect(() => {
    let active = true
    api.get('/matches/demo/balls?since=0').then(({ data }) => {
      if (!active) return
      setBalls(data.balls || [])
      setLastSeq(data.balls?.at(-1)?.seq || 0)
    }).catch(() => {})
    api.get('/matches/demo/chat').then(({ data }) => active && setChat(data)).catch(() => {})
    api.get('/matches/demo/leaderboard').then(({ data }) => active && setLeaderboard(data)).catch(() => {})
    api.get('/matches').then(({ data }) => active && setMatch(data[0])).catch(() => {})
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (import.meta.env.VITE_ENABLE_WEBSOCKET !== 'true') {
      const pollingTimer = window.setInterval(() => {
        api.get('/matches/demo/tick')
          .then(({ data }) => {
            setMatch(data)
          })
          .catch(() => {})
        api.get('/matches/demo/balls?since=0')
          .then(({ data }) => {
            setBalls(data.balls || [])
            setLastSeq(data.balls?.at(-1)?.seq || 0)
          })
          .catch(() => {})
        api.get('/matches/demo/leaderboard')
          .then(({ data }) => setLeaderboard(data))
          .catch(() => {})
        api.get('/matches/demo/chat')
          .then(({ data }) => setChat(data))
          .catch(() => {})
      }, 3000)

      return () => window.clearInterval(pollingTimer)
    }

    const socket = io(`${API_URL}/ws`, {
      transports: ['websocket', 'polling'],
      query: { since: lastSeq },
      reconnection: true
    })
    socket.on('ball', payload => {
      setBalls(prev => prev.some(b => b.seq === payload.seq) ? prev : [...prev, payload.ball].slice(-100))
      setLastSeq(payload.seq)
    })
    socket.on('match', setMatch)
    socket.on('chat', message => setChat(prev => [...prev, message].slice(-100)))
    socket.on('leaderboard', setLeaderboard)
    socket.on('commentary', payload => setBalls(prev => prev.map(b => b.seq === payload.seq ? { ...b, commentary: payload.commentary } : b)))
    return () => socket.disconnect()
  }, [lastSeq === 0])

  return { match, balls, chat, leaderboard, setMatch, setBalls, setChat, setLeaderboard }
}

function Logo() {
  return (
    <NavLink to="/" className="flex items-center gap-2 focus-ring" aria-label="Krikbuzz Live home">
      <span className="brand-mark grid h-9 w-9 place-items-center rounded-xl text-ink"><Zap size={20} fill="currentColor" /></span>
      <span className="text-lg font-black tracking-tight">Krikbuzz <span className="text-cyan">Live</span></span>
    </NavLink>
  )
}

function Header({ openMenu, setOpenMenu, theme, toggleTheme }) {
  const { user, logout } = useAuth()
  return (
    <header className="theme-header sticky top-0 z-40 border-b border-white/5 bg-ink/90 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1800px] items-center justify-between px-4 lg:px-8">
        <Logo />
        <nav className="hidden items-center gap-7 lg:flex" aria-label="Main navigation">
          {[
            ['/', 'Home'], ['/matches/demo', 'Live Scoreboard'], ['/matches/demo/ball-by-ball', 'Ball-by-ball Feed'], ['/predictions', 'Predictions'],
            ['/leaderboard', 'Leaderboard'], ['/fan-zone', 'Fan Zone'], ['/ask', 'Ask The Match']
          ].map(([to, label]) => <NavLink key={to} to={to} className={({ isActive }) => `nav-link text-sm font-semibold ${isActive ? 'active' : ''}`}>{label}</NavLink>)}
        </nav>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            className="grid h-9 w-9 place-items-center rounded-full border border-white/10 text-slate-400 transition hover:bg-white/5 hover:text-cyan"
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          {user ? (
            <>
              <NavLink to="/profile" className="flex items-center gap-2 rounded-full border border-white/10 px-2 py-1.5">
                <span className="avatar-ring grid h-7 w-7 place-items-center rounded-full p-[2px]"><img className="h-full w-full rounded-full bg-slate-700" alt="" src={user.avatar} /></span>
                <span className="hidden text-sm font-bold sm:block">{user.name}</span>
              </NavLink>
              <button onClick={logout} className="rounded-lg p-2 text-slate-400 hover:text-white" aria-label="Log out"><LogOut size={18} /></button>
            </>
          ) : (
            <NavLink to="/login" className="rounded-lg bg-cyan px-4 py-2 text-sm font-black text-ink">Sign in</NavLink>
          )}
          <button onClick={() => setOpenMenu(!openMenu)} className="p-2 lg:hidden" aria-label="Toggle menu"><Menu /></button>
        </div>
      </div>
      {openMenu && (
        <nav className="border-t border-white/5 px-4 py-3 lg:hidden">
          {[['/', 'Home'], ['/matches/demo', 'Live Scoreboard'], ['/matches/demo/ball-by-ball', 'Ball-by-ball Feed'], ['/predictions', 'Predictions'], ['/leaderboard', 'Leaderboard'], ['/fan-zone', 'Fan Zone'], ['/ask', 'Ask AI']].map(([to, label]) =>
            <NavLink key={to} onClick={() => setOpenMenu(false)} to={to} className="block rounded-lg px-3 py-3 text-sm font-bold text-slate-300">{label}</NavLink>)}
        </nav>
      )}
    </header>
  )
}

function StatusPill({ status = 'Live' }) {
  const completed = status !== 'Live'
  return <span className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[10px] font-black uppercase tracking-widest ${completed ? 'border-cyan/20 bg-cyan/10 text-cyan' : 'border-rose-400/20 bg-rose-500/10 text-rose-300'}`}>{!completed && <span className="live-dot" />}{status}</span>
}

function TeamBadge({ team, small = false }) {
  return (
    <div className="flex items-center gap-2">
      <span className={`${small ? 'h-8 w-8 text-[9px]' : 'h-12 w-12 text-sm'} grid shrink-0 place-items-center rounded-full border border-white/10 font-black text-white`} style={{ background: team?.color || '#25384a' }}>{team?.short || team?.logo || 'IND'}</span>
      {!small && <span className="font-black">{team?.name}</span>}
    </div>
  )
}

function ScoreCard({ match, expanded = false }) {
  if (!match) return <div className="surface h-52 animate-pulse rounded-2xl" />
  return (
    <section className="score-gradient relative overflow-hidden rounded-2xl border border-white/10 p-5 md:p-6">
      <div className="absolute right-0 top-0 h-32 w-32 rounded-full bg-cyan/5 blur-3xl" />
      <div className="mb-5 flex items-center justify-between">
        <StatusPill />
        <span className="text-xs font-bold text-slate-400">T20 · Wankhede Stadium</span>
      </div>
      <div className="grid items-center gap-5 md:grid-cols-[1fr_auto_1fr]">
        <div className="md:text-left"><TeamBadge team={match.teamA} /><p className="mt-3 text-xs text-slate-400">Batting · {match.overs} overs</p></div>
        <div className="text-center">
          <p className="text-4xl font-black tracking-tight md:text-5xl">{match.score}<span className="text-slate-500">/{match.wickets}</span></p>
          <p className="mt-1 text-sm font-bold text-cyan">{match.overs} overs</p>
        </div>
        <div className="md:text-right"><div className="md:flex md:justify-end"><TeamBadge team={match.teamB} /></div><p className="mt-3 text-xs text-slate-400">Target {match.target}</p></div>
      </div>
      {expanded && (
        <div className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-white/5 sm:grid-cols-4">
          {[['CRR', match.runRate], ['Target', match.target], ['RRR', match.requiredRunRate], ['Need', `${Math.max(0, match.target - match.score)} runs`]].map(([label, value]) =>
            <div key={label} className="theme-card bg-[#102234] p-3 text-center"><p className="text-[10px] uppercase tracking-widest text-slate-500">{label}</p><p className="mt-1 font-black">{value}</p></div>)}
        </div>
      )}
    </section>
  )
}

function AuthPage({ mode }) {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const signup = mode === 'signup'
  const registered = location.state?.registered
  const submit = async event => {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      const endpoint = signup ? '/auth/signup' : '/auth/login'
      const { data } = await api.post(endpoint, form)
      if (signup) {
        navigate('/login', { replace: true, state: { registered: true } })
      } else {
        login(data.token, data.user)
        navigate('/matches/demo')
      }
    } catch (err) { setError(err.response?.data?.error || 'Unable to continue') }
    finally { setLoading(false) }
  }
  return (
    <main className="grid min-h-[calc(100vh-64px)] place-items-center px-4 py-10">
      <form onSubmit={submit} className="surface w-full max-w-xl rounded-2xl p-7 lg:max-w-2xl lg:p-9">
        <Logo />
        <h1 className="mt-7 text-3xl font-black">{signup ? 'Join the fan zone' : 'Welcome back'}</h1>
        <p className="mt-2 text-sm text-slate-400">{signup ? 'Create your cricket profile.' : 'Sign in to predict, chat, and climb the leaderboard.'}</p>
        {!signup && registered && <p role="status" className="mt-5 rounded-lg bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">Account created successfully. Sign in to continue.</p>}
        {signup && <label className="mt-6 block text-sm font-bold">Name<input required minLength={2} value={form.name} onChange={e => setForm({...form, name: e.target.value})} className="theme-input mt-2 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3" /></label>}
        <label className="mt-5 block text-sm font-bold">Email<input required type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} className="theme-input mt-2 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3" /></label>
        <label className="mt-5 block text-sm font-bold">Password<input required type="password" minLength={6} value={form.password} onChange={e => setForm({...form, password: e.target.value})} className="theme-input mt-2 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3" /></label>
        {error && <p role="alert" className="mt-4 rounded-lg bg-rose-500/10 px-3 py-2 text-sm text-rose-300">{error}</p>}
        <button disabled={loading} className="mt-6 w-full rounded-xl bg-cyan py-3 font-black text-ink disabled:opacity-60">{loading ? 'Please wait...' : signup ? 'Create account' : 'Sign in'}</button>
        <p className="mt-5 text-center text-sm text-slate-400">{signup ? 'Already have an account?' : 'New to Krikbuzz?'} <NavLink className="font-bold text-cyan" to={signup ? '/login' : '/signup'}>{signup ? 'Sign in' : 'Create account'}</NavLink></p>
      </form>
    </main>
  )
}

function Landing({ live }) {
  const { user } = useAuth()
  return (
    <main className="hero-grid">
      <section className="mx-auto grid max-w-[1800px] gap-8 px-4 py-12 md:min-h-[620px] md:grid-cols-[1.05fr_.95fr] md:items-center lg:px-8">
        <div>
          <StatusPill /><h1 className="mt-6 max-w-3xl text-4xl font-black leading-[1.02] sm:text-5xl md:text-7xl">Every ball.<br /><span className="text-cyan">Every emotion.</span></h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-slate-300">Live cricket, instant insights, fearless predictions, and one connected fan community.</p>
          <div className="mt-8 flex flex-wrap gap-3"><NavLink to="/matches/demo" className="rounded-xl bg-cyan px-6 py-3 font-black text-ink">Watch live <ChevronRight className="inline" size={18} /></NavLink>{!user && <NavLink to="/signup" className="rounded-xl border border-white/15 px-6 py-3 font-bold">Create account</NavLink>}</div>
          <div className="mt-10 flex gap-8 text-sm"><div><strong className="block text-xl">Live</strong><span className="text-slate-500">Ball updates</span></div><div><strong className="block text-xl">5K+</strong><span className="text-slate-500">Fans online</span></div><div><strong className="block text-xl">AI</strong><span className="text-slate-500">Match insights</span></div></div>
        </div>
        <ScoreCard match={live.match} expanded />
      </section>
      <section className="mx-auto grid max-w-[1800px] gap-4 px-4 pb-16 sm:grid-cols-2 lg:grid-cols-4 lg:px-8">
        {[
          [Activity, 'Ball-by-ball', 'Never miss a delivery'],
          [Trophy, 'Predictions', 'Turn cricket instinct into points'],
          [MessageCircle, 'Fan Zone', 'Live match conversations'],
          [Sparkles, 'Ask AI', 'Answers grounded in live stats']
        ].map(([Icon, title, text]) => <article key={title} className="surface rounded-2xl p-5"><Icon className="text-cyan" /><h2 className="mt-4 font-black">{title}</h2><p className="mt-1 text-sm text-slate-400">{text}</p></article>)}
      </section>
    </main>
  )
}

function HomeDashboard({ live }) {
  const chart = useMemo(() => (live.balls.slice(-10).map((b, i) => ({ ball: i + 1, runs: b.totalRuns }))), [live.balls])
  return (
    <main className="mx-auto max-w-[1800px] px-4 py-8 lg:px-8">
      <div className="mb-6 flex items-end justify-between"><div><p className="text-xs font-black uppercase tracking-[.25em] text-cyan">Match centre</p><h1 className="mt-2 text-3xl font-black">Good evening, cricket fans.</h1></div><NavLink to="/matches/demo" className="hidden rounded-xl border border-cyan/30 px-4 py-2 text-sm font-bold text-cyan sm:block">Open match centre</NavLink></div>
      <div className="grid gap-5 xl:grid-cols-[1.35fr_.65fr]">
        <ScoreCard match={live.match} expanded />
        <section className="surface rounded-2xl p-5"><div className="flex items-center justify-between"><h2 className="font-black">Run momentum</h2><BarChart3 size={18} className="text-cyan" /></div><div className="mt-4 h-44"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chart}><defs><linearGradient id="run" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#41d7c7" stopOpacity={.5}/><stop offset="95%" stopColor="#41d7c7" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="#ffffff10" /><XAxis dataKey="ball" hide /><YAxis hide /><Tooltip contentStyle={{ background:'#102234', border:'1px solid #ffffff12' }} /><Area type="monotone" dataKey="runs" stroke="#41d7c7" fill="url(#run)" /></AreaChart></ResponsiveContainer></div></section>
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        {[['Predictions', 'Predict the next over', '/predictions'], ['Leaderboard', 'Top fan performers', '/leaderboard'], ['Fan Zone', `${live.chat.length} recent messages`, '/fan-zone']].map(([title, text, to]) =>
          <NavLink key={title} to={to} className="surface group rounded-2xl p-5"><div className="flex items-center justify-between"><h2 className="font-black">{title}</h2><ChevronRight className="text-slate-600 transition group-hover:translate-x-1 group-hover:text-cyan" /></div><p className="mt-2 text-sm text-slate-400">{text}</p></NavLink>)}
      </div>
    </main>
  )
}

function ChatPanel({ live, compact = false }) {
  const { user } = useAuth()
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const chatScrollRef = useRef(null)
  const send = async event => {
    event.preventDefault()
    if (!user) return setError('Please sign in to join the chat.')
    const messageText = text.trim()
    if (!messageText) return setError('Enter a message.')
    try {
      const { data } = await api.post('/matches/demo/chat', { text: messageText })
      live.setChat(previous => [
        ...previous.filter(message => message.id !== data.id),
        data
      ].slice(-100))
      setText('')
      setError('')
    }
    catch (err) { setError(err.response?.data?.error || 'Could not send message') }
  }
  useEffect(() => {
    const element = chatScrollRef.current
    if (element) element.scrollTop = element.scrollHeight
  }, [live.chat])
  return (
    <section className={`surface flex flex-col rounded-2xl ${compact ? 'h-[430px]' : 'h-[520px]'}`}>
      <div className="flex items-center justify-between border-b border-white/5 px-4 py-4"><div><h2 className="font-black">Fan chat</h2><p className="text-xs text-slate-500">{live.chat.length} live messages</p></div><Users size={18} className="text-cyan" /></div>
      <div ref={chatScrollRef} className="chat-scroll flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {live.chat.length === 0 && <p className="py-10 text-center text-sm text-slate-500">Be the first to react to the match.</p>}
        {live.chat.map((m, i) => {
          const displayName = m.name?.trim() || user.name
          const avatar = m.avatar || `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(displayName)}`
          return (
            <div key={m.id || i} className="flex gap-3">
              <img src={avatar} alt="" className="h-8 w-8 rounded-full bg-slate-700" />
              <div>
                <p className="text-xs font-black">
                  {displayName}
                  <span className="ml-2 font-normal text-slate-600">{new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </p>
                <p className="mt-1 text-sm text-slate-300">{m.text}</p>
              </div>
            </div>
          )
        })}
      </div>
      <form onSubmit={send} className="border-t border-white/5 p-3"><div className="flex gap-2"><input value={text} onChange={e => setText(e.target.value)} maxLength={500} placeholder={user ? 'Share your reaction...' : 'Sign in to chat'} className="theme-input min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-3 text-sm focus:border-cyan/50 focus:outline-none" /><button className="grid h-10 w-10 place-items-center rounded-xl bg-cyan text-ink" aria-label="Send message"><Send size={16} /></button></div>{error && <p className="mt-2 text-xs text-rose-300">{error}</p>}</form>
    </section>
  )
}

function MatchTabs() {
  return (
    <nav className="mb-5 flex gap-2 overflow-x-auto border-b border-white/5 pb-3" aria-label="Match navigation">
      <NavLink to="/matches/demo" end className={({ isActive }) => `shrink-0 rounded-xl px-4 py-2 text-sm font-black transition ${isActive ? 'bg-cyan text-ink' : 'border border-white/10 text-slate-400 hover:border-cyan/40 hover:text-cyan'}`}>
        Live Scoreboard
      </NavLink>
      <NavLink to="/matches/demo/ball-by-ball" className={({ isActive }) => `shrink-0 rounded-xl px-4 py-2 text-sm font-black transition ${isActive ? 'bg-cyan text-ink' : 'border border-white/10 text-slate-400 hover:border-cyan/40 hover:text-cyan'}`}>
        Ball-by-ball Feed
      </NavLink>
    </nav>
  )
}

function BallByBallFeed({ live }) {
  const match = live.match
  const [selectedOver, setSelectedOver] = useState(null)
  const sortedBalls = [...live.balls].sort((a, b) => b.seq - a.seq)
  const availableOvers = [...new Set(live.balls.map(ball => ball.over).filter(Boolean))].sort((a, b) => b - a)
  const activeOver = selectedOver ?? availableOvers[0] ?? null
  const feedBalls = selectedOver
    ? sortedBalls.filter(ball => ball.over === selectedOver)
    : sortedBalls

  return (
    <main className="mx-auto w-full max-w-[1800px] px-3 py-6 sm:px-4 sm:py-8 lg:px-8">
      <div className="mb-5"><StatusPill status={match?.inningsEnded ? 'Completed' : 'Live'} /><h1 className="mt-3 text-2xl font-black leading-tight sm:text-3xl">{match?.teamA?.short || 'IND'} vs {match?.teamB?.short || 'AUS'} <span className="block text-slate-500 sm:inline">— Ball-by-ball</span></h1></div>
      <MatchTabs />
      <section className="surface w-full rounded-2xl p-3 sm:p-5">
        <div className="flex items-center justify-between">
          <div><p className="text-[10px] font-black uppercase tracking-widest text-cyan">Live coverage</p><h2 className="mt-1 font-black">Ball-by-ball Feed</h2></div>
          <span className="rounded-full bg-cyan/10 px-2 py-1 text-xs font-bold text-cyan">LIVE</span>
        </div>
        <nav className="mt-4 overflow-x-auto border-b border-white/5 pb-3" aria-label="Ball-by-ball over navigation">
          <div className="flex min-w-max gap-2">
            <button type="button" onClick={() => setSelectedOver(null)} className={`rounded-xl px-3 py-2 text-xs font-black transition ${selectedOver === null ? 'bg-cyan text-ink' : 'border border-white/10 bg-white/5 text-slate-400 hover:border-cyan/40'}`}>All overs</button>
            {availableOvers.map(over => (
              <button type="button" key={over} onClick={() => setSelectedOver(over)} className={`rounded-xl px-3 py-2 text-xs font-black transition ${activeOver === over && selectedOver !== null ? 'bg-cyan text-ink' : 'border border-white/10 bg-white/5 text-slate-400 hover:border-cyan/40'}`}>Over {over}</button>
            ))}
          </div>
        </nav>
        <div className="mt-4 space-y-2">
          {feedBalls.map(ball => (
            <article key={ball.seq} className="delivery-enter grid grid-cols-[40px_54px_minmax(0,1fr)] items-start gap-2 rounded-xl border-b border-white/5 py-4 last:border-0 sm:grid-cols-[52px_90px_minmax(0,1fr)] sm:gap-3">
              <strong className="shrink-0 text-xs text-cyan sm:text-sm">{ball.deliveryLabel || `${ball.over}.${ball.ball}`}</strong>
              <span className={`w-fit max-w-full rounded-md px-1.5 py-1 text-[10px] font-black sm:px-2 sm:text-xs ${ball.wicket ? 'bg-rose-500 text-white' : ball.extras?.type === 'wide' ? 'bg-violet-500 text-white' : ball.extras?.type === 'no-ball' ? 'bg-orange-500 text-ink' : ball.runs >= 4 ? 'bg-cyan text-ink' : ball.runs === 0 ? 'bg-slate-700' : 'bg-amber text-ink'}`}>{ball.wicket ? 'WICKET' : ball.extras?.type === 'wide' ? 'WIDE' : ball.extras?.type === 'no-ball' ? 'NO-BALL' : ball.runs === 0 ? 'DOT' : `${ball.runs} RUN${ball.runs === 1 ? '' : 'S'}`}</span>
              <div className="min-w-0">
                <p className="text-sm font-bold">
                  {ball.extras?.type === 'wide' ? (
                    <><span className="text-violet-300">Wide</span><span className="font-normal text-slate-500"> — no batter faced the delivery from {ball.bowler?.name || 'the bowler'}</span></>
                  ) : (
                    <>
                      <span className="text-cyan">
                        {(() => {
                          const strikerAtDelivery = ball.atCreaseBefore?.find(player => player.role === 'striker')
                          const faced = ball.facedBatter || strikerAtDelivery
                          return `${faced?.lineupNumber ? `${faced.lineupNumber}. ` : ''}${faced?.name || ball.strikerName || ball.batter?.name || 'Batter'}`
                        })()}
                      </span>
                      <span className="ml-2 text-[10px] font-black uppercase text-cyan">Faced</span>
                      <span className="font-normal text-slate-500"> {ball.bowler?.name || 'the bowler'}</span>
                    </>
                  )}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  At crease: {(ball.atCreaseBefore || []).map((player, index) => (
                    <span key={player.name}>{index > 0 && ' · '}<span className="text-slate-300">{player.lineupNumber ? `${player.lineupNumber}. ` : ''}{player.name} ({player.role === 'striker' || index === ball.strikerIndex ? 'Striker' : 'Non-striker'})</span></span>
                  ))}
                  {!ball.atCreaseBefore?.length && (
                    <><span className="text-slate-300">{ball.strikerName || ball.batter?.name} (Striker)</span>{ball.nonStrikerName && <> · <span className="text-slate-300">{ball.nonStrikerName} (Non-striker)</span></>}</>
                  )}
                </p>
                <p className="mt-2 text-xs font-bold text-slate-500">
                  Score after delivery: {ball.scoreAfter ?? '—'}/{ball.wicketsAfter ?? '—'}
                  {typeof ball.batterAfter?.runs === 'number' && (
                    <span className="ml-2 font-normal">
                      · {ball.batterAfter.name} {ball.batterAfter.runs} ({ball.batterAfter.balls})
                    </span>
                  )}
                </p>
                <p className="mt-2 rounded-lg bg-white/5 px-3 py-2 text-sm leading-6 text-slate-300">{ball.commentary || 'Generating AI commentary...'}</p>
              </div>
            </article>
          ))}
          {feedBalls.length === 0 && <p className="py-10 text-center text-sm text-slate-500">Waiting for the first live delivery...</p>}
        </div>
      </section>
    </main>
  )
}

function MatchCentre({ live }) {
  const match = live.match
  const { user } = useAuth()
  const [restartMessage, setRestartMessage] = useState('')
  const restartMatch = async () => {
    try {
      setRestartMessage('Starting new match...')
      const { data } = await api.post('/matches/demo/restart')
      live.setMatch(data.match)
      live.setBalls(data.match.lastDeliveries || [])
      live.setChat([])
      live.setLeaderboard([])
      setRestartMessage('')
    } catch (error) {
      setRestartMessage('')
      console.error(error.response?.data?.error || 'Could not restart match')
    }
  }
  return (
    <main className="mx-auto max-w-[1800px] px-3 py-6 sm:px-4 sm:py-8 lg:px-8">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><StatusPill status={match?.inningsEnded ? 'Completed' : 'Live'} /><h1 className="mt-3 text-3xl font-black">{match?.teamA?.short || 'IND'} vs {match?.teamB?.short || 'AUS'} <span className="text-slate-500">— 2nd T20</span></h1></div><span className="text-sm text-slate-400">Wankhede Stadium · Mumbai</span></div>
      {match?.inningsEnded && (
        <section className="mb-5 rounded-2xl border border-cyan/30 bg-cyan/10 p-5 text-center">
          <p className="text-[10px] font-black uppercase tracking-[.25em] text-cyan">Match result</p>
          <h2 className="mt-2 text-2xl font-black">{match.result}</h2>
          {user && (
            <button onClick={restartMatch} disabled={Boolean(restartMessage)} className="mt-4 rounded-xl bg-cyan px-5 py-2.5 text-sm font-black text-ink disabled:cursor-not-allowed disabled:opacity-70">
              {restartMessage || 'Start new match'}
            </button>
          )}
        </section>
      )}
      <MatchTabs />
      <div className="grid gap-5 xl:grid-cols-[1.25fr_.75fr] 2xl:grid-cols-[1.35fr_.65fr]">
        <div className="space-y-5">
          <ScoreCard match={match} expanded />
          <section className="surface rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-black">At the crease</h2>
              <div className="text-right text-xs text-slate-500">
                <p>
                  Partnership {match?.partnership?.runs ?? 0} runs
                  <span className="ml-1">
                    ({match?.partnership?.ballsText || '0.0'} overs · {match?.partnership?.balls ?? 0} balls)
                  </span>
                </p>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between rounded-xl border border-amber/20 bg-amber/5 px-4 py-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-amber">Bowler</p>
                <p className="mt-1 font-black">{match?.currentBowler?.name || 'M. Starc'}</p>
              </div>
              <div className="text-right">
                <strong className="text-sm">{match?.currentBowler?.wickets || 0}-{match?.currentBowler?.runs || 0}</strong>
                <p className="mt-1 text-xs text-slate-500">{match?.bowlerBallsInOver || 0}/6 balls · Econ {match?.currentBowler?.economy || '0.00'}</p>
              </div>
            </div>
            <div className="mt-4 grid gap-px overflow-hidden rounded-xl bg-white/5 sm:grid-cols-2">
              {(match?.currentBatsmen || []).map((bat, i) => {
                const lineupNumber = (match?.teamA?.squad || []).findIndex(player => player.name === bat.name) + 1
                return (
                  <div key={bat.name} className="theme-card bg-[#102234] p-4">
                    <div className="flex justify-between">
                      <span className={i === match?.strikerIndex ? 'font-bold text-cyan' : 'font-bold'}>
                        {lineupNumber > 0 && <span className="mr-2 inline-grid h-6 w-6 place-items-center rounded-full bg-white/10 text-[10px]">{lineupNumber}</span>}
                        {bat.name}{i === match?.strikerIndex && ' *'}
                      </span>
                      <strong>{bat.runs}<span className="text-xs text-slate-500"> ({bat.balls})</span></strong>
                    </div>
                    <p className="mt-2 text-xs text-slate-500">{bat.fours} fours · {bat.sixes} sixes · SR {bat.strikeRate}</p>
                  </div>
                )
              })}
            </div>
          </section>
          <section className="surface rounded-2xl p-5">
              <div className="mb-4"><p className="text-[10px] font-black uppercase tracking-widest text-cyan">Live scorecard</p><h2 className="mt-1 font-black">India batting & Australia bowling</h2></div>
              <div className="grid gap-5 lg:grid-cols-2">
                <div className="overflow-x-auto">
                  <h3 className="mb-2 text-sm font-black">Batting</h3>
                  <table className="w-full text-left text-xs">
                    <thead className="text-slate-500"><tr><th className="py-2">Player</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th><th>Out</th></tr></thead>
                    <tbody className="divide-y divide-white/5">
                      {(match?.battingScorecard || []).map(player => (
                        <tr key={player.name}>
                          <td className="py-2.5 pr-2 font-bold"><span className="mr-2 text-slate-500">{player.lineupNumber}</span>{player.name}</td>
                          <td className="font-black text-cyan">{player.runs}</td><td>{player.balls}</td><td>{player.fours}</td><td>{player.sixes}</td><td>{player.strikeRate}</td><td className="max-w-24 truncate text-slate-400">{player.wicket ? 'Yes' : 'Not out'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="overflow-x-auto">
                  <h3 className="mb-2 text-sm font-black">Bowling</h3>
                  <table className="w-full text-left text-xs">
                    <thead className="text-slate-500"><tr><th className="py-2">Player</th><th>O</th><th>R</th><th>W</th><th>Econ</th></tr></thead>
                    <tbody className="divide-y divide-white/5">
                      {(match?.bowlingScorecard || []).filter(player => player.balls > 0).map(player => (
                        <tr key={player.name}>
                          <td className="py-2.5 pr-2 font-bold"><span className="mr-2 text-slate-500">{player.lineupNumber}</span>{player.name}</td>
                          <td>{player.overs}</td><td>{player.runs}</td><td className="font-black text-cyan">{player.wickets}</td><td>{player.economy}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          <section className="surface rounded-2xl p-5">
            <div className="mb-4"><p className="text-[10px] font-black uppercase tracking-widest text-cyan">Playing squads</p><h2 className="mt-1 font-black">Team line-ups</h2></div>
            <div className="grid gap-4 md:grid-cols-2">
              {[match?.teamA, match?.teamB].map((team, teamIndex) => (
                <div key={team?.short || teamIndex} className="overflow-hidden rounded-xl border border-white/5">
                  <div className="flex items-center gap-3 bg-white/5 px-4 py-3">
                    <span className="grid h-9 w-9 place-items-center rounded-full text-xs font-black text-white" style={{ background: team?.color || '#25384a' }}>{team?.short}</span>
                    <div><h3 className="text-sm font-black">{team?.name}</h3><p className="text-[10px] text-slate-500">{team?.squad?.length || 0} players</p></div>
                  </div>
                  <ol className="divide-y divide-white/5">
                    {(team?.squad || []).map((player, index) => (
                      <li key={player.name} className={`flex items-center gap-3 px-4 py-2.5 ${match?.currentBatsmen?.some(bat => bat.name === player.name) ? 'bg-cyan/10' : ''}`}>
                        <span className={`w-5 text-xs font-bold ${match?.currentBatsmen?.some(bat => bat.name === player.name) ? 'text-cyan' : 'text-slate-600'}`}>{index + 1}</span>
                        <span className="min-w-0 flex-1 truncate text-sm font-bold">{player.name}</span>
                        <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{player.role}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            </div>
          </section>
        </div>
        <div className="space-y-5"><PredictionCard live={live} /><ChatPanel live={live} compact /></div>
      </div>
    </main>
  )
}

function PredictionCard({ live }) {
  const { user } = useAuth()
  const [bucket, setBucket] = useState('')
  const [submitted, setSubmitted] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiPrediction, setAiPrediction] = useState(null)
  const over = Math.floor((live.match?.legalBalls || 0) / 6) + 1
  const matchEnded = Boolean(live.match?.inningsEnded)
  useEffect(() => {
    setBucket('')
    setSubmitted('')
    setMessage('')
    setAiPrediction(null)
  }, [over])
  const getAiPrediction = async () => {
    if (!user) return setMessage('Sign in to use AI prediction.')
    if (matchEnded) return setMessage('Predictions are closed because the match has ended.')
    setAiLoading(true)
    setMessage('')
    try {
      const { data } = await api.post('/matches/demo/predictions/ai')
      setAiPrediction(data)
      setBucket(data.bucket)
    } catch (err) {
      setMessage(err.response?.data?.error || 'Could not generate an AI prediction')
    } finally {
      setAiLoading(false)
    }
  }
  const submit = async () => {
    if (!user) return setMessage('Sign in to submit a prediction.')
    if (!bucket) return setMessage('Choose a run range first.')
    if (matchEnded) return setMessage('Predictions are closed because the match has ended.')
    setSubmitting(true)
    setMessage('')
    try {
      await api.post('/matches/demo/predictions', { innings: live.match?.currentInnings || 1, over, bucket })
      setSubmitted(bucket); setMessage('Prediction locked!')
      window.dispatchEvent(new CustomEvent('prediction-submitted'))
    } catch (err) { setMessage(err.response?.data?.error || 'Could not submit prediction') }
    finally { setSubmitting(false) }
  }
  return (
    <section className="surface rounded-2xl p-5">
      <div className="flex items-center justify-between"><div><p className="text-[10px] font-black uppercase tracking-widest text-cyan">Next over prediction</p><h2 className="mt-1 text-xl font-black">Over {over}</h2></div><span className="rounded-full bg-amber/10 px-2 py-1 text-xs font-black text-amber">Locked on start</span></div>
      <div className="mt-5 grid grid-cols-3 gap-2">
        {['0-5', '6-10', '11+'].map(option => <button type="button" key={option} onClick={() => { setBucket(option); setSubmitted(''); setMessage('') }} disabled={submitted || matchEnded} className={`rounded-xl border py-3 text-sm font-black transition ${bucket === option || submitted === option ? 'border-cyan bg-cyan text-ink' : 'border-white/10 bg-white/5 hover:border-cyan/40'} disabled:cursor-not-allowed disabled:opacity-60`}>{option}<span className="block text-[9px] font-bold opacity-60">RUNS</span></button>)}
      </div>
      {aiPrediction && (
        <div className="mt-3 rounded-xl border border-cyan/20 bg-cyan/5 p-3">
          <div className="flex items-center justify-between"><span className="text-xs font-black text-cyan">{aiPrediction.source === 'groq' ? 'Groq' : 'Match-data'} prediction: {aiPrediction.bucket}</span><span className="text-xs text-slate-400">{aiPrediction.confidence}% confidence</span></div>
          <p className="mt-1 text-xs leading-5 text-slate-400">{aiPrediction.reason}</p>
        </div>
      )}
      <button type="button" onClick={getAiPrediction} disabled={submitted || aiLoading || matchEnded} className="mt-3 w-full rounded-xl border border-cyan/30 py-3 text-sm font-black text-cyan disabled:cursor-not-allowed disabled:opacity-40">{aiLoading ? 'Groq is analyzing...' : 'Predict with Groq AI'}</button>
      <button type="button" onClick={submit} disabled={!bucket || !!submitted || submitting || matchEnded} className="mt-3 w-full rounded-xl bg-cyan py-3 text-sm font-black text-ink disabled:cursor-not-allowed disabled:opacity-40">{submitting ? 'Submitting...' : submitted ? 'Prediction submitted' : 'Lock prediction'}</button>
      {message && <p role="status" className="mt-3 text-center text-xs text-slate-400">{message}</p>}
    </section>
  )
}

function PredictionsPage({ live }) {
  const { user } = useAuth()
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(false)

  const loadHistory = () => {
    if (!user) {
      setHistory([])
      return
    }
    setLoading(true)
    api.get('/matches/demo/predictions/history')
      .then(({ data }) => setHistory(data))
      .catch(() => setHistory([]))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadHistory()
    window.addEventListener('prediction-submitted', loadHistory)
    return () => window.removeEventListener('prediction-submitted', loadHistory)
  }, [user, live.match?.legalBalls, live.match?.inningsEnded])

  return (
    <main className="mx-auto max-w-[1800px] px-3 py-6 sm:px-4 sm:py-8 lg:px-8">
      <h1 className="text-3xl font-black">Predictions</h1><p className="mt-2 text-sm text-slate-400">Read the over. Make your call.</p>
      <div className="mt-6 grid gap-5 lg:grid-cols-[420px_1fr] xl:grid-cols-[460px_1fr]">
        <PredictionCard live={live} />
        <section className="surface rounded-2xl p-5">
          <h2 className="font-black">Prediction history</h2>
          {!user && <div className="mt-5 rounded-xl border border-dashed border-white/10 py-14 text-center"><Crown className="mx-auto text-slate-600" /><p className="mt-3 text-sm text-slate-500">Sign in to view your predictions.</p></div>}
          {user && loading && <p className="mt-5 text-center text-sm text-slate-500">Loading prediction history...</p>}
          {user && !loading && history.length === 0 && <div className="mt-5 rounded-xl border border-dashed border-white/10 py-14 text-center"><Crown className="mx-auto text-slate-600" /><p className="mt-3 text-sm text-slate-500">No predictions submitted yet.</p></div>}
          {user && history.length > 0 && (
            <div className="mt-5 overflow-x-auto rounded-xl border border-white/5">
              <div className="min-w-[420px]">
              <div className="grid grid-cols-[70px_1fr_90px_90px] bg-white/5 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-slate-500"><span>Over</span><span>Prediction</span><span>Actual</span><span>Points</span></div>
              {history.map(item => (
                <div key={`${item.innings}-${item.over}`} className="grid grid-cols-[70px_1fr_90px_90px] items-center border-t border-white/5 px-4 py-3 text-sm">
                  <strong className="text-cyan">{item.over}</strong>
                  <div><strong>{item.bucket} runs</strong><p className={`mt-1 text-[10px] font-bold uppercase ${item.status === 'scored' ? 'text-slate-500' : 'text-amber'}`}>{item.status}</p></div>
                  <span className="text-slate-300">{item.actualRuns ?? '—'}</span>
                  <strong className={item.points === 10 ? 'text-cyan' : 'text-slate-300'}>{item.points}</strong>
                </div>
              ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}

function LeaderboardPage({ live }) {
  const rows = live.leaderboard
  return (
    <main className="mx-auto max-w-[1800px] px-3 py-6 sm:px-4 sm:py-8 lg:px-8">
      <div className="flex items-end justify-between"><div><p className="text-xs font-black uppercase tracking-[.25em] text-cyan">Live ranking</p><h1 className="mt-2 text-3xl font-black">Leaderboard</h1></div><Trophy className="text-amber" /></div>
      <section className="surface mt-6 overflow-x-auto rounded-2xl">
        <div className="min-w-[420px]">
        <div className="grid grid-cols-[60px_1fr_90px_90px] gap-x-4 px-5 py-3 text-[10px] font-black uppercase tracking-widest text-slate-500 md:grid-cols-[70px_1fr_120px_120px_120px]"><span>Rank</span><span>Name</span><span>Points</span><span className="hidden md:block">Correct</span><span className="hidden md:block">Predictions</span></div>
        {rows.length === 0 && <div className="py-14 text-center"><Crown className="mx-auto text-slate-600" /><p className="mt-3 text-sm text-slate-500">Make a prediction to join the leaderboard.</p></div>}
        {rows.map(row => <div key={row.userId || row.rank} className="table-row grid grid-cols-[60px_1fr_90px_90px] gap-x-4 items-center px-5 py-4 md:grid-cols-[70px_1fr_120px_120px_120px]"><span className={`font-black ${row.rank <= 3 ? 'text-amber' : 'text-slate-400'}`}>#{row.rank}</span><span className="flex items-center gap-3"><strong className="truncate">{row.name}</strong></span><strong className="text-cyan">{row.points}</strong><span className="hidden text-slate-300 md:block">{row.correct}</span><span className="hidden text-slate-300 md:block">{row.total}</span></div>)}
        </div>
      </section>
    </main>
  )
}

function FanZone({ live }) { return <main className="mx-auto max-w-[1800px] px-3 py-6 sm:px-4 sm:py-8 lg:px-8"><h1 className="mb-6 text-3xl font-black">Fan Zone</h1><ChatPanel live={live} /></main> }

function AskAI({ live, floating = false }) {
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(false)
  const [listening, setListening] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [voiceEnabled, setVoiceEnabled] = useState(true)
  const voiceTranscriptRef = useRef('')
  const { user } = useAuth()
  useEffect(() => () => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  }, [])

  const speakAnswer = text => {
    if (!voiceEnabled || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'en-IN'
    utterance.rate = 1
    utterance.onstart = () => setSpeaking(true)
    utterance.onend = () => setSpeaking(false)
    utterance.onerror = () => setSpeaking(false)
    window.speechSynthesis.speak(utterance)
  }

  const stopSpeaking = () => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    setSpeaking(false)
  }

  const toggleListening = () => {
    if (listening) {
      window.activeMatchRecognition?.stop()
      setListening(false)
      return
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) {
      setMessages(prev => [...prev, { role: 'ai', text: 'Voice input is not supported by this browser. Please use Chrome or Edge.' }])
      return
    }
    const recognition = new SpeechRecognition()
    window.activeMatchRecognition = recognition
    recognition.lang = 'en-IN'
    recognition.interimResults = true
    recognition.continuous = false
    recognition.onstart = () => setListening(true)
    recognition.onresult = event => {
      let transcript = ''
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        transcript += event.results[i][0].transcript
      }
      const finalTranscript = transcript.trim()
      voiceTranscriptRef.current = finalTranscript
      setQuestion(finalTranscript)
    }
    recognition.onerror = () => setListening(false)
    recognition.onend = () => {
      setListening(false)
      const spokenQuestion = voiceTranscriptRef.current.trim()
      voiceTranscriptRef.current = ''
      if (spokenQuestion) submitQuestion(spokenQuestion)
    }
    recognition.start()
  }

  const submitQuestion = async currentQuestion => {
    const current = currentQuestion?.trim()
    if (!current || loading) return
    if (!user) {
      setMessages(prev => [...prev, { role: 'user', text: current }, { role: 'ai', text: 'Please sign in to ask the match assistant.' }])
      setQuestion('')
      return
    }
    setMessages(prev => [...prev, { role: 'user', text: current }]); setQuestion(''); setLoading(true)
    try {
      const { data } = await api.post('/matches/demo/ask', { question: current })
      setMessages(prev => [...prev, { role: 'ai', text: data.answer }])
      speakAnswer(data.answer)
    } catch (err) {
      const answer = err.response?.data?.error || 'Unable to answer right now.'
      setMessages(prev => [...prev, { role: 'ai', text: answer }])
      speakAnswer(answer)
    }
    finally { setLoading(false) }
  }

  const ask = async event => {
    event?.preventDefault()
    await submitQuestion(question)
  }
  return (
    <section className={`${floating ? 'surface h-[470px]' : 'surface h-[620px]'} flex flex-col rounded-2xl`}>
      <div className="flex items-center justify-between gap-3 border-b border-white/5 px-5 py-4">
        <div className="flex items-center gap-3"><span className="ai-orb grid h-9 w-9 place-items-center rounded-full bg-cyan text-ink"><Sparkles size={18} /></span><div><h2 className="font-black">Ask the Match</h2><p className="text-xs text-slate-500">Answers from live match data</p></div></div>
        <div className="flex items-center gap-2">
          {speaking && <button type="button" onClick={stopSpeaking} className="grid h-9 w-9 place-items-center rounded-full border border-rose-400/30 text-rose-400" aria-label="Stop voice response"><Square size={14} fill="currentColor" /></button>}
          <button type="button" onClick={() => { stopSpeaking(); setVoiceEnabled(value => !value) }} className={`grid h-9 w-9 place-items-center rounded-full border transition ${voiceEnabled ? 'border-cyan/40 bg-cyan/10 text-cyan' : 'border-white/10 text-slate-500'}`} aria-label={voiceEnabled ? 'Disable spoken responses' : 'Enable spoken responses'} title={voiceEnabled ? 'Voice responses on' : 'Voice responses off'}>
            {voiceEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
        </div>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
        {messages.length === 0 && <div className="grid h-full place-items-center"><div className="text-center"><Sparkles className="mx-auto text-cyan" /><p className="mt-3 text-sm font-bold">What do you want to know?</p><div className="mt-4 flex flex-wrap justify-center gap-2">{['Top scorer?', 'Current run rate?', 'Last over?'].map(q => <button key={q} onClick={() => setQuestion(q)} className="rounded-full border border-white/10 px-3 py-2 text-xs text-slate-400">{q}</button>)}</div></div></div>}
        {messages.map((m, i) => <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}><p className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${m.role === 'user' ? 'bg-cyan text-ink' : 'bg-white/7 text-slate-200'}`}>{m.text}</p></div>)}
        {loading && <p className="text-xs text-cyan">Checking match data...</p>}
      </div>
      <form onSubmit={ask} className="border-t border-white/5 p-3">
        <div className="flex gap-2">
          <button type="button" onClick={toggleListening} className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border transition ${listening ? 'border-rose-400 bg-rose-500 text-white animate-pulse' : 'border-white/10 bg-white/5 text-cyan'}`} aria-label={listening ? 'Stop voice input' : 'Start voice input'} title={listening ? 'Listening...' : 'Speak your question'}>
            <Mic size={18} />
          </button>
          <input value={question} onChange={e => setQuestion(e.target.value)} placeholder={listening ? 'Listening...' : 'Ask about the match...'} className="theme-input min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-4 text-sm focus:border-cyan/50 focus:outline-none" />
          <button className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-cyan text-ink" aria-label="Ask AI"><Send size={17} /></button>
        </div>
      </form>
    </section>
  )
}

function AskPage({ live }) { return <main className="mx-auto max-w-[1800px] px-3 py-6 sm:px-4 sm:py-8 lg:px-8"><AskAI live={live} /></main> }

function ProfilePage({ live }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  const profileStats = (live?.leaderboard || []).find(
    row => row.userId === user.id || row.name?.trim().toLowerCase() === user.name?.trim().toLowerCase()
  )
  const predictionPoints = profileStats?.points ?? 0
  const correctCalls = profileStats?.correct ?? 0
  const leaderboardRank = profileStats?.rank ? `#${profileStats.rank}` : '—'
  return (
    <main className="mx-auto max-w-[1800px] px-3 py-8 sm:px-4 sm:py-10 lg:px-8">
      <section className="surface rounded-2xl p-5 sm:p-6"><div className="flex items-center gap-4"><img src={user.avatar} alt="" className="h-16 w-16 shrink-0 rounded-full bg-slate-700 sm:h-20 sm:w-20" /><div className="min-w-0"><p className="text-xs font-black uppercase tracking-widest text-cyan">{user.role}</p><h1 className="mt-1 truncate text-2xl font-black sm:text-3xl">{user.name}</h1><p className="mt-1 truncate text-sm text-slate-400">{user.email}</p></div></div><div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-3">{[['Prediction points', predictionPoints],['Correct calls', correctCalls],['Leaderboard rank', leaderboardRank]].map(([label, value]) => <div key={label} className="rounded-xl bg-white/5 p-4 text-center"><strong className="text-xl">{value}</strong><p className="mt-1 text-xs text-slate-500">{label}</p></div>)}</div></section>
    </main>
  )
}

function AdminPage({ live }) {
  const { user } = useAuth()
  const [result, setResult] = useState('')
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== 'admin') return <main className="max-w-[1800px] px-4 py-20 text-center lg:px-8"><ShieldCheck className="mx-auto text-cyan" /><h1 className="mt-4 text-3xl font-black">Admin access required</h1><p className="mt-2 text-slate-400">This area is restricted to match administrators.</p></main>
  const simulate = async () => { try { await api.post('/matches/demo/simulate'); setResult('One delivery generated.') } catch (err) { setResult(err.response?.data?.error || 'Simulation failed') } }
  return (
    <main className="mx-auto max-w-[1800px] px-3 py-6 sm:px-4 sm:py-8 lg:px-8"><h1 className="text-3xl font-black">Admin dashboard</h1><div className="mt-6 grid gap-3 sm:grid-cols-2 md:grid-cols-3">{[['Users','1,284'],['Predictions','3,920'],['Live messages',String(live.chat.length)]].map(([label,value]) => <div key={label} className="surface rounded-2xl p-5"><p className="text-sm text-slate-400">{label}</p><strong className="mt-2 block text-3xl">{value}</strong></div>)}</div><section className="surface mt-5 rounded-2xl p-5"><h2 className="font-black">Match simulation</h2><p className="mt-2 text-sm text-slate-400">Match <strong>demo</strong> is running automatically. Generate one extra delivery manually.</p><button onClick={simulate} className="mt-5 w-full rounded-xl bg-cyan px-5 py-3 text-sm font-black text-ink sm:w-auto">Generate delivery</button>{result && <p className="mt-3 text-sm text-cyan">{result}</p>}</section></main>
  )
}

function Protected({ children }) {
  const { user } = useAuth()
  return user ? children : <Navigate to="/login" replace />
}

function Footer() {
  return (
    <footer className="mt-auto border-t border-white/5 px-4 py-5 text-center text-xs text-slate-500">
      Created with <span className="text-red-500" aria-label="red heart">♥</span> by <span className="font-bold text-slate-300">Vivek Kumar Singh</span>
    </footer>
  )
}

function App() {
  const [openMenu, setOpenMenu] = useState(false)
  const [aiOpen, setAiOpen] = useState(false)
  const [theme, setTheme] = useState(() => localStorage.getItem('krikbuzz_theme') || 'dark')
  const live = useLiveMatch()

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
    localStorage.setItem('krikbuzz_theme', theme)
  }, [theme])

  const toggleTheme = () => setTheme(current => current === 'dark' ? 'light' : 'dark')

  return (
    <AuthProvider>
      <div className="shell">
        <Header openMenu={openMenu} setOpenMenu={setOpenMenu} theme={theme} toggleTheme={toggleTheme} />
        <Routes>
          <Route path="/" element={<Landing live={live} />} />
          <Route path="/home" element={<HomeDashboard live={live} />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/signup" element={<AuthPage mode="signup" />} />
          <Route path="/matches/:id/ball-by-ball" element={<BallByBallFeed live={live} />} />
          <Route path="/matches/:id" element={<MatchCentre live={live} />} />
          <Route path="/predictions" element={<PredictionsPage live={live} />} />
          <Route path="/leaderboard" element={<LeaderboardPage live={live} />} />
          <Route path="/fan-zone" element={<Protected><FanZone live={live} /></Protected>} />
          <Route path="/ask" element={<AskPage live={live} />} />
          <Route path="/profile" element={<ProfilePage live={live} />} />
          <Route path="/admin" element={<AdminPage live={live} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <Footer />
        <button onClick={() => setAiOpen(!aiOpen)} className="ai-orb fixed bottom-5 right-5 z-40 grid h-14 w-14 place-items-center rounded-full bg-cyan text-ink" aria-label={aiOpen ? 'Close Ask AI' : 'Open Ask AI'}>{aiOpen ? <X /> : <Sparkles />}</button>
        {aiOpen && <div className="fixed bottom-24 right-5 z-40 w-[calc(100%-40px)] max-w-md lg:max-w-lg"><AskAI live={live} floating /></div>}
      </div>
    </AuthProvider>
  )
}

export default App
