import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, BarChart3, Bot, Briefcase, Building2, Clock, Dices, FileOutput, Flag, Link2, Lock, LogIn, Mail, Play, ServerCog, ShieldCheck, Sparkles, UserCog, Users, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { homeFor, useSession } from '@/hooks/useSession'
import { AuthDialog, type AuthMode } from '@/modules/auth/AuthDialog'
import { cn } from '@/lib/utils'
import { ASSISTANT_NAME, WelcomeAssistant, askPulse } from './WelcomeAssistant'
import './welcome.css'

/* ------------------------------------------------------------------ content */
const BRAND = 'bg-gradient-to-r from-blue-600 to-indigo-500 text-white hover:from-blue-500 hover:to-indigo-400 shadow-md shadow-blue-500/20'

const FEATURES: { icon: LucideIcon; title: string; desc: string; tag?: 'New' | 'AI' }[] = [
  { icon: Briefcase, title: 'Portfolio and engagement health', desc: 'Every engagement on one page with an explainable health score: flow, blockers, timeliness, commitments and budget - each driver shown.', tag: 'New' },
  { icon: Flag, title: 'Commitments with a probability', desc: 'Epics, releases and sprints become promises automatically, each with progress, due date and the chance of landing on time.', tag: 'New' },
  { icon: Sparkles, title: 'AI Insights that explain', desc: 'Slip-risk per ticket trained on your own history, early warnings per team, person and board, and actions grouped by urgency.', tag: 'AI' },
  { icon: Dices, title: 'Honest delivery forecast', desc: 'Monte-Carlo over real throughput: a likely date, a safe bet and the chance of finishing by any target, on a burn-up chart.' },
  { icon: Users, title: 'People and teams, without surveillance', desc: 'Load, blocked time and cycle time against the team average - team-level by default, coaching view on request.' },
  { icon: FileOutput, title: 'Client-ready narrative and reports', desc: 'A verdict, the key figures with change, a watch list and PDF / Excel reports built from the same numbers you see on screen.' },
]

/** Hero try-strip: real questions the visitor can ask Pulse AI with one click. */
const TRY_QUESTIONS = ['What does this product do?', 'How does the forecast work?', 'How does the AI stay trustworthy?', 'Is my data safe?', 'Can I try it?']

/** Value by audience - the "why it pays off" section. */
const OUTCOMES: { icon: LucideIcon; who: string; title: string; points: string[]; tone: string }[] = [
  { icon: Building2, who: 'Delivery directors', title: 'See the whole portfolio before the client does', points: ['Health score per engagement with the drivers behind it', 'Commitments at risk and budget burn next to the forecast', 'Monday-morning view instead of a Friday-night surprise'], tone: 'from-blue-600 to-indigo-500' },
  { icon: UserCog, who: 'Delivery managers', title: 'Run many teams without living in Jira', points: ['Blocked, overdue and stale work surfaced automatically', 'Actions grouped by urgency: do today, this week, when convenient', 'Weekly client narrative written from the real numbers'], tone: 'from-violet-600 to-fuchsia-500' },
  { icon: Users, who: 'Clients and stakeholders', title: 'A status they can trust - and verify', points: ['A date with a probability, not a promise', 'Client view hides people and internal detail', 'PDF / Excel reports built from the same figures on screen'], tone: 'from-emerald-600 to-teal-500' },
]

export const SHOWCASE: { id: string; label: string; title: string; desc: string; img: string; to: string }[] = [
  { id: 'portfolio', label: 'Portfolio', title: 'Every engagement, ranked by health', desc: 'An explainable 0-100 score per engagement with its drivers, week-over-week change and the next commitment due.', img: '/media/shots/portfolio.jpg', to: '/demo' },
  { id: 'engagement', label: 'Engagement', title: 'Commitments, budget and forecast together', desc: 'Epics, releases and sprints with a probability of landing on time, next to burn and the forecast finish date.', img: '/media/shots/engagement.jpg', to: '/demo' },
  { id: 'insights', label: 'AI Insights', title: 'Risk that explains itself', desc: 'Slip-risk per ticket with its factors, early warnings against each series\' own normal and actions grouped by urgency.', img: '/media/shots/insights.jpg', to: '/demo' },
  { id: 'assistant', label: 'AI Assistant', title: 'Ask in plain language', desc: 'Every answer is computed by the analytics engine and links back to the tickets - nothing is invented.', img: '/media/shots/assistant.jpg', to: '/demo' },
  { id: 'forecast', label: 'Forecast', title: 'A date you can defend', desc: 'A likely date, a safe bet and the chance of finishing by any target, from your real throughput.', img: '/media/shots/forecast.jpg', to: '/demo' },
]

