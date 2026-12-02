import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ArrowRight, Bot, Briefcase, Building2, Cloud, Database, Dices, Gauge, GitBranch, Layers, Link2, Lock, ServerCog, ShieldCheck, Sparkles, UserCog, Users, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/* ------------------------------------------------------------------ shared */
export const BRAND = 'bg-gradient-to-r from-blue-600 to-indigo-500 text-white hover:from-blue-500 hover:to-indigo-400 shadow-md shadow-blue-500/20'
const css = (o: Record<string, string>) => o as React.CSSProperties

export function Eyebrow({ children, tone = 'text-blue-600' }: { children: ReactNode; tone?: string }) {
  return <p className={cn('text-[11px] font-semibold uppercase tracking-[0.2em]', tone)}>{children}</p>
}
export function SectionHead({ eyebrow, title, lead, tone }: { eyebrow: string; title: string; lead?: string; tone?: string }) {
  return (
    <div className="wl-reveal mb-8 text-center">
      <Eyebrow tone={tone}>{eyebrow}</Eyebrow>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">{title}</h2>
      {lead && <p className="mx-auto mt-2 max-w-2xl text-sm leading-6 text-slate-600">{lead}</p>}
    </div>
  )
}

/* ------------------------------------------------------------------ 1. role explorer */
type Role = { id: string; icon: LucideIcon; label: string; lands: string; title: string; points: string[]; img: string; tone: string }
const ROLES: Role[] = [
  { id: 'director', icon: Building2, label: 'Delivery director', lands: 'Portfolio', title: 'See the whole portfolio before the client does', points: ['Health score per engagement - with the drivers behind it', 'Commitments at risk and budget burn next to the forecast', 'Monday-morning view instead of a Friday-night surprise'], img: '/media/shots/portfolio.jpg', tone: 'from-blue-600 to-indigo-500' },
  { id: 'dm', icon: UserCog, label: 'Delivery manager', lands: 'Engagement', title: 'Run many teams without living in Jira', points: ['Blocked, overdue and stale work surfaced automatically', 'Actions grouped by urgency: today, this week, when convenient', 'Weekly client narrative written from the real numbers'], img: '/media/shots/engagement.jpg', tone: 'from-violet-600 to-fuchsia-500' },
  { id: 'lead', icon: Users, label: 'Team lead', lands: 'AI Insights', title: 'Know which ticket will slip before it does', points: ['Slip-risk per ticket, trained on your own history', 'Early warnings against each team\'s own normal', 'Coaching view on request - team-level by default'], img: '/media/shots/insights.jpg', tone: 'from-amber-500 to-orange-500' },
  { id: 'client', icon: Briefcase, label: 'Client', lands: 'Client view', title: 'A status they can trust - and verify', points: ['A date with a probability, not a promise', 'Client view hides people and internal detail', 'PDF / Excel reports built from the same figures on screen'], img: '/media/shots/forecast.jpg', tone: 'from-emerald-600 to-teal-500' },
]

