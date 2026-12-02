import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import { Eye, EyeOff, Flag, Pencil, Wallet } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { KpiCard, KpiGrid } from '@/components/common/KpiCard'
import { ErrorState, LoadingState } from '@/components/common/States'
import { CommitmentsTable, RAG_DOT } from '@/components/common/Commitments'
import { ForecastCard } from '@/components/common/ForecastCard'
import { NarrativeCard } from '@/components/common/NarrativeCard'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input, Label, NativeSelect } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useToast } from '@/components/ui/toast'
import { useFilters } from '@/hooks/useFilters'
import { can, useSession } from '@/hooks/useSession'
import { intelligenceApi, errorMessage, type Budget, type Engagement } from '@/services/api'
import { cn, fmtDate } from '@/lib/utils'
import { BAND_LABEL, DRIVER_LABEL, HealthScore } from './PortfolioPage'

/**
 * One engagement (a Jira board): health with its drivers, commitments, forecast, budget and the narrative.
 * "Client view" hides people and internal detail so the page can be shown or screenshotted for a client.
 */
export default function EngagementPage() {
  const { board = '' } = useParams()
  const name = decodeURIComponent(board)
  const { queryString, setList, filters } = useFilters()
  const { user } = useSession()
  const nav = useNavigate()
  const [clientView, setClientView] = useState(false)
  const [editBudget, setEditBudget] = useState(false)

  // the engagement page is always scoped to its board
  useEffect(() => { if (!filters.jira_board.includes(name)) setList('jira_board', [name]) }, [name]) // eslint-disable-line react-hooks/exhaustive-deps
  const q = useQuery({ queryKey: ['engagement', name, queryString], queryFn: () => intelligenceApi.engagement(name, queryString), placeholderData: (p) => p, enabled: !!name })
  const e = q.data?.engagement
  const canEdit = can(user, 'admin', 'dm')

  return (
    <div className="min-w-0 space-y-6" data-testid="engagement-page">
      <PageHeader
        title={name}
        description={e ? `${e.projects.join(', ')}${!clientView && e.people ? ` - ${e.people} people` : ''} - ${e.total} tickets tracked` : 'Engagement overview'}
        breadcrumbs={[{ label: 'Portfolio', to: '/portfolio' }, { label: name }]}
        actions={(
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant={clientView ? 'default' : 'outline'} onClick={() => setClientView((v) => !v)} aria-pressed={clientView} title="Hide people and internal detail">
              {clientView ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />} {clientView ? 'Client view on' : 'Client view'}
            </Button>
            {canEdit && <Button size="sm" variant="outline" onClick={() => setEditBudget(true)}><Wallet className="h-4 w-4" /> {e?.budget ? 'Edit budget' : 'Add budget'}</Button>}
          </div>
        )}
      />
      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {q.isLoading && !q.data && <LoadingState rows={4} />}
      {e && (
        <>
          <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
            <Card className="animate-in fade-in-0 duration-300">
              <CardHeader className="pb-2"><CardTitle className="text-base">Engagement health</CardTitle><CardDescription>{BAND_LABEL[e.band]}</CardDescription></CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-4">
                  <HealthScore score={e.score} band={e.band} size="lg" />
                  <ul className="space-y-1 text-xs text-muted-foreground">{e.reasons.length ? e.reasons.map((r) => <li key={r} className="flex gap-1.5"><span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-current" />{r}</li>) : <li>No concerns detected.</li>}</ul>
                </div>
                <ul className="space-y-1.5">
                  {Object.entries(e.drivers).map(([k, v]) => (
                    <li key={k} className="flex items-center gap-2 text-xs"><span className="w-28 shrink-0 text-muted-foreground">{DRIVER_LABEL[k] ?? k}</span><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"><div className={cn('h-full rounded-full transition-[width] duration-700', v >= 0.7 ? RAG_DOT.green : v >= 0.45 ? RAG_DOT.amber : RAG_DOT.red)} style={{ width: `${v * 100}%` }} /></div><span className="w-7 text-right tabular-nums">{Math.round(v * 100)}</span></li>
                  ))}
                </ul>
              </CardContent>
            </Card>
            <div className="space-y-4">
              <KpiGrid cols={5}>
                <KpiCard label="Open" value={e.open} tone="blue" compact />
                <KpiCard label="Past due" value={e.overdue} tone="red" compact />
                <KpiCard label="Blocked" value={e.blocked} tone="orange" compact sub={e.oldest_block_days ? `oldest ${e.oldest_block_days} days` : undefined} />
                <KpiCard label="Completed (4 wks)" value={e.completed_4w} tone="green" compact sub={`${e.started_4w} started`} />
                <KpiCard label="Commitments at risk" value={`${e.commitments.at_risk}/${e.commitments.active}`} icon={<Flag className="h-4 w-4" />} tone="amber" compact />
              </KpiGrid>
              <BudgetCard e={e} onEdit={canEdit ? () => setEditBudget(true) : undefined} />
            </div>
          </div>

          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">Commitments</CardTitle><CardDescription>What this engagement has promised and how likely each item is to land on time.</CardDescription></CardHeader>
            <CardContent className="p-0">{q.data && <CommitmentsTable items={q.data.commitments.items} clientSafe={clientView} compact />}</CardContent>
          </Card>

          <ForecastCard />
          {!clientView && <NarrativeCard />}
          <p className="text-[11px] text-muted-foreground">Need the full ticket list? <Button variant="link" size="sm" className="h-auto p-0 text-[11px]" onClick={() => nav(`/jira?jira_board=${encodeURIComponent(name)}`)}>Open Tickets for this board</Button></p>
        </>
      )}
      {editBudget && <BudgetDialog scope={name} existing={e?.budget ?? null} onClose={() => setEditBudget(false)} />}
    </div>
  )
}

function BudgetCard({ e, onEdit }: { e: Engagement; onEdit?: () => void }) {
  const b = e.budget
  if (!b) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
          <div className="flex items-center gap-3"><Wallet className="h-5 w-5 text-muted-foreground" /><div><p className="font-medium">No budget recorded</p><p className="text-xs text-muted-foreground">Add the engagement budget (hours or money) to see burn next to the forecast - or connect a PSA via EDD_PSA_URL.</p></div></div>
          {onEdit && <Button size="sm" variant="outline" onClick={onEdit}>Add budget</Button>}
        </CardContent>
      </Card>
    )
  }
  const used = Math.round((b.used_share ?? 0) * 100)
  const unit = b.unit === 'money' ? (b.currency ?? '') : 'h'
  const fmt = (v: number) => `${Math.round(v).toLocaleString()}${b.unit === 'money' ? ` ${unit}` : unit}`
  return (
    <Card className="animate-in fade-in-0 duration-300">
      <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0 pb-2">
        <div><CardTitle className="flex items-center gap-2 text-base"><Wallet className="h-4 w-4 text-primary" aria-hidden /> Budget vs forecast</CardTitle><CardDescription>{b.client ? `${b.client} - ` : ''}{b.source.startsWith('psa') ? `from PSA (${b.source.split(':')[1]})` : b.source === 'csv' ? 'imported' : 'entered manually'}{b.as_of ? `, as of ${fmtDate(b.as_of)}` : ''}</CardDescription></div>
        {onEdit && <Button size="sm" variant="ghost" onClick={onEdit} aria-label="Edit budget"><Pencil className="h-4 w-4" /></Button>}
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[{ l: 'Budget', v: fmt(b.budget_total) }, { l: 'Spent', v: fmt(b.spent_to_date) }, { l: 'Remaining', v: fmt(b.remaining) }, { l: 'Burn / week', v: b.weekly_burn ? fmt(b.weekly_burn) : '-' }].map((k) => (
            <div key={k.l} className="rounded-md border px-2.5 py-2"><p className="text-[10px] uppercase tracking-wide text-muted-foreground">{k.l}</p><p className="text-base font-semibold tabular-nums">{k.v}</p></div>
          ))}
        </div>
        <div>
          <div className="flex h-2.5 overflow-hidden rounded-full bg-muted" aria-label={`${used}% of budget used`}><div className={cn('h-full rounded-full transition-[width] duration-700', b.over_budget ? 'bg-red-600' : used > 90 ? 'bg-red-500' : used > 75 ? 'bg-amber-500' : 'bg-emerald-500')} style={{ width: `${Math.min(100, used)}%` }} /></div>
          <p className="mt-1 flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
            <span><b className={cn(b.over_budget && 'text-red-600')}>{used}%</b> used</span>
            {b.exhaustion_date && <span>Budget runs out <b className="text-foreground">{fmtDate(b.exhaustion_date)}</b>{b.weeks_left !== null ? ` (${b.weeks_left} weeks)` : ''}</span>}
            {b.end_date && <span>Contract end {fmtDate(b.end_date)}</span>}
          </p>
        </div>
        <p className="text-xs text-muted-foreground">Compare the exhaustion date with the forecast's "likely" finish below: if the money runs out before the work does, descope or re-plan now.</p>
      </CardContent>
    </Card>
  )
}