/** Team behind the product - add a member here and the Team section renders it. */
const TEAM: { name: string; role: string; blurb: string; email?: string; initials: string; tone: string }[] = [
  { name: 'Gangadhar Ambati', role: 'Project guidance and leadership', blurb: 'Guidance, direction and continuous support in shaping this initiative.', email: 'Gangadhar.Ambati@endava.com', initials: 'GA', tone: 'from-blue-600 to-indigo-500' },
  { name: 'Suraj Shende', role: 'Design and development', blurb: 'Solution design, development and implementation.', email: 'Suraj-Gopal.Shende@endava.com', initials: 'SS', tone: 'from-violet-600 to-fuchsia-500' },
]

const STEPS = [
  { n: '1', icon: Link2, title: 'Connect, read-only', desc: 'Add the Jira boards you work in - several sites at once, per-board credentials stored encrypted. Nothing is installed in your client\'s Jira. Legacy Excel status workbooks can be imported too.' },
  { n: '2', icon: Sparkles, title: 'Let the engine and AI work', desc: 'Statuses are standardised, risk is scored, commitments get a probability, early warnings are detected and the narrative is written - all from the same numbers.' },
  { n: '3', icon: BarChart3, title: 'Open the view for your role', desc: 'Directors land on the portfolio, delivery managers on their engagements, teams on their boards; a client view hides people and internal detail.' },
]

const TRUST = [
  { icon: ShieldCheck, title: 'Grounded by design', desc: 'The model never produces a number. It interprets questions and explains results; every figure is computed from tickets and can be traced back to them.' },
  { icon: Lock, title: 'Secrets stay secret', desc: 'Jira credentials are encrypted at rest; the assistant refuses to discuss keys, tokens, passwords or configuration and scrubs anything that looks like one.' },
  { icon: Users, title: 'Team-level by default', desc: 'Individual views exist to support coaching, not ranking. A client view removes names and e-mail addresses from everything shared outside the team.' },
  { icon: ServerCog, title: 'Enterprise basics built in', desc: 'Single sign-on (OpenID Connect), role-based access, audit log, CSRF and rate limiting, backups, and a self-hosted option. Ticket text is never sent to a language model unless you enable it.' },
]

/* ------------------------------------------------------------------ hooks */
/** Adds `is-visible` to every `.wl-reveal` descendant once it scrolls into view. */
function useReveal(root: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const host = root.current
    if (!host) return
    const els = Array.from(host.querySelectorAll<HTMLElement>('.wl-reveal'))
    if (!('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('is-visible')); return }
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) if (en.isIntersecting) { en.target.classList.add('is-visible'); io.unobserve(en.target) }
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 })
    els.forEach((e) => io.observe(e))
    return () => io.disconnect()
  }, [root])
}

/* ------------------------------------------------------------------ pieces */
function Eyebrow({ children, tone = 'text-blue-600' }: { children: ReactNode; tone?: string }) {
  return <p className={cn('text-[11px] font-semibold uppercase tracking-[0.2em]', tone)}>{children}</p>
}

function SectionHead({ eyebrow, title, lead, tone }: { eyebrow: string; title: string; lead?: string; tone?: string }) {
  return (
    <div className="wl-reveal mb-8 text-center">
      <Eyebrow tone={tone}>{eyebrow}</Eyebrow>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">{title}</h2>
      {lead && <p className="mx-auto mt-2 max-w-2xl text-sm leading-6 text-slate-600">{lead}</p>}
    </div>
  )
}

