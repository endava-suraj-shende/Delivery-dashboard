import { useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Play } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SHOWCASE } from './WelcomePage'
import './welcome.css'

const CHAPTERS = [
  { at: 0, title: 'Home and sign-in', desc: 'Directors land on the Portfolio, delivery managers on their engagements.' },
  { at: 12, title: 'Portfolio health', desc: 'Every engagement with an explainable 0-100 health score and its drivers.' },
  { at: 26, title: 'Engagement and commitments', desc: 'Epics, releases and sprints with progress, due date and probability of landing.' },
  { at: 42, title: 'AI Insights', desc: 'Slip-risk, early warnings and actions grouped by urgency.' },
  { at: 56, title: 'AI Assistant', desc: 'Ask in plain language; every number is computed, never invented.' },
  { at: 66, title: 'Narrative and forecast', desc: 'A likely date and a safe bet from real throughput.' },
]

/** Full-page product tour - opened in its own tab from the home page. */
export default function TourPage() {
  const nav = useNavigate()
  const video = useRef<HTMLVideoElement>(null)
  const seek = (s: number) => { const v = video.current; if (!v) return; v.currentTime = s; void v.play() }
  return (
    <div className="wl-root min-h-screen">
      <div className="wl-aurora" />
      <header className="relative z-10 mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <div className="flex items-center gap-3">
          <img src="/media/endava-logo.svg" alt="Endava" className="h-[18px] w-auto" />
          <span className="h-5 w-px bg-slate-300" />
          <div className="leading-tight"><p className="text-sm font-semibold">Delivery AI Intelligence</p><p className="text-xs text-slate-500">Product tour</p></div>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={() => nav('/welcome')}><ArrowLeft /> Home</Button>
          <Button size="sm" className="bg-gradient-to-r from-blue-600 to-indigo-500 text-white hover:from-blue-500 hover:to-indigo-400" onClick={() => nav('/demo')}><Play /> Interactive demo</Button>
        </div>
      </header>
      <main className="relative z-10 mx-auto grid max-w-6xl gap-6 px-6 pb-16 pt-4 lg:grid-cols-[1fr_300px]">
        <div className="wl-card self-start overflow-hidden rounded-2xl bg-black">
          <video ref={video} className="aspect-video w-full" controls autoPlay preload="auto" poster="/media/product-tour-poster.jpg" aria-label="Product tour video">
            <source src="/media/product-tour.webm" type="video/webm" />
          </video>
        </div>
        <aside className="wl-card self-start rounded-2xl p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-blue-600">Chapters</p>
          <ol className="mt-3 space-y-1">
            {CHAPTERS.map((c, i) => (
              <li key={c.title}>
                <button type="button" onClick={() => seek(c.at)} className="group flex w-full items-start gap-3 rounded-xl px-2 py-2 text-left transition hover:bg-blue-50">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-semibold text-blue-700 group-hover:bg-blue-600 group-hover:text-white">{i + 1}</span>
                  <span><span className="block text-sm font-medium">{c.title}</span><span className="block text-xs leading-5 text-slate-500">{c.desc}</span></span>
                </button>
              </li>
            ))}
          </ol>
        </aside>
      </main>
      <section className="relative z-10 mx-auto w-full max-w-6xl px-6 pb-20">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-blue-600">Key screens</p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">From the portfolio to a single ticket.</h2>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">Real screens from the demo workspace. Click any of them to open the interactive demo.</p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SHOWCASE.map((sc) => (
            <button key={sc.id} type="button" onClick={() => nav(sc.to)} className="wl-frame group text-left transition hover:-translate-y-1">
              <div className="wl-frame-bar"><i /><i /><i /><span className="ml-2 truncate text-[10px] text-slate-500">{sc.label}</span><ArrowRight className="ml-auto h-3 w-3 text-slate-400 opacity-0 transition group-hover:opacity-100" /></div>
              <img src={sc.img} alt={`${sc.label} screen`} loading="lazy" width={1280} height={720} />
              <div className="p-4"><p className="text-sm font-semibold text-slate-900">{sc.title}</p><p className="mt-1 text-xs leading-5 text-slate-600">{sc.desc}</p></div>
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}