export function RoleExplorer({ onDemo }: { onDemo: () => void }) {
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    if (paused) return
    const t = setInterval(() => setI((x) => (x + 1) % ROLES.length), 7000)
    return () => clearInterval(t)
  }, [paused])
  const r = ROLES[i]
  const Icon = r.icon
  return (
    <section id="roles" className="relative z-10 mx-auto w-full max-w-6xl px-6 pb-20 pt-16" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <SectionHead eyebrow="Built for every seat at the table" title="Pick a role. See what they get." lead="One engine, one set of numbers - a different first screen for each person who has to answer for delivery." />
      <div className="wl-reveal mx-auto flex w-fit max-w-full flex-wrap justify-center gap-1 rounded-full border border-slate-200 bg-white p-1 shadow-sm" role="tablist" aria-label="Roles">
        {ROLES.map((x, k) => {
          const I = x.icon
          return (
            <button key={x.id} role="tab" aria-selected={k === i} type="button" onClick={() => setI(k)} className={cn('relative inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition', k === i ? 'bg-slate-900 text-white shadow' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900')}>
              <I className="h-4 w-4" /> {x.label}
              {k === i && !paused && <span className="absolute inset-x-4 -bottom-[3px] h-[2px] overflow-hidden rounded-full bg-white/30"><span key={i} className="block h-full w-full origin-left bg-white" style={{ animation: 'wl-progress 7s linear forwards' }} /></span>}
            </button>
          )
        })}
      </div>
      <div className="wl-reveal mt-8 grid items-center gap-8 lg:grid-cols-[1fr_1.45fr]" style={css({ '--d': '0.1s' })}>
        <div key={r.id} className="animate-in fade-in-0 slide-in-from-left-3 duration-500">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs text-slate-600 shadow-sm"><span className={cn('inline-flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br text-white', r.tone)}><Icon className="h-3 w-3" /></span>Lands on <strong className="font-semibold text-slate-900">{r.lands}</strong></div>
          <h3 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900">{r.title}</h3>
          <ul className="mt-4 space-y-3">
            {r.points.map((pt, k) => (
              <li key={pt} className="flex items-start gap-3 text-sm leading-6 text-slate-700 animate-in fade-in-0 slide-in-from-left-2 fill-mode-backwards duration-500" style={{ animationDelay: `${120 + k * 90}ms` }}>
                <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full bg-gradient-to-br', r.tone)} />{pt}
              </li>
            ))}
          </ul>
          <Button className={cn('mt-6', BRAND)} onClick={onDemo}>See it in the demo <ArrowRight /></Button>
        </div>
        <div className="wl-frame relative">
          <div className="wl-frame-bar"><i /><i /><i /><span className="ml-3 truncate text-[11px] text-slate-500">{r.lands.toLowerCase()} - {r.label.toLowerCase()}</span></div>
          <img key={r.img} src={r.img} alt={`${r.lands} screen`} width={1280} height={720} loading="lazy" />
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ 2. animated data-flow diagram */
type Node = { id: string; icon: LucideIcon; title: string; sub: string; detail: string }
const SOURCES: Node[] = [
  { id: 'jira', icon: Database, title: 'Jira Cloud / Data Center', sub: 'any number of sites and boards', detail: 'Each board is connected read-only with its own encrypted credential - several clients\' Jira sites side by side. Nothing is installed in the client\'s Jira.' },
  { id: 'ado', icon: Cloud, title: 'Azure DevOps Boards', sub: 'work items, iterations, parents', detail: 'Connected with a read-only PAT via WIQL: work items, state history, iterations and parent features - a client on Azure DevOps sits next to a client on Jira in the same portfolio.' },
  { id: 'github', icon: GitBranch, title: 'GitHub Issues', sub: 'issues, labels, milestones', detail: 'Issues for a repository with a fine-grained read token; milestones become sprints and status labels become workflow states.' },
  { id: 'import', icon: Layers, title: 'Any other tracker', sub: 'GitLab, Linear, Asana, monday, ClickUp, ServiceNow...', detail: 'Upload a CSV / JSON export and columns are matched automatically - plus legacy Excel status workbooks so history does not start from zero.' },
]
const ENGINE: Node[] = [
  { id: 'std', icon: Layers, title: 'Standardise', sub: 'statuses, people, sprints', detail: 'Every workflow is mapped to one set of statuses, people are matched across sites and sprints are aligned - so a number means the same thing everywhere.' },
  { id: 'score', icon: Gauge, title: 'Score and detect', sub: 'health, risk, warnings', detail: 'Health per engagement, slip-risk per ticket (trained on your own history) and early warnings against each series\' own normal.' },
  { id: 'forecast', icon: Dices, title: 'Forecast', sub: '10,000 futures', detail: 'Monte-Carlo over real throughput: a likely date, a safe bet and the probability of each commitment landing on time.' },
  { id: 'ai', icon: Sparkles, title: 'Explain', sub: 'narrative + assistant', detail: 'The AI turns the computed results into a narrative and answers questions - it never invents a number.' },
]
const VIEWS: Node[] = [
  { id: 'v-dir', icon: Building2, title: 'Portfolio', sub: 'directors', detail: 'Every engagement ranked by health, with the drivers, commitments at risk and budget burn.' },
  { id: 'v-dm', icon: UserCog, title: 'Engagement', sub: 'delivery managers', detail: 'Commitments, forecast, budget and the weekly narrative for one engagement.' },
  { id: 'v-team', icon: Users, title: 'AI Insights', sub: 'team leads', detail: 'Risk table, early warnings and actions grouped by urgency.' },
  { id: 'v-client', icon: Briefcase, title: 'Client view and reports', sub: 'clients', detail: 'People and internal detail hidden; PDF / Excel from the same figures.' },
]

function FlowNode({ n, active, onClick, tone }: { n: Node; active: boolean; onClick: () => void; tone: string }) {
  const Icon = n.icon
  return (
    <button type="button" onClick={onClick} onMouseEnter={onClick} aria-pressed={active}
      className={cn('wl-card flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition', active ? 'border-indigo-400 ring-2 ring-indigo-200' : '')}>
      <span className={cn('inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br text-white', tone)}><Icon className="h-4 w-4" /></span>
      <span className="min-w-0"><span className="block truncate text-sm font-medium text-slate-900">{n.title}</span><span className="block truncate text-[11px] text-slate-500">{n.sub}</span></span>
    </button>
  )
}

export function FlowDiagram() {
  const all = useMemo(() => [...SOURCES, ...ENGINE, ...VIEWS], [])
  const [active, setActive] = useState<string>('score')
  const cur = all.find((n) => n.id === active) ?? ENGINE[1]
  return (
    <section id="how" className="relative z-10 mx-auto w-full max-w-6xl px-6 pb-20">
      <SectionHead eyebrow="How it works" title="From every tracker you work in to one defensible answer." lead="Jira, Azure DevOps, GitHub or any export - hover or tap any step. Data flows left to right, read-only, through one analytics engine." />
      <div className="wl-reveal wl-card rounded-3xl p-5 md:p-7">
        <div className="relative grid gap-4 md:grid-cols-[1fr_72px_1.1fr_72px_1fr] md:items-center">
          <div className="space-y-2">
            <p className="px-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">Work trackers - read-only</p>
            {SOURCES.map((n) => <FlowNode key={n.id} n={n} active={active === n.id} onClick={() => setActive(n.id)} tone="from-slate-700 to-slate-500" />)}
          </div>
          <Connector />
          <div className="rounded-2xl border border-indigo-200 bg-gradient-to-b from-indigo-50/80 to-white p-3">
            <p className="px-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-indigo-600">Analytics engine</p>
            <div className="mt-2 space-y-2">{ENGINE.map((n) => <FlowNode key={n.id} n={n} active={active === n.id} onClick={() => setActive(n.id)} tone={n.id === 'ai' ? 'from-violet-600 to-fuchsia-500' : 'from-blue-600 to-indigo-500'} />)}</div>
          </div>
          <Connector />
          <div className="space-y-2">
            <p className="px-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">One view per role</p>
            {VIEWS.map((n) => <FlowNode key={n.id} n={n} active={active === n.id} onClick={() => setActive(n.id)} tone="from-emerald-600 to-teal-500" />)}
          </div>
        </div>
        <div key={cur.id} className="mt-5 flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 animate-in fade-in-0 slide-in-from-bottom-1 duration-300">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white"><cur.icon className="h-4 w-4" /></span>
          <div><p className="text-sm font-semibold text-slate-900">{cur.title}</p><p className="mt-0.5 text-sm leading-6 text-slate-600">{cur.detail}</p></div>
        </div>
      </div>
    </section>
  )
}

function Connector() {
  const ys = [40, 112, 184, 256]
  const path = (y: number) => `M0 ${y} C 36 ${y}, 36 148, 72 148`
  return (
    <div className="hidden h-full items-center justify-center md:flex" aria-hidden>
      <svg viewBox="0 0 72 296" className="h-[296px] w-[72px] overflow-visible">
        {ys.map((y, k) => (
          <g key={y}>
            <path d={path(y)} fill="none" stroke="#c7d2fe" strokeWidth="2" />
            <circle r="3.5" fill="#6366f1"><animateMotion dur={`${2.2 + k * 0.3}s`} repeatCount="indefinite" begin={`${k * 0.4}s`} path={path(y)} /></circle>
          </g>
        ))}
      </svg>
    </div>
  )
}

/* ------------------------------------------------------------------ 3. playgrounds */
const DRIVERS: { key: string; label: string; w: number; hint: string }[] = [
  { key: 'flow', label: 'Flow', w: 0.2, hint: 'Work finished vs work started' },
  { key: 'blockers', label: 'Blockers', w: 0.25, hint: 'Blocked tickets and how long they stay blocked' },
  { key: 'timeliness', label: 'Timeliness', w: 0.25, hint: 'Overdue and stale work' },
  { key: 'commitments', label: 'Commitments', w: 0.2, hint: 'Share of promises likely to land on time' },
  { key: 'budget', label: 'Budget', w: 0.1, hint: 'Burn vs budget and the forecast finish' },
]

export function HealthPlayground() {
  const [v, setV] = useState<Record<string, number>>({ flow: 72, blockers: 48, timeliness: 55, commitments: 64, budget: 80 })
  const score = Math.round(DRIVERS.reduce((a, d) => a + v[d.key] * d.w, 0))
  const band = score >= 70 ? 'green' : score >= 45 ? 'amber' : 'red'
  const weakest = DRIVERS.reduce((a, d) => (v[d.key] < v[a.key] ? d : a), DRIVERS[0])
  const color = band === 'green' ? '#059669' : band === 'amber' ? '#d97706' : '#dc2626'
  const C = 2 * Math.PI * 44
  return (
    <div className="wl-card rounded-3xl p-6">
      <div className="flex items-start justify-between gap-4">
        <div><Eyebrow>Try it - health score</Eyebrow><h3 className="mt-1 text-lg font-semibold text-slate-900">Move a driver. Watch the score explain itself.</h3></div>
        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">Live</span>
      </div>
      <div className="mt-5 grid gap-6 sm:grid-cols-[120px_1fr] sm:items-center">
        <div className="relative mx-auto h-[120px] w-[120px]">
          <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
            <circle cx="50" cy="50" r="44" fill="none" stroke="#e2e8f0" strokeWidth="10" />
            <circle cx="50" cy="50" r="44" fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - score / 100)} style={{ transition: 'stroke-dashoffset 0.5s cubic-bezier(0.2,0.8,0.2,1), stroke 0.4s' }} />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center"><span className="text-3xl font-semibold tabular-nums text-slate-900">{score}</span><span className="text-[11px] font-semibold uppercase tracking-wide" style={{ color }}>{band === 'green' ? 'Healthy' : band === 'amber' ? 'Watch' : 'Attention'}</span></div>
        </div>
        <div className="space-y-3">
          {DRIVERS.map((d) => (
            <label key={d.key} className="block" title={d.hint}>
              <span className="flex items-center justify-between text-xs"><span className="font-medium text-slate-700">{d.label} <span className="text-slate-400">- {Math.round(d.w * 100)}%</span></span><span className="tabular-nums text-slate-500">{v[d.key]}</span></span>
              <input type="range" min={0} max={100} value={v[d.key]} onChange={(e) => setV({ ...v, [d.key]: Number(e.target.value) })} className="wl-range mt-1 w-full" aria-label={d.label} />
            </label>
          ))}
        </div>
      </div>
      <p className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-600"><strong className="text-slate-900">Why:</strong> {weakest.label.toLowerCase()} is the weakest driver ({v[weakest.key]}) - {weakest.hint.toLowerCase()}. The score is never a black box: each driver and its weight is shown on the real page.</p>
    </div>
  )
}

/** Normal CDF approximation (Abramowitz-Stegun) - enough for an illustrative probability curve. */
function cdf(z: number) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z))
  const d = 0.3989423 * Math.exp((-z * z) / 2)
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))))
  return z > 0 ? 1 - p : p
}

