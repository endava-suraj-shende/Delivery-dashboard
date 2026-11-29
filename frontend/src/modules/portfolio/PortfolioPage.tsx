import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Briefcase, Flag, Minus, ShieldCheck, Users } from 'lucide-react'
import { GlobalFilterBar, PageHeader } from '@/components/common/PageHeader'
import { KpiCard, KpiGrid } from '@/components/common/KpiCard'
import { DataTable } from '@/components/common/DataTable'
import { EmptyState, ErrorState, LoadingState } from '@/components/common/States'
import { RAG_DOT, RagPill } from '@/components/common/Commitments'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useFilters } from '@/hooks/useFilters'
import { intelligenceApi, type Engagement } from '@/services/api'
import { cn, fmtDate } from '@/lib/utils'

export const BAND_LABEL = { green: 'Healthy', amber: 'Watch', red: 'Needs attention' } as const
const BAND_TEXT = { green: 'text-emerald-700 dark:text-emerald-300', amber: 'text-amber-700 dark:text-amber-300', red: 'text-red-700 dark:text-red-300' } as const
export const DRIVER_LABEL: Record<string, string> = { flow: 'Flow (in vs out)', blockers: 'Blockers', timeliness: 'On time', commitments: 'Commitments', budget: 'Budget' }

export function HealthScore({ score, band, size = 'md' }: { score: number; band: Engagement['band']; size?: 'sm' | 'md' | 'lg' }) {
  const r = size === 'lg' ? 26 : size === 'md' ? 18 : 13
  const stroke = size === 'lg' ? 5 : 3.5
  const c = 2 * Math.PI * r
  const dim = r * 2 + stroke * 2
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: dim, height: dim }} title={`${BAND_LABEL[band]} - ${score}/100`}>
      <svg width={dim} height={dim} className="-rotate-90">
        <circle cx={dim / 2} cy={dim / 2} r={r} fill="none" stroke="hsl(var(--border))" strokeWidth={stroke} />
        <circle cx={dim / 2} cy={dim / 2} r={r} fill="none" className={cn(band === 'green' ? 'stroke-emerald-500' : band === 'amber' ? 'stroke-amber-500' : 'stroke-red-500')} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${(score / 100) * c} ${c}`} style={{ transition: 'stroke-dasharray 700ms ease-out' }} />
      </svg>
      <span className={cn('absolute font-semibold tabular-nums', size === 'lg' ? 'text-lg' : size === 'md' ? 'text-xs' : 'text-[10px]')}>{Math.round(score)}</span>
    </span>
  )
}

function Delta({ v, invert }: { v: number; invert?: boolean }) {
  if (v === 0) return <span className="inline-flex items-center text-muted-foreground"><Minus className="h-3 w-3" />0</span>
  const good = invert ? v < 0 : v > 0
  return <span className={cn('inline-flex items-center tabular-nums', good ? 'text-emerald-600 dark:text-emerald-300' : 'text-red-600 dark:text-red-300')}>{v > 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}{v > 0 ? '+' : ''}{v}</span>
}

type Row = Engagement & { idx: number }

/** Director view: every engagement on one page with an explainable health score. */
export default function PortfolioPage() {
  const { queryString } = useFilters()
  const nav = useNavigate()
  const q = useQuery({ queryKey: ['portfolio', queryString], queryFn: () => intelligenceApi.portfolio(queryString), placeholderData: (p) => p })
  const [band, setBand] = useState<'all' | Engagement['band']>('all')
  const s = q.data?.summary
  const rows = useMemo<Row[]>(() => (q.data?.items ?? []).filter((e) => band === 'all' || e.band === band).map((e, idx) => ({ ...e, idx })), [q.data, band])
  const open = (e: Engagement) => nav(`/engagements/${encodeURIComponent(e.name)}${queryString ? `?${queryString}` : ''}`)

  const columns = useMemo<ColumnDef<Row, unknown>[]>(() => [
    { accessorKey: 'score', header: 'Health', cell: ({ row }) => <div className="flex items-center gap-2"><HealthScore score={row.original.score} band={row.original.band} size="sm" /><span className={cn('text-xs font-medium', BAND_TEXT[row.original.band])}>{BAND_LABEL[row.original.band]}</span></div>, size: 150 },
    { accessorKey: 'name', header: 'Engagement', cell: ({ row }) => <div className="min-w-[200px]"><p className="font-medium text-primary">{row.original.name}</p><p className="truncate text-[11px] text-muted-foreground">{row.original.projects.join(', ')}{row.original.people ? ` - ${row.original.people} people` : ''}</p></div> },
    { accessorKey: 'open', header: 'Open', cell: ({ row }) => <span className="tabular-nums">{row.original.open}</span>, meta: { align: 'right' }, size: 70 },
    { accessorKey: 'overdue', header: 'Past due', cell: ({ row }) => <span className={cn('tabular-nums', row.original.overdue && 'font-medium text-red-600 dark:text-red-300')}>{row.original.overdue}</span>, meta: { align: 'right' }, size: 90 },
    { accessorKey: 'blocked', header: 'Blocked', cell: ({ row }) => <span className="tabular-nums">{row.original.blocked}{row.original.oldest_block_days > 14 && <span className="ml-1 text-[11px] text-muted-foreground">({row.original.oldest_block_days}d)</span>}</span>, meta: { align: 'right' }, size: 100 },
    { id: 'week', header: 'This week', enableSorting: false, cell: ({ row }) => <div className="flex gap-3 text-xs"><span title="Completed vs previous week">done <Delta v={row.original.deltas.completed} /></span><span title="Started vs previous week">new <Delta v={row.original.deltas.started} invert /></span></div> },
    { id: 'commitments', header: 'Commitments', enableSorting: false, cell: ({ row }) => { const c = row.original.commitments; return c.active ? <div className="flex items-center gap-2 text-xs"><span className={cn('tabular-nums', c.at_risk && 'font-medium text-amber-700 dark:text-amber-300')}>{c.at_risk}/{c.active} at risk</span>{c.next_due && <span className="text-muted-foreground">next {fmtDate(c.next_due, { day: '2-digit', month: 'short' })}</span>}</div> : <span className="text-xs text-muted-foreground">-</span> } },
    { id: 'budget', header: 'Budget', enableSorting: false, cell: ({ row }) => { const b = row.original.budget; if (!b) return <span className="text-xs text-muted-foreground">-</span>; const used = Math.round((b.used_share ?? 0) * 100); return <div className="min-w-[110px] text-xs"><div className="flex justify-between"><span className={cn('tabular-nums', b.over_budget && 'text-red-600')}>{used}% used</span>{b.exhaustion_date && <span className="text-muted-foreground">out {fmtDate(b.exhaustion_date, { day: '2-digit', month: 'short' })}</span>}</div><div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted"><div className={cn('h-full rounded-full', used > 90 ? 'bg-red-500' : used > 75 ? 'bg-amber-500' : 'bg-emerald-500')} style={{ width: `${Math.min(100, used)}%` }} /></div></div> } },
    { id: 'reasons', header: 'Why', enableSorting: false, cell: ({ row }) => <span className="block max-w-[260px] truncate text-xs text-muted-foreground" title={row.original.reasons.join(' | ')}>{row.original.reasons[0] ?? 'No concerns'}{row.original.reasons.length > 1 ? ` +${row.original.reasons.length - 1}` : ''}</span> },
  ], [])

  return (
    <div className="min-w-0 space-y-6" data-testid="portfolio-page">
      <PageHeader title="Portfolio" description="Every engagement on one page. Health combines flow, blockers, timeliness, commitments and budget - each driver is shown, so the score is never a black box." breadcrumbs={[{ label: 'Portfolio' }]} />
      <GlobalFilterBar compact showStatus={false} showDeployment={false} />
      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      <KpiGrid cols={6}>
        <KpiCard label="Engagements" value={s?.engagements ?? '-'} icon={<Briefcase className="h-4 w-4" />} tone="blue" onClick={() => setBand('all')} active={band === 'all'} />
        <KpiCard label="Healthy" value={s?.green ?? '-'} icon={<ShieldCheck className="h-4 w-4" />} tone="green" onClick={() => setBand('green')} active={band === 'green'} />
        <KpiCard label="Watch" value={s?.amber ?? '-'} tone="amber" onClick={() => setBand('amber')} active={band === 'amber'} />
        <KpiCard label="Attention" value={s?.red ?? '-'} icon={<AlertTriangle className="h-4 w-4" />} tone="red" hint="Engagements that need attention now" onClick={() => setBand('red')} active={band === 'red'} />
        <KpiCard label="At-risk promises" value={s?.commitments_at_risk ?? '-'} icon={<Flag className="h-4 w-4" />} tone="orange" hint="Commitments that are off track or at risk" />
        <KpiCard label="People" value={s?.people ?? '-'} icon={<Users className="h-4 w-4" />} tone="purple" />
      </KpiGrid>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Engagements ranked by health</CardTitle>
          <CardDescription>Lowest health first. Click an engagement for commitments, forecast, budget and the client view.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {q.isLoading && !q.data ? <div className="p-4"><LoadingState rows={4} /></div> : rows.length ? (
            <DataTable<Row> data={rows} columns={columns} pageSize={25} dense searchPlaceholder="Search engagements" exportName="portfolio" initialSorting={[{ id: 'score', desc: false }]} onRowClick={open}
              rowClassName={(r) => `animate-in fade-in-0 slide-in-from-bottom-1 fill-mode-backwards duration-300 [animation-delay:${Math.min(r.idx, 20) * 30}ms]`} />
          ) : <div className="p-4"><EmptyState title="No engagements in scope" description="Connect a Jira board or widen the filters." /></div>}
        </CardContent>
      </Card>

      {q.data && q.data.items.length > 0 && (
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">What drives each score</CardTitle><CardDescription>Each driver is 0-100 (higher is healthier). Weights: {Object.entries(q.data.weights).map(([k, w]) => `${DRIVER_LABEL[k] ?? k} ${Math.round(w * 100)}%`).join(' | ')}.</CardDescription></CardHeader>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-sm" data-testid="portfolio-drivers">
              <thead><tr className="border-y text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"><th className="px-3 py-2 text-left">Engagement</th>{Object.keys(DRIVER_LABEL).map((k) => <th key={k} className="px-3 py-2 text-left">{DRIVER_LABEL[k]}</th>)}<th className="px-3 py-2 text-right">Health</th></tr></thead>
              <tbody>
                {rows.map((e) => (
                  <tr key={e.name} className="border-b border-border/60 odd:bg-background even:bg-muted/20 hover:bg-primary/[0.06] cursor-pointer" onClick={() => open(e)}>
                    <td className="px-3 py-2 font-medium text-primary">{e.name}</td>
                    {Object.keys(DRIVER_LABEL).map((k) => { const v = e.drivers[k]; return <td key={k} className="px-3 py-2">{v === undefined ? <span className="text-xs text-muted-foreground">-</span> : <div className="flex items-center gap-2"><div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted"><div className={cn('h-full rounded-full', v >= 0.7 ? RAG_DOT.green : v >= 0.45 ? RAG_DOT.amber : RAG_DOT.red)} style={{ width: `${v * 100}%` }} /></div><span className="text-xs tabular-nums">{Math.round(v * 100)}</span></div>}</td> })}
                    <td className="px-3 py-2 text-right"><RagPill rag={e.band === 'green' ? 'green' : e.band === 'amber' ? 'amber' : 'red'} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
      <p className="text-[11px] text-muted-foreground">Budget figures come from the PSA bridge or manual entry on each engagement page. <Button variant="link" size="sm" className="h-auto p-0 text-[11px]" onClick={() => nav('/commitments')}>See all commitments</Button></p>
    </div>
  )
}