function BudgetDialog({ scope, existing, onClose }: { scope: string; existing: (Budget & { remaining?: number }) | null; onClose: () => void }) {
  const qc = useQueryClient()
  const { toast } = useToast()
  const [form, setForm] = useState({
    budget_total: String(existing?.budget_total ?? ''), spent_to_date: String(existing?.spent_to_date ?? ''), weekly_burn: String(existing?.weekly_burn ?? ''),
    unit: existing?.unit ?? 'hours', currency: existing?.currency ?? '', client: existing?.client ?? '', end_date: existing?.end_date ?? '', notes: existing?.notes ?? '',
  })
  const save = useMutation({
    mutationFn: () => intelligenceApi.saveBudget({
      scope_type: 'jira_board', scope_value: scope, budget_total: Number(form.budget_total) || 0, spent_to_date: Number(form.spent_to_date) || 0,
      weekly_burn: form.weekly_burn ? Number(form.weekly_burn) : null, unit: form.unit as 'hours' | 'money', currency: form.currency || null, client: form.client || null,
      start_date: null, end_date: form.end_date || null, notes: form.notes || null,
    }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['engagement'] }); qc.invalidateQueries({ queryKey: ['portfolio'] }); toast({ title: 'Budget saved' }); onClose() },
    onError: (err) => toast({ title: 'Could not save budget', description: errorMessage(err), variant: 'destructive' }),
  })
  const f = (k: keyof typeof form) => (ev: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((s) => ({ ...s, [k]: ev.target.value }))
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Budget for {scope}</DialogTitle><DialogDescription>Enter the commercial envelope so burn can sit next to the forecast. A PSA connection replaces this automatically.</DialogDescription></DialogHeader>
        <form className="grid grid-cols-2 gap-3" onSubmit={(ev) => { ev.preventDefault(); save.mutate() }}>
          <div className="col-span-2 grid grid-cols-2 gap-3">
            <div><Label htmlFor="b-unit">Unit</Label><NativeSelect id="b-unit" value={form.unit} onChange={f('unit')}><option value="hours">Hours</option><option value="money">Money</option></NativeSelect></div>
            {form.unit === 'money' && <div><Label htmlFor="b-cur">Currency</Label><Input id="b-cur" value={form.currency} onChange={f('currency')} placeholder="EUR" maxLength={8} /></div>}
          </div>
          <div><Label htmlFor="b-total">Budget total</Label><Input id="b-total" type="number" min={0} value={form.budget_total} onChange={f('budget_total')} required /></div>
          <div><Label htmlFor="b-spent">Spent to date</Label><Input id="b-spent" type="number" min={0} value={form.spent_to_date} onChange={f('spent_to_date')} /></div>
          <div><Label htmlFor="b-burn">Burn per week</Label><Input id="b-burn" type="number" min={0} value={form.weekly_burn} onChange={f('weekly_burn')} /></div>
          <div><Label htmlFor="b-end">Contract end</Label><Input id="b-end" type="date" value={form.end_date} onChange={f('end_date')} /></div>
          <div className="col-span-2"><Label htmlFor="b-client">Client</Label><Input id="b-client" value={form.client} onChange={f('client')} maxLength={200} /></div>
          <div className="col-span-2"><Label htmlFor="b-notes">Notes</Label><Input id="b-notes" value={form.notes} onChange={f('notes')} maxLength={500} /></div>
          <div className="col-span-2 flex justify-end gap-2 pt-1"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={save.isPending}>{save.isPending ? 'Saving...' : 'Save budget'}</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