function TryPulse() {
  return (
    <div className="wl-card relative overflow-hidden rounded-2xl p-4">
      <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-violet-200/50 blur-2xl" aria-hidden />
      <div className="relative flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-500 text-white shadow-md shadow-indigo-500/25"><Bot className="h-4 w-4" /></span>
        <div className="min-w-0"><p className="text-sm font-semibold text-slate-900">New here? Ask {ASSISTANT_NAME}</p><p className="text-xs text-slate-500">Instant answers about the product - try one:</p></div>
      </div>
      <div className="relative mt-3 flex flex-wrap gap-1.5">
        {TRY_QUESTIONS.map((q, i) => (
          <button key={q} type="button" onClick={() => askPulse(q)} className="wl-fade-up rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-violet-400 hover:bg-violet-50 hover:text-violet-800" style={{ '--d': `${0.5 + i * 0.08}s` } as React.CSSProperties}>
            <Sparkles className="mr-1 inline h-3 w-3 text-violet-500" />{q}
          </button>
        ))}
      </div>
    </div>
  )
}

function TiltCard({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const onMove = (e: React.MouseEvent) => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5
    const y = (e.clientY - r.top) / r.height - 0.5
    el.style.transform = `perspective(900px) rotateY(${x * 8}deg) rotateX(${-y * 8}deg) translateY(-4px)`
  }
  const reset = () => { if (ref.current) ref.current.style.transform = '' }
  return <div ref={ref} onMouseMove={onMove} onMouseLeave={reset} className={cn('wl-card wl-tilt rounded-2xl', className)}>{children}</div>
}

