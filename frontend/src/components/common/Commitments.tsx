import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { Flag, Layers, Rocket, Timer } from 'lucide-react'
import { DataTable } from '@/components/common/DataTable'
import { TicketLink } from '@/components/common/Tables'
import { EmptyState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useFilters } from '@/hooks/useFilters'
import type { Commitment, Rag } from '@/services/api'
import { cn, fmtDate } from '@/lib/utils'

export const RAG_LABEL: Record<Rag, string> = { red: 'Off track', amber: 'At risk', green: 'On track', grey: 'No date', done: 'Delivered' }
export const RAG_CLS: Record<Rag, string> = {
  red: 'border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200',
  amber: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200',
  green: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200',
  grey: 'border-border bg-muted text-muted-foreground',
  done: 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-200',
}
export const RAG_DOT: Record<Rag, string> = { red: 'bg-red-500', amber: 'bg-amber-500', green: 'bg-emerald-500', grey: 'bg-slate-400', done: 'bg-sky-500' }
const KIND: Record<Commitment['kind'], { label: string; icon: typeof Flag }> = { epic: { label: 'Epic', icon: Layers }, version: { label: 'Release', icon: Rocket }, sprint: { label: 'Sprint', icon: Timer } }

export function RagPill({ rag, className }: { rag: Rag; className?: string }) {
  return <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded border px-1.5 py-0.5 text-xs font-medium', RAG_CLS[rag], className)}><span className={cn('h-1.5 w-1.5 rounded-full', RAG_DOT[rag])} aria-hidden />{RAG_LABEL[rag]}</span>
}

export function ProbabilityBar({ p, rag }: { p: number | null; rag: Rag }) {
  if (p === null) return <span className="text-xs text-muted-foreground">-</span>
  return (
    <div className="flex items-center justify-end gap-2">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted" aria-hidden><div className={cn('h-full rounded-full transition-[width] duration-700 ease-out', RAG_DOT[rag === 'done' ? 'green' : rag])} style={{ width: `${Math.round(p * 100)}%` }} /></div>
      <span className="min-w-[36px] text-right text-xs font-semibold tabular-nums">{Math.round(p * 100)}%</span>
    </div>
  )
}

function dueLabel(c: Commitment) {
  if (!c.due_date || c.days_left === null) return <span className="text-muted-foreground">No date</span>
  const d = c.days_left
  const cls = c.rag === 'done' ? 'text-muted-foreground' : d < 0 ? 'font-medium text-red-600 dark:text-red-300' : d <= 7 ? 'text-amber-700 dark:text-amber-300' : 'text-muted-foreground'
  const rel = d < 0 ? `${-d}d overdue` : d === 0 ? 'today' : `in ${d}d`
  return <span className={cn('whitespace-nowrap tabular-nums', cls)} title={c.due_date}>{fmtDate(c.due_date)} <span className="text-[11px]">({rel})</span></span>
}

type Row = Commitment & { idx: number; kindLabel: string }

