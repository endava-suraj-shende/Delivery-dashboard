import { useEffect, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Bot, Send, Sparkles, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { publicApi, errorMessage } from '@/services/api'
import { cn } from '@/lib/utils'

export const ASSISTANT_NAME = 'Pulse AI'
const SUGGESTIONS = ['What does this product do?', 'How does the AI stay trustworthy?', 'Is my data safe?', 'How does the forecast work?', 'Can I try it?', 'How do I get access?']
/** Fired by the page (e.g. hero chips) to open the assistant and ask a question: `window.dispatchEvent(new CustomEvent(ASK_EVENT, { detail: 'question' }))`. */
export const ASK_EVENT = 'pulse-ai:ask'
export function askPulse(question: string) { window.dispatchEvent(new CustomEvent(ASK_EVENT, { detail: question })) }
type Turn = { id: number; q: string; a?: string; links?: { label: string; url: string }[]; error?: string }

/**
 * Visitor assistant for the home page: answers product questions only (curated FAQ, optionally rephrased by the
 * configured language model). It has no access to delivery data and refuses anything about credentials or
 * configuration - the same guardrails as the in-app assistant.
 */
export function WelcomeAssistant() {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [turns, setTurns] = useState<Turn[]>([])
  const nav = useNavigate()
  const listRef = useRef<HTMLDivElement>(null)
  const ask = useMutation({
    mutationFn: ({ id, question }: { id: number; question: string }) => publicApi.help(question).then((r) => ({ id, r })),
    onSuccess: ({ id, r }) => setTurns((t) => t.map((x) => (x.id === id ? { ...x, a: r.answer, links: r.links } : x))),
    onError: (err, { id }) => setTurns((t) => t.map((x) => (x.id === id ? { ...x, error: errorMessage(err) } : x))),
  })
  const submit = (text: string) => {
    const question = text.trim()
    if (!question || ask.isPending) return
    const id = Date.now()
    setTurns((t) => [...t, { id, q: question }])
    setQ('')
    ask.mutate({ id, question })
  }
  const submitRef = useRef<(q: string) => void>(() => undefined)
  submitRef.current = submit
  useEffect(() => {
    const onAsk = (e: Event) => { setOpen(true); setTimeout(() => submitRef.current((e as CustomEvent<string>).detail), 50) }
    window.addEventListener(ASK_EVENT, onAsk)
    return () => window.removeEventListener(ASK_EVENT, onAsk)
  }, [])
  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' }) }, [turns])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <>
      {!open && (
        <button type="button" onClick={() => setOpen(true)} aria-label={`Ask ${ASSISTANT_NAME}`} data-testid="welcome-assistant-launcher"
          className="wl-pulse fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full bg-gradient-to-r from-violet-600 to-indigo-500 px-4 py-3 text-sm font-medium text-white shadow-lg shadow-indigo-500/30 transition hover:scale-[1.03] animate-in zoom-in-75 fade-in-0 duration-300">
          <Sparkles className="h-4 w-4" /> Ask {ASSISTANT_NAME}
        </button>
      )}
      {open && (
        <div className="fixed bottom-5 right-5 z-50 flex h-[560px] w-[380px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl shadow-slate-900/15 animate-in slide-in-from-bottom-4 fade-in-0 duration-300" role="dialog" aria-label={`${ASSISTANT_NAME} assistant`} data-testid="welcome-assistant">
          <header className="flex items-center gap-3 border-b border-slate-100 bg-gradient-to-r from-violet-50 to-indigo-50 px-4 py-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-indigo-500 text-white shadow"><Bot className="h-4 w-4" /></span>
            <div className="min-w-0 flex-1"><p className="text-sm font-semibold">{ASSISTANT_NAME} <span className="ml-1 rounded-full bg-violet-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-violet-700">AI-powered guide</span></p><p className="truncate text-[11px] text-slate-500">Answers about features, security and access. No customer data.</p></div>
            <Button size="icon" variant="ghost" className="h-8 w-8 text-slate-500 hover:bg-slate-100 hover:text-slate-900" onClick={() => setOpen(false)} aria-label="Close"><X className="h-4 w-4" /></Button>
          </header>
          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
            {turns.length === 0 && (
              <div className="space-y-3">
                <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">Hi, I'm {ASSISTANT_NAME}. I can explain what the platform does, how the AI stays grounded, how your data is protected and how to get started.</p>
                <div className="flex flex-wrap gap-1.5">{SUGGESTIONS.map((s, i) => <button key={s} type="button" onClick={() => submit(s)} className="rounded-full border border-slate-200 px-2.5 py-1 text-xs text-slate-700 transition hover:border-violet-400 hover:bg-violet-50 hover:text-violet-800 animate-in fade-in-0 slide-in-from-bottom-1 fill-mode-backwards duration-300" style={{ animationDelay: `${i * 40}ms` }}>{s}</button>)}</div>
              </div>
            )}
            {turns.map((t) => (
              <div key={t.id} className="space-y-2">
                <p className="ml-8 rounded-2xl rounded-br-sm bg-indigo-600 px-3 py-2 text-sm text-white">{t.q}</p>
                <div className="flex gap-2">
                  <span className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-700"><Bot className="h-3.5 w-3.5" /></span>
                  <div className="min-w-0 flex-1 rounded-2xl rounded-tl-sm border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
                    {!t.a && !t.error && <span className="inline-flex gap-1 py-1">{[0, 1, 2].map((i) => <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400" style={{ animationDelay: `${i * 120}ms` }} />)}</span>}
                    {t.error && <p className="text-red-600">{t.error}</p>}
                    {t.a && <p className="leading-relaxed text-slate-700">{t.a}</p>}
                    {t.links && t.links.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{t.links.map((l) => <Button key={l.url} size="sm" variant="outline" className="h-7 text-xs" onClick={() => { setOpen(false); nav(l.url) }}>{l.label}</Button>)}</div>}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <form className="border-t border-slate-100 p-3" onSubmit={(e) => { e.preventDefault(); submit(q) }}>
            <div className="flex gap-2">
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Ask ${ASSISTANT_NAME} about the product...`} maxLength={400} aria-label="Your question" autoComplete="off"
                className={cn('h-9 flex-1 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400/50')} />
              <Button type="submit" size="icon" className="h-9 w-9 bg-indigo-600 text-white hover:bg-indigo-500" disabled={!q.trim() || ask.isPending} aria-label="Send"><Send className="h-4 w-4" /></Button>
            </div>
            <p className="mt-1.5 text-[10px] text-slate-400">{ASSISTANT_NAME} never shares credentials, configuration or customer data.</p>
          </form>
        </div>
      )}
    </>
  )
}