export function ForecastPlayground() {
  const open = 461, pace = 24.3, sd = 3.6
  const mean = open / pace // ~19 weeks
  const [target, setTarget] = useState(16)
  const prob = Math.round(cdf((target - mean) / sd) * 100)
  const safe = Math.ceil(mean + 1.04 * sd) // 85%
  const likely = Math.round(mean)
  const W = 320, H = 120, maxW = 30
  const x = (w: number) => (w / maxW) * W
  const y = (n: number) => H - (n / open) * (H - 10)
  const pts = Array.from({ length: maxW + 1 }, (_, w) => [x(w), y(Math.min(open, w * pace))] as const)
  const d = pts.map(([px, py], k) => `${k ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`).join(' ')
  const tone = prob >= 85 ? '#059669' : prob >= 50 ? '#d97706' : '#dc2626'
  const label = prob >= 85 ? 'Safe to promise' : prob >= 50 ? 'Likely, with risk' : 'Descope or move the date'
  return (
    <div className="wl-card rounded-3xl p-6">
      <div className="flex items-start justify-between gap-4">
        <div><Eyebrow>Try it - forecast</Eyebrow><h3 className="mt-1 text-lg font-semibold text-slate-900">Drag the target date. Get an honest probability.</h3></div>
        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">Live</span>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
        {[['Open tickets', open.toLocaleString()], ['Pace / week', pace], ['Likely finish', `${likely} wks`]].map(([l, val]) => <div key={l as string} className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-2"><p className="text-[10px] uppercase tracking-wide text-slate-500">{l}</p><p className="text-sm font-semibold tabular-nums text-slate-900">{val}</p></div>)}
      </div>
      <svg viewBox={`0 0 ${W} ${H + 18}`} className="mt-4 w-full overflow-visible">
        <defs><linearGradient id="fpg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#6366f1" stopOpacity="0.3" /><stop offset="1" stopColor="#6366f1" stopOpacity="0" /></linearGradient></defs>
        <line x1="0" x2={W} y1={y(open)} y2={y(open)} stroke="#94a3b8" strokeDasharray="4 4" />
        <text x="2" y={y(open) - 4} fontSize="9" fill="#64748b">All {open} tickets</text>
        <path d={`${d} L${W} ${H} L0 ${H} Z`} fill="url(#fpg)" />
        <path d={d} fill="none" stroke="#4f46e5" strokeWidth="2.5" />
        <line x1={x(safe)} x2={x(safe)} y1="8" y2={H} stroke="#059669" strokeDasharray="3 3" /><text x={x(safe) + 4} y={H - 6} fontSize="8" fill="#059669">safe bet 85%</text>
        <g style={{ transition: 'transform 0.25s' }} transform={`translate(${x(target)} 0)`}>
          <line x1="0" x2="0" y1="4" y2={H} stroke={tone} strokeWidth="2" />
          <circle cx="0" cy={y(Math.min(open, target * pace))} r="5" fill={tone} stroke="#fff" strokeWidth="2" />
        </g>
        {[0, 10, 20, 30].map((w) => <text key={w} x={x(w)} y={H + 14} fontSize="9" fill="#94a3b8" textAnchor={w === 0 ? 'start' : w === 30 ? 'end' : 'middle'}>wk {w}</text>)}
      </svg>
      <label className="mt-2 block">
        <span className="flex items-center justify-between text-xs"><span className="font-medium text-slate-700">Target: week {target}</span><span className="font-semibold tabular-nums" style={{ color: tone }}>{prob}% chance everything is done</span></span>
        <input type="range" min={6} max={30} value={target} onChange={(e) => setTarget(Number(e.target.value))} className="wl-range mt-1 w-full" aria-label="Target week" />
      </label>
      <p className="mt-3 rounded-xl border px-3 py-2 text-xs leading-5" style={{ borderColor: tone + '55', background: tone + '12', color: '#1e293b' }}><strong style={{ color: tone }}>{label}.</strong> Likely finish week {likely}; safe bet (85%) week {safe}. The real forecast runs 10,000 simulations over your actual daily throughput.</p>
    </div>
  )
}

/* ------------------------------------------------------------------ 4. trust strip */
export const TRUST = [
  { icon: ShieldCheck, title: 'Grounded by design', desc: 'The model never produces a number. It interprets questions and explains results; every figure is computed from tickets and can be traced back to them.' },
  { icon: Lock, title: 'Secrets stay secret', desc: 'Tracker credentials are encrypted at rest; the assistant refuses to discuss keys, tokens, passwords or configuration and scrubs anything that looks like one.' },
  { icon: Users, title: 'Team-level by default', desc: 'Individual views exist to support coaching, not ranking. A client view removes names and e-mail addresses from everything shared outside the team.' },
  { icon: ServerCog, title: 'Enterprise basics built in', desc: 'Single sign-on (OpenID Connect), role-based access, audit log, CSRF and rate limiting, backups, and a self-hosted option. Ticket text is never sent to a language model unless you enable it.' },
  { icon: Link2, title: 'Read-only connections', desc: 'Nothing is installed in your or your client\'s Jira, Azure DevOps or GitHub; every tracker is read with its own encrypted credential.' },
  { icon: Bot, title: 'AI you can switch off', desc: 'The language model is optional. Without it, every insight, narrative and answer is still produced by the deterministic engine.' },
]

export function TrustStrip() {
  const [open, setOpen] = useState<number>(0)
  return (
    <section id="trust" className="relative z-10 mx-auto w-full max-w-6xl px-6 pb-20">
      <SectionHead eyebrow="Trust and security" title="AI you can audit. Data you control." tone="text-emerald-600" />
      <div className="wl-reveal grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {TRUST.map((t, i) => {
          const Icon = t.icon
          const on = open === i
          return (
            <button key={t.title} type="button" onClick={() => setOpen(i)} onMouseEnter={() => setOpen(i)} aria-expanded={on}
              className={cn('wl-card flex flex-col items-center gap-2 rounded-2xl px-3 py-4 text-center transition', on && 'border-emerald-400 ring-2 ring-emerald-100')}>
              <span className={cn('inline-flex h-10 w-10 items-center justify-center rounded-xl transition', on ? 'bg-emerald-600 text-white' : 'bg-emerald-50 text-emerald-600')}><Icon className="h-5 w-5" /></span>
              <span className="text-xs font-semibold leading-4 text-slate-900">{t.title}</span>
            </button>
          )
        })}
      </div>
      <div className="wl-reveal mt-3 min-h-[64px] rounded-2xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 text-sm leading-6 text-slate-700">
        <span key={open} className="animate-in fade-in-0 duration-300"><strong className="text-slate-900">{TRUST[open].title}.</strong> {TRUST[open].desc}</span>
      </div>
    </section>
  )
}

export { ROLES, SOURCES, ENGINE, VIEWS }