/** Deliverables table: what was promised, how far it is, when it is due and how likely it is to land. */
export function CommitmentsTable({ items, clientSafe, compact, pageSize = 25 }: { items: Commitment[]; clientSafe?: boolean; compact?: boolean; pageSize?: number }) {
  const nav = useNavigate()
  const { queryString } = useFilters()
  const qs = queryString ? `?${queryString}` : ''
  const [selected, setSelected] = useState<Commitment | null>(null)
  const rows = useMemo<Row[]>(() => items.map((c, idx) => ({ ...c, idx, kindLabel: KIND[c.kind].label })), [items])

  const columns = useMemo<ColumnDef<Row, unknown>[]>(() => [
    { accessorKey: 'rag', header: 'Status', cell: ({ getValue }) => <RagPill rag={getValue() as Rag} />, filterFn: 'equalsString', size: 110, sortingFn: (a, b) => ['red', 'amber', 'grey', 'green', 'done'].indexOf(a.original.rag) - ['red', 'amber', 'grey', 'green', 'done'].indexOf(b.original.rag) },
    { accessorKey: 'name', header: 'Commitment', cell: ({ row }) => { const Icon = KIND[row.original.kind].icon; return <div className="flex min-w-[220px] items-center gap-2"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"><Icon className="h-3.5 w-3.5" aria-hidden /></span><div className="min-w-0"><p className="truncate font-medium" title={row.original.name}>{row.original.name}</p>{!compact && row.original.boards.length > 0 && <p className="truncate text-[11px] text-muted-foreground">{row.original.boards.join(', ')}</p>}</div></div> } },
    { accessorKey: 'kindLabel', header: 'Type', cell: ({ getValue }) => <Badge variant="secondary" className="font-normal">{getValue() as string}</Badge>, filterFn: 'equalsString', size: 90 },
    { accessorKey: 'progress', header: 'Progress', cell: ({ row }) => (
      <div className="min-w-[140px]">
        <div className="flex items-baseline justify-between text-xs"><span className="tabular-nums"><b>{row.original.done}</b>/{row.original.total}</span><span className="text-muted-foreground tabular-nums">{Math.round(row.original.progress * 100)}%</span></div>
        <div className="mt-1 flex h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
          <span className="h-full bg-emerald-500" style={{ width: `${row.original.progress * 100}%` }} />
          {row.original.blocked > 0 && <span className="h-full bg-red-400" style={{ width: `${(row.original.blocked / Math.max(1, row.original.total)) * 100}%` }} title={`${row.original.blocked} blocked`} />}
        </div>
      </div>
    ) },
    { accessorKey: 'due_date', header: 'Due', cell: ({ row }) => dueLabel(row.original), sortingFn: (a, b) => (a.original.days_left ?? 9999) - (b.original.days_left ?? 9999) },
    { accessorKey: 'probability', header: 'Chance on time', cell: ({ row }) => row.original.rag === 'done' ? <span className="block text-right text-xs text-muted-foreground">delivered</span> : <ProbabilityBar p={row.original.probability} rag={row.original.rag} />, meta: { align: 'right' }, size: 150 },
    ...(compact ? [] : [{ accessorKey: 'expected_finish', header: 'Likely finish', cell: ({ row }: { row: { original: Row } }) => <span className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">{row.original.expected_finish ? fmtDate(row.original.expected_finish) : row.original.rag === 'done' ? '-' : '> 6 months'}</span> } as ColumnDef<Row, unknown>]),
  ], [compact])

  if (!items.length) return <EmptyState title="No commitments found" description="Commitments come from epics, fix versions with a release date and open sprints. Connect a board that uses them to see this view." />

  return (
    <>
      <DataTable<Row>
        data={rows}
        columns={columns}
        pageSize={pageSize}
        dense
        searchPlaceholder="Search commitments"
        exportName="commitments"
        initialSorting={[{ id: 'rag', desc: false }, { id: 'due_date', desc: false }]}
        onRowClick={setSelected}
        rowClassName={(r) => `animate-in fade-in-0 slide-in-from-bottom-1 fill-mode-backwards duration-300 [animation-delay:${Math.min(r.idx, 20) * 30}ms]`}
        columnFilters={[
          { id: 'rag', label: 'Status', options: (['red', 'amber', 'green', 'grey', 'done'] as Rag[]).map((r) => ({ value: r, label: RAG_LABEL[r] })) },
          { id: 'kindLabel', label: 'Type', options: Object.values(KIND).map((k) => ({ value: k.label, label: k.label })) },
        ]}
      />
      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-lg">
          {selected && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2"><RagPill rag={selected.rag} /><Badge variant="secondary" className="font-normal">{KIND[selected.kind].label}</Badge></div>
                <DialogTitle className="leading-snug">{selected.name}</DialogTitle>
                <DialogDescription>{selected.boards.join(', ') || 'Current scope'}</DialogDescription>
              </DialogHeader>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                <dt className="text-muted-foreground">Progress</dt><dd className="tabular-nums">{selected.done} of {selected.total} done{selected.blocked ? `, ${selected.blocked} blocked` : ''}{selected.overdue_items ? `, ${selected.overdue_items} past due` : ''}</dd>
                <dt className="text-muted-foreground">Due</dt><dd>{dueLabel(selected)}</dd>
                <dt className="text-muted-foreground">Chance on time</dt><dd>{selected.probability !== null ? `${Math.round(selected.probability * 100)}%` : '-'} <span className="text-xs text-muted-foreground">({selected.basis})</span></dd>
                <dt className="text-muted-foreground">Likely finish</dt><dd>{selected.expected_finish ? fmtDate(selected.expected_finish) : '-'}</dd>
                {!clientSafe && <><dt className="text-muted-foreground">People</dt><dd>{selected.people.join(', ')}{selected.people_count > selected.people.length ? ` +${selected.people_count - selected.people.length}` : ''}</dd></>}
              </dl>
              {selected.tickets_open.length > 0 && (
                <div>
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Open tickets</p>
                  <div className="flex flex-wrap gap-1">{selected.tickets_open.map((t) => <TicketLink key={t} id={t} chip onOpen={(id) => { setSelected(null); nav(`/jira${qs}${qs ? '&' : '?'}ticket=${encodeURIComponent(id)}`) }} />)}</div>
                </div>
              )}
              <div className="flex justify-end"><Button size="sm" variant="outline" onClick={() => { setSelected(null); nav(selected.kind === 'sprint' ? `/sprints${qs}` : `/jira${qs}`) }}>Open in {selected.kind === 'sprint' ? 'Sprints' : 'Tickets'}</Button></div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