/* ------------------------------------------------------------------ 3D hero scene */
function Scene() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const onMove = (e: MouseEvent) => {
      const r = el.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width - 0.5
      const y = (e.clientY - r.top) / r.height - 0.5
      el.style.setProperty('--ry', `${-18 + x * 16}deg`)
      el.style.setProperty('--rx', `${12 - y * 10}deg`)
    }
    const reset = () => { el.style.setProperty('--ry', '-18deg'); el.style.setProperty('--rx', '12deg') }
    const host = el.parentElement!
    host.addEventListener('mousemove', onMove)
    host.addEventListener('mouseleave', reset)
    return () => { host.removeEventListener('mousemove', onMove); host.removeEventListener('mouseleave', reset) }
  }, [])
  const bars = [42, 68, 55, 80, 64, 90, 72]
  const tile = 'rounded-lg border border-slate-200/80 bg-slate-50 p-2'
  return (
    <div className="wl-scene relative mx-auto h-[420px] w-full max-w-[560px]">
      <div ref={ref} className="wl-stage h-full w-full">
        <div className="wl-orbit text-indigo-400"><span /></div>
        <div className="wl-orbit text-violet-400" style={{ inset: '-80px', animationDuration: '40s', animationDirection: 'reverse' }}><span /></div>

        {/* main panel: portfolio health */}
        <div className="wl-panel left-[6%] top-[10%] h-[280px] w-[70%] p-4" style={{ '--z': '0px', '--dur': '8s' } as React.CSSProperties}>
          <div className="mb-3 flex items-center justify-between">
            <span className="wl-panel-title">Portfolio health</span>
            <span className="flex gap-1"><i className="h-2 w-2 rounded-full bg-red-400" /><i className="h-2 w-2 rounded-full bg-amber-400" /><i className="h-2 w-2 rounded-full bg-emerald-500" /></span>
          </div>
          <div className="mb-3 grid grid-cols-3 gap-2">
            {[['Healthy', '6', 'text-emerald-600'], ['Watch', '3', 'text-amber-600'], ['Attention', '1', 'text-red-600']].map(([l, v, c]) => (
              <div key={l} className={tile}>
                <p className="text-[9px] uppercase tracking-wide text-slate-500">{l}</p>
                <p className={cn('text-lg font-semibold', c)}>{v}</p>
              </div>
            ))}
          </div>
          <div className="flex h-[120px] items-end gap-2 rounded-lg border border-slate-200/80 bg-slate-50 p-3">
            {bars.map((h, i) => (
              <div key={i} className="wl-bar flex-1 rounded-t-md bg-gradient-to-t from-blue-600 to-indigo-400" style={{ height: `${h}%`, '--d': `${0.2 + i * 0.12}s` } as React.CSSProperties} />
            ))}
          </div>
        </div>

        {/* donut */}
        <div className="wl-panel right-[2%] top-[0%] h-[170px] w-[34%] p-3" style={{ '--z': '70px', '--dur': '6.5s', '--delay': '-2s' } as React.CSSProperties}>
          <span className="wl-panel-title">Work status</span>
          <svg viewBox="0 0 100 100" className="mx-auto mt-1 h-[110px] w-[110px] -rotate-90">
            <circle cx="50" cy="50" r="40" fill="none" stroke="#e2e8f0" strokeWidth="12" />
            <circle cx="50" cy="50" r="40" fill="none" stroke="#10b981" strokeWidth="12" className="wl-ring" style={{ '--off': '110' } as React.CSSProperties} />
            <circle cx="50" cy="50" r="40" fill="none" stroke="#2563eb" strokeWidth="12" className="wl-ring" style={{ '--off': '190', animationDelay: '1s' } as React.CSSProperties} />
          </svg>
        </div>

        {/* trend */}
        <div className="wl-panel bottom-[4%] right-[8%] h-[130px] w-[46%] p-3" style={{ '--z': '110px', '--dur': '7.5s', '--delay': '-4s' } as React.CSSProperties}>
          <span className="wl-panel-title">Forecast burn-up</span>
          <svg viewBox="0 0 200 70" className="mt-2 h-[80px] w-full">
            <defs><linearGradient id="wlg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#6366f1" stopOpacity="0.35" /><stop offset="1" stopColor="#6366f1" stopOpacity="0" /></linearGradient></defs>
            <path d="M0 60 L30 48 L60 52 L90 30 L120 36 L150 18 L180 22 L200 10 L200 70 L0 70 Z" fill="url(#wlg)" />
            <path d="M0 60 L30 48 L60 52 L90 30 L120 36 L150 18 L180 22 L200 10" fill="none" stroke="#4f46e5" strokeWidth="2.5" className="wl-line" />
          </svg>
        </div>

        {/* commitments */}
        <div className="wl-panel left-[2%] -top-[6%] h-[132px] w-[36%] p-3" style={{ '--z': '170px', '--dur': '7s', '--delay': '-3s' } as React.CSSProperties}>
          <div className="flex items-center justify-between">
            <span className="wl-panel-title">Commitments</span>
            <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[8px] font-semibold text-emerald-700">7 of 9 on track</span>
          </div>
          <div className="mt-2 space-y-1.5">
            {[['Release 4.2', 86, 'bg-emerald-500'], ['Checkout epic', 61, 'bg-emerald-500'], ['Data migration', 38, 'bg-amber-400'], ['Sprint 47', 72, 'bg-emerald-500']].map(([l, p, c]) => (
              <div key={l as string} className="flex items-center gap-2">
                <span className="w-[46%] truncate text-[8px] text-slate-600">{l}</span>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200"><span className={cn('wl-bar block h-full rounded-full', c as string)} style={{ width: `${p}%` }} /></span>
                <span className="w-6 text-right text-[8px] tabular-nums text-slate-500">{p}%</span>
              </div>
            ))}
          </div>
        </div>

        {/* deployments */}
        <div className="wl-panel -bottom-[4%] left-[20%] h-[74px] w-[42%] p-3" style={{ '--z': '120px', '--dur': '6.8s', '--delay': '-5s' } as React.CSSProperties}>
          <span className="wl-panel-title">Deployments</span>
          <div className="relative mt-2 grid grid-cols-3 gap-2 text-center">
            <span className="wl-pipe-dot" />
            {[['Dev pending', '18', 'text-amber-600'], ['Dev deployed', '41', 'text-blue-600'], ['Prod deployed', '37', 'text-emerald-600']].map(([l, v, c]) => (
              <div key={l} className="rounded-md border border-slate-200/80 bg-slate-50 px-1 py-1"><p className={cn('text-sm font-semibold leading-none', c)}>{v}</p><p className="mt-0.5 text-[8px] text-slate-500">{l}</p></div>
            ))}
          </div>
        </div>

        {/* people chip */}
        <div className="wl-panel bottom-[22%] left-[4%] flex h-[56px] w-[30%] items-center gap-2 p-2.5" style={{ '--z': '150px', '--dur': '6s', '--delay': '-1s' } as React.CSSProperties}>
          <div className="flex -space-x-2">
            {['bg-blue-500', 'bg-emerald-500', 'bg-violet-500', 'bg-amber-500'].map((c) => <span key={c} className={cn('h-6 w-6 rounded-full border-2 border-white', c)} />)}
          </div>
          <div><p className="text-[11px] font-medium leading-tight text-slate-900">181 people</p><p className="text-[9px] text-slate-500">10 boards, 12 projects</p></div>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ info dialogs: Product / Demo / Team */
export type InfoTab = 'product' | 'demo' | 'team'

function InfoDialog({ tab, onOpenChange }: { tab: InfoTab | null; onOpenChange: (o: boolean) => void }) {
  const nav = useNavigate()
  const go = (url: string) => { onOpenChange(false); nav(url) }
  const head = {
    product: { eyebrow: 'Product', title: 'Everything a delivery leader asks for, answered.', lead: "Each module is built on the same standardised statuses and the same analytics engine, so a number on one page always means the same thing on another - and in the AI's answers." },
    demo: { eyebrow: 'Demo', title: 'See it for yourself.', lead: 'Two ways to explore the product on realistic synthetic data - no account needed.' },
    team: { eyebrow: 'Team', title: 'The people behind the product.', lead: 'Conceptualised and built at Endava with the guidance, direction and encouragement of:' },
  }[tab ?? 'product']
  return (
    <Dialog open={tab !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-[960px]">
        <DialogHeader>
          <Eyebrow>{head.eyebrow}</Eyebrow>
          <DialogTitle className="text-2xl font-semibold text-slate-900">{head.title}</DialogTitle>
          <DialogDescription className="text-slate-600">{head.lead}</DialogDescription>
        </DialogHeader>
        {tab === 'product' && (
          <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{FEATURES.map((f) => <FeatureCard key={f.title} f={f} />)}</div>
        )}
        {tab === 'demo' && (
          <div className="mt-2 grid gap-4 md:grid-cols-2">
            <button type="button" onClick={() => go('/demo')} className="wl-demo-card group relative overflow-hidden rounded-3xl p-6 text-left text-white">
              <div className="wl-demo-orb" />
              <div className="relative flex items-center justify-between">
                <span className="wl-demo-logo"><Play className="h-6 w-6 fill-current" /></span>
                <span className="rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider backdrop-blur">13 chapters | ~6 min</span>
              </div>
              <h3 className="relative mt-6 text-2xl font-semibold tracking-tight">Interactive demo</h3>
              <p className="relative mt-2 text-sm leading-6 text-white/85">Click through the real product on a synthetic workspace: the challenge, how data flows, portfolio health, commitments, forecast and AI Insights - with live, animated visuals.</p>
              <ul className="relative mt-4 flex flex-wrap gap-1.5 text-[11px]">
                {['Keyboard driven', 'Pause anytime', 'Speaker notes', 'No sign-up'].map((t) => <li key={t} className="rounded-full border border-white/25 bg-white/10 px-2 py-0.5">{t}</li>)}
              </ul>
              <span className="relative mt-6 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-indigo-700 shadow-lg transition group-hover:gap-3">Start the demo <ArrowRight className="h-3.5 w-3.5" /></span>
            </button>
            <button type="button" onClick={() => go('/tour')} className="wl-card group relative overflow-hidden rounded-3xl p-6 text-left">
              <div className="relative overflow-hidden rounded-2xl border border-slate-200">
                <img src="/media/product-tour-poster.jpg" alt="" className="aspect-video w-full object-cover transition duration-500 group-hover:scale-[1.03]" loading="lazy" />
                <span className="absolute inset-0 flex items-center justify-center bg-slate-900/20 transition group-hover:bg-slate-900/30"><span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/95 text-slate-900 shadow-xl transition group-hover:scale-110"><Play className="ml-0.5 h-6 w-6 fill-current" /></span></span>
                <span className="absolute bottom-2 right-2 rounded bg-slate-900/80 px-1.5 py-0.5 text-[10px] font-semibold text-white">2:05</span>
              </div>
              <h3 className="mt-5 text-2xl font-semibold tracking-tight text-slate-900">Recorded tour</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">A two-minute real session with on-screen captions and clickable chapters, followed by the key screens - portfolio, engagement, AI Insights, assistant and forecast.</p>
              <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-indigo-700 transition group-hover:gap-3">Watch the tour <ArrowRight className="h-3.5 w-3.5" /></span>
            </button>
          </div>
        )}
        {tab === 'team' && (
          <div className="mt-2 grid gap-4 sm:grid-cols-2">
            {TEAM.map((m) => (
              <div key={m.name} className="wl-card relative overflow-hidden rounded-2xl p-5">
                <div className="absolute -right-14 -top-14 h-40 w-40 rounded-full bg-indigo-100/70 blur-2xl" />
                <div className="relative flex items-center gap-4">
                  <span className={cn('flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-lg font-bold text-white shadow-lg', m.tone)}>{m.initials}</span>
                  <div className="min-w-0"><h3 className="truncate text-lg font-semibold text-slate-900">{m.name}</h3><p className="text-xs font-medium uppercase tracking-wide text-indigo-600">{m.role}</p></div>
                </div>
                <p className="relative mt-3 text-sm leading-6 text-slate-600">{m.blurb}</p>
                {m.email && <a href={`mailto:${m.email}`} className="relative mt-3 inline-flex max-w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 transition hover:border-indigo-400 hover:text-indigo-700"><Mail className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{m.email}</span></a>}
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

function FeatureCard({ f, delay = 0, reveal = false }: { f: (typeof FEATURES)[number]; delay?: number; reveal?: boolean }) {
  const Icon = f.icon
  const ai = f.tag === 'AI'
  return (
    <TiltCard className={cn('p-5', reveal && 'wl-reveal')}>
      <div className="flex items-start justify-between" style={{ '--d': `${delay}s` } as React.CSSProperties}>
        <span className={cn('inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-md', ai ? 'from-violet-600 to-fuchsia-500 shadow-violet-500/25' : 'from-blue-600 to-indigo-500 shadow-blue-500/25')}><Icon className="h-5 w-5" /></span>
        {f.tag && <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide', ai ? 'bg-violet-100 text-violet-700' : 'bg-emerald-100 text-emerald-700')}>{f.tag}</span>}
      </div>
      <h3 className="mt-3 text-base font-semibold text-slate-900">{f.title}</h3>
      <p className="mt-1.5 text-sm leading-6 text-slate-600">{f.desc}</p>
    </TiltCard>
  )
}

/* ------------------------------------------------------------------ page */
export default function WelcomePage() {
  const nav = useNavigate()
  const { user, signOut } = useSession()
  const loc = useLocation()
  const params = new URLSearchParams(loc.search)
  const ssoError = params.get('sso_error')
  const wanted = params.get('auth') ?? (loc.state as { auth?: AuthMode } | null)?.auth ?? (ssoError ? 'login' : null)
  const [auth, setAuth] = useState<null | AuthMode>(wanted === 'login' || wanted === 'signup' || wanted === 'forgot' ? wanted : null)
  const [info, setInfo] = useState<InfoTab | null>(null)
  const root = useRef<HTMLDivElement>(null)
  useReveal(root)

  return (
    <div ref={root} className="wl-root relative flex min-h-screen flex-col">
      <div className="wl-aurora" />
      <div className="wl-grid" />

      {/* top bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-white/70 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
          <a href="/welcome" className="flex items-center gap-3" aria-label="Delivery AI Intelligence - home">
            <img src="/media/endava-logo.svg" alt="Endava" className="h-[18px] w-auto" />
            <span className="hidden h-5 w-px bg-slate-300 sm:block" />
            <span className="hidden text-sm font-semibold tracking-tight text-slate-900 sm:block">Delivery AI Intelligence</span>
          </a>
          <nav className="flex items-center gap-1" aria-label="Main">
            <Button size="sm" variant="ghost" className="text-slate-600 hover:text-slate-900" onClick={() => setInfo('product')}>Product</Button>
            <Button size="sm" variant="ghost" className="text-slate-600 hover:text-slate-900" onClick={() => setInfo('team')}>Team</Button>
            <Button size="sm" variant="ghost" className="text-slate-600 hover:text-slate-900" onClick={() => setInfo('demo')}><Play /> Demo</Button>
            <span className="mx-2 h-5 w-px bg-slate-200" />
            {user ? (
              <>
                <Button size="sm" variant="ghost" className="text-slate-600 hover:text-slate-900" onClick={() => void signOut()}>Sign out</Button>
                <Button size="sm" className={BRAND} onClick={() => nav(homeFor(user))}>Open dashboard <ArrowRight /></Button>
              </>
            ) : (
              <Button size="sm" className={cn('wl-shimmer', BRAND)} onClick={() => setAuth('login')}><LogIn /> Log in</Button>
            )}
          </nav>
        </div>
      </header>

      {/* hero */}
      <section className="relative z-10">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-6 pb-20 pt-14 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <p className="wl-fade-up inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700"><Sparkles className="h-3.5 w-3.5" /> AI-powered delivery intelligence for technology-services teams</p>
            <h1 className="wl-fade-up mt-6 text-4xl font-semibold leading-[1.08] tracking-tight text-slate-900 md:text-6xl" style={{ '--d': '0.1s' } as React.CSSProperties}>
              Every engagement, every promise,<br /><span className="wl-gradient-text">a date you can defend</span>.
            </h1>
            <p className="wl-fade-up mt-6 max-w-xl text-lg leading-8 text-slate-600" style={{ '--d': '0.2s' } as React.CSSProperties}>
              Connect the Jira boards you work in - including your clients' - and get one view of delivery health, commitments with a probability of landing, early warnings and a client-ready weekly summary. No spreadsheets, no numbers to argue about.
            </p>
            <div className="wl-fade-up mt-6 flex flex-wrap items-center gap-2" style={{ '--d': '0.3s' } as React.CSSProperties}>
              {[[ShieldCheck, 'Every figure traces back to a ticket', 'text-emerald-600'], [Link2, 'Read-only - nothing installed in your Jira', 'text-blue-600'], [Clock, 'Weekly status in minutes, not hours', 'text-amber-600']].map(([Icon, label, tone]) => {
                const I = Icon as LucideIcon
                return <span key={label as string} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 shadow-sm"><I className={cn('h-4 w-4', tone as string)} /> {label as string}</span>
              })}
            </div>
            <div className="wl-fade-up mt-7" style={{ '--d': '0.4s' } as React.CSSProperties}><TryPulse /></div>
          </div>
          <div className="wl-fade-up" style={{ '--d': '0.25s' } as React.CSSProperties}><Scene /></div>
        </div>
      </section>

      {/* capability strip */}
      <div className="relative z-10 border-y border-slate-200/70 bg-white/60 py-3 backdrop-blur" aria-hidden>
        <div className="overflow-hidden">
          <div className="wl-marquee text-xs font-medium uppercase tracking-[0.18em] text-slate-500">
            {[...Array(2)].flatMap((_, k) => ['Multi-Jira, read-only', 'Portfolio health', 'Commitments with probability', 'Monte-Carlo forecast', 'Explainable AI risk', 'Early warnings', 'Client-safe reports', 'Budget and burn', 'SSO and audit log'].map((t) => <span key={`${k}-${t}`} className="inline-flex items-center gap-2.5"><span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />{t}</span>))}
          </div>
        </div>
      </div>

      {/* value delivered */}
      <section id="value" className="relative z-10 mx-auto w-full max-w-6xl px-6 pb-20 pt-16">
        <SectionHead eyebrow="Business value" title="Less time reporting. Fewer surprises. Promises you can keep." lead="Built for IT-services delivery: many clients, many Jiras, one accountable view for each role." />
        <div className="grid gap-4 md:grid-cols-3">
          {OUTCOMES.map((o, i) => {
            const Icon = o.icon
            return (
              <TiltCard key={o.who} className="wl-reveal relative overflow-hidden p-6">
                <div className={cn('absolute inset-x-0 top-0 h-1 bg-gradient-to-r', o.tone)} style={{ '--d': `${i * 0.1}s` } as React.CSSProperties} />
                <div className="flex items-center gap-3">
                  <span className={cn('inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-md', o.tone)}><Icon className="h-5 w-5" /></span>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">{o.who}</p>
                </div>
                <h3 className="mt-4 text-lg font-semibold leading-snug text-slate-900">{o.title}</h3>
                <ul className="mt-3 space-y-2">
                  {o.points.map((pt) => <li key={pt} className="flex items-start gap-2 text-sm leading-6 text-slate-600"><ShieldCheck className="mt-1 h-4 w-4 shrink-0 text-emerald-600" />{pt}</li>)}
                </ul>
              </TiltCard>
            )
          })}
        </div>
      </section>

      {/* what it does */}
      <section id="features" className="relative z-10 mx-auto w-full max-w-6xl px-6 pb-20">
        <SectionHead eyebrow="What it does" title="Built for the delivery manager's Friday and the director's Monday." lead="Everything is computed from your tickets by one analytics engine, so a number on one page always means the same thing on another - and in the AI's answers." />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => <FeatureCard key={f.title} f={f} delay={i * 0.08} reveal />)}
        </div>
      </section>

      {/* how it works */}
      <section id="how" className="relative z-10 mx-auto w-full max-w-6xl px-6 pb-20">
        <SectionHead eyebrow="How it works" title="Connected in an afternoon. Useful by Friday." />
        <div className="relative grid gap-4 md:grid-cols-3">
          <div className="absolute left-[16%] right-[16%] top-9 hidden border-t-2 border-dashed border-indigo-200 md:block" aria-hidden />
          {STEPS.map((st, i) => {
            const Icon = st.icon
            return (
              <div key={st.n} className="wl-reveal wl-card relative rounded-2xl p-6" style={{ '--d': `${i * 0.12}s` } as React.CSSProperties}>
                <div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-indigo-500 text-sm font-semibold text-white shadow">{st.n}</span><Icon className="h-5 w-5 text-indigo-500" /></div>
                <h3 className="mt-4 text-base font-semibold text-slate-900">{st.title}</h3>
                <p className="mt-1.5 text-sm leading-6 text-slate-600">{st.desc}</p>
              </div>
            )
          })}
        </div>
      </section>

      {/* trust */}
      <section id="trust" className="relative z-10 mx-auto w-full max-w-6xl px-6 pb-20">
        <SectionHead eyebrow="Trust and security" title="AI you can audit. Data you control." tone="text-emerald-600" />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {TRUST.map((t, i) => {
            const Icon = t.icon
            return (
              <div key={t.title} className="wl-reveal wl-card rounded-2xl p-5" style={{ '--d': `${i * 0.08}s` } as React.CSSProperties}>
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600"><Icon className="h-5 w-5" /></span>
                <h3 className="mt-3 text-sm font-semibold text-slate-900">{t.title}</h3>
                <p className="mt-1.5 text-xs leading-5 text-slate-600">{t.desc}</p>
              </div>
            )
          })}
        </div>
      </section>

      <footer className="relative z-10 border-t border-slate-200 bg-white/70">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-5 text-xs text-slate-500">
          <span className="inline-flex items-center gap-2">Delivery AI Intelligence - AI-powered delivery intelligence for technology-services teams. <button type="button" className="underline-offset-2 hover:text-slate-800 hover:underline" onClick={() => setInfo('team')}>Team</button></span>
          <span>Endava | {new Date().getFullYear()}</span>
        </div>
      </footer>

      <AuthDialog mode={auth ?? 'login'} open={auth !== null} onOpenChange={(o) => !o && setAuth(null)} onSwitch={setAuth} initialError={ssoError ? `Single sign-on failed: ${ssoError}` : undefined} />
      <InfoDialog tab={info} onOpenChange={(o) => !o && setInfo(null)} />
      <WelcomeAssistant />
    </div>
  )
}
