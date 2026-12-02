import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Cloud, FileUp, GitBranch, Loader2, Plug, Plus, RefreshCw, Trash2, Upload, XCircle } from 'lucide-react'
import { Notice, SettingsCard } from '@/components/common/Settings'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input, Label, NativeSelect } from '@/components/ui/input'
import { Switch } from '@/components/ui/primitives'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useToast } from '@/components/ui/toast'
import { connectorsApi, errorMessage, type Connector, type ConnectorKind, type ImportResult } from '@/services/api'
import { cn } from '@/lib/utils'

const KIND_ICON: Record<string, typeof Plug> = { azure_devops: Cloud, github_issues: GitBranch, import: FileUp }

/**
 * Work trackers beyond Jira. Native connectors (Azure DevOps Boards, GitHub Issues) sync on the normal refresh;
 * the file-import connector accepts any tracker's CSV / JSON export. Everything flows through the same engine as Jira.
 */
export function ConnectorsPanel({ canEdit }: { canEdit: boolean }) {
  const qc = useQueryClient()
  const { toast } = useToast()
  const q = useQuery({ queryKey: ['connectors'], queryFn: connectorsApi.list })
  const [adding, setAdding] = useState<ConnectorKind | null>(null)
  const [importing, setImporting] = useState<Connector | null>(null)
  const [confirm, setConfirm] = useState<Connector | null>(null)
  const invalidate = () => { qc.invalidateQueries({ queryKey: ['connectors'] }); qc.invalidateQueries({ queryKey: ['jira'] }) }
  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Parameters<typeof connectorsApi.update>[1] }) => connectorsApi.update(id, body),
    onSuccess: invalidate,
    onError: (e) => toast({ title: 'Update failed', description: errorMessage(e), variant: 'destructive' }),
  })
  const test = useMutation({
    mutationFn: connectorsApi.test,
    onSuccess: (r) => { invalidate(); toast({ title: r.ok ? 'Connection OK' : 'Connection failed', description: r.project ?? r.error ?? '', variant: r.ok ? 'success' : 'destructive' }) },
  })
  const sync = useMutation({
    mutationFn: connectorsApi.sync,
    onSuccess: (r) => { qc.invalidateQueries(); toast({ title: 'Synced', description: `${r.connector.label}: ${r.connector.last_sync_items} item(s)`, variant: r.connector.last_error ? 'destructive' : 'success' }) },
    onError: (e) => toast({ title: 'Sync failed', description: errorMessage(e), variant: 'destructive' }),
  })
  const remove = useMutation({ mutationFn: connectorsApi.remove, onSuccess: () => { invalidate(); setConfirm(null); toast({ title: 'Connector removed' }) } })

  const kinds = (q.data?.catalog.kinds ?? []).filter((k) => k.kind !== 'jira')
  const items = q.data?.items ?? []

  return (
    <div className="space-y-4" data-testid="connectors-panel">
      <SettingsCard icon={Plug} title="Other work trackers" description="Jira is one source. Connect Azure DevOps Boards or GitHub Issues read-only, or import any other tracker's export - everything is standardised and analysed by the same engine, so a client on Azure DevOps and a client on Jira sit side by side in the portfolio.">
        <div className="grid gap-3 md:grid-cols-3">
          {kinds.map((k) => {
            const Icon = KIND_ICON[k.kind] ?? Plug
            return (
              <div key={k.kind} className="flex flex-col rounded-xl border bg-card p-4">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon className="h-4 w-4" /></span>
                  <div><p className="text-sm font-semibold">{k.label}</p><p className="text-[11px] text-muted-foreground">{k.vendor} - {k.mode === 'native' ? 'live sync' : 'file import'}</p></div>
                </div>
                <p className="mt-2 flex-1 text-xs leading-5 text-muted-foreground">{k.desc}</p>
                {k.kind === 'import' && <p className="mt-2 flex flex-wrap gap-1">{(q.data?.catalog.via_import ?? []).map((v) => <Badge key={v} variant="outline" className="text-[10px]">{v}</Badge>)}</p>}
                {canEdit && <Button size="sm" className="mt-3 w-fit" variant="outline" onClick={() => setAdding(k)}><Plus /> Add</Button>}
              </div>
            )
          })}
        </div>
      </SettingsCard>

      {items.length > 0 && (
        <SettingsCard icon={Cloud} title={`Connected trackers (${items.length})`} description="Native connectors refresh with every data load; imports are re-read until you upload a newer file.">
          <ul className="divide-y">
            {items.map((c) => {
              const Icon = KIND_ICON[c.kind] ?? Plug
              const ok = c.last_test_ok
              return (
                <li key={c.id} className="flex flex-wrap items-center gap-3 py-3">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted"><Icon className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium">{c.label}
                      <Badge variant="outline" className="text-[10px]">{c.kind.replace('_', ' ')}</Badge>
                      {ok === true && <Badge variant="success" className="gap-1 text-[10px]"><CheckCircle2 className="h-3 w-3" /> reachable</Badge>}
                      {ok === false && <Badge variant="danger" className="gap-1 text-[10px]" title={c.last_error ?? ''}><XCircle className="h-3 w-3" /> failing</Badge>}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {c.kind === 'import' ? `${c.import_rows} row(s) imported` : `${c.base_url ?? ''} - ${c.project ?? ''}`}
                      {c.last_sync && ` - last sync ${new Date(c.last_sync).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })} (${c.last_sync_items} items)`}
                      {c.last_error && <span className="text-destructive"> - {c.last_error.slice(0, 90)}</span>}
                    </p>
                  </div>
                  {canEdit && (
                    <div className="flex items-center gap-1.5">
                      <Switch checked={c.enabled} onCheckedChange={(v) => update.mutate({ id: c.id, body: { enabled: v } })} aria-label="Enabled" />
                      {c.kind === 'import'
                        ? <Button size="xs" variant="outline" onClick={() => setImporting(c)}><Upload /> Upload file</Button>
                        : <Button size="xs" variant="outline" onClick={() => test.mutate(c.id)} disabled={test.isPending}>Test</Button>}
                      <Button size="xs" variant="outline" onClick={() => sync.mutate(c.id)} disabled={sync.isPending}><RefreshCw className={cn(sync.isPending && 'animate-spin')} /> Sync</Button>
                      <Button size="xs" variant="ghost" onClick={() => setConfirm(c)} aria-label="Remove"><Trash2 /></Button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </SettingsCard>
      )}

      {adding && <AddConnectorDialog kind={adding} onClose={() => setAdding(null)} onAdded={(c) => { invalidate(); setAdding(null); if (c.kind === 'import') setImporting(c) }} />}
      {importing && <ImportDialog connector={importing} onClose={() => setImporting(null)} onDone={() => { qc.invalidateQueries(); setImporting(null) }} />}
      <Dialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Remove {confirm?.label}?</DialogTitle><DialogDescription>Its items disappear from the dashboards on the next load. Imported files are deleted.</DialogDescription></DialogHeader>
          <DialogFooter><Button variant="outline" onClick={() => setConfirm(null)}>Cancel</Button><Button variant="destructive" onClick={() => confirm && remove.mutate(confirm.id)} disabled={remove.isPending}>Remove</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function AddConnectorDialog({ kind, onClose, onAdded }: { kind: ConnectorKind; onClose: () => void; onAdded: (c: Connector) => void }) {
  const { toast } = useToast()
  const [label, setLabel] = useState('')
  const [values, setValues] = useState<Record<string, string>>({})
  const add = useMutation({
    mutationFn: () => connectorsApi.add({ kind: kind.kind, label: label || undefined, base_url: values.base_url, project: values.project, query: values.query, token: values.token, test: true }),
    onSuccess: (r) => {
      const testMsg = r.test ? (r.test.ok ? 'Connection test passed' : `Saved, but the test failed: ${r.test.error}`) : 'Upload a file to load its items'
      toast({ title: `${r.connector.label} added`, description: testMsg, variant: r.test && !r.test.ok ? 'destructive' : 'success' })
      onAdded(r.connector)
    },
    onError: (e) => toast({ title: 'Could not add connector', description: errorMessage(e), variant: 'destructive' }),
  })
  const ready = kind.fields.every((f) => !f.required || (values[f.name] ?? '').trim())
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader><DialogTitle>Add {kind.label}</DialogTitle><DialogDescription>{kind.desc} Tokens are stored encrypted on the server and never returned.</DialogDescription></DialogHeader>
        <div className="space-y-3">
          <div><Label htmlFor="conn-label">Display name</Label><Input id="conn-label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder={`Defaults to "${kind.label}"`} className="mt-1" /></div>
          {kind.fields.map((f) => (
            <div key={f.name}>
              <Label htmlFor={`conn-${f.name}`}>{f.label}{f.required && ' *'}</Label>
              <Input id={`conn-${f.name}`} type={f.secret ? 'password' : 'text'} value={values[f.name] ?? ''} onChange={(e) => setValues({ ...values, [f.name]: e.target.value })} placeholder={f.placeholder} className="mt-1" autoComplete="off" />
            </div>
          ))}
          {kind.kind === 'azure_devops' && <p className="text-xs text-muted-foreground">Create a PAT with <strong>Work Items (Read)</strong> only. Work items changed within the look-back window are loaded via WIQL, including state history and parents.</p>}
          {kind.kind === 'github_issues' && <p className="text-xs text-muted-foreground">Use a fine-grained token with <strong>Issues: Read</strong>. Pull requests are ignored; milestones become sprints; labels like <code>status: in review</code> become statuses.</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => add.mutate()} disabled={!ready || add.isPending}>{add.isPending && <Loader2 className="animate-spin" />} {kind.mode === 'import' ? 'Create and upload' : 'Test and add'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const FIELDS = ['key', 'title', 'status', 'assignee', 'item_type', 'created', 'updated', 'resolved', 'due', 'project', 'sprint', 'parent_key', 'parent_title', 'labels', 'story_points', 'url', 'status_history'] as const

function ImportDialog({ connector, onClose, onDone }: { connector: Connector; onClose: () => void; onDone: () => void }) {
  const { toast } = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [columns, setColumns] = useState<string[]>([])
  const [mapping, setMapping] = useState<Record<string, string>>(connector.mapping ?? {})
  const [rows, setRows] = useState<number | null>(null)
  const [result, setResult] = useState<ImportResult | null>(null)
  const preview = useMutation({
    mutationFn: connectorsApi.preview,
    onSuccess: (p) => { setColumns(p.columns); setRows(p.rows); setMapping((m) => ({ ...p.mapping, ...m })) },
    onError: (e) => toast({ title: 'Could not read file', description: errorMessage(e), variant: 'destructive' }),
  })
  const run = useMutation({
    mutationFn: () => connectorsApi.import(connector.id, file!, mapping),
    onSuccess: (r) => { setResult(r); toast({ title: 'Imported', description: `${r.rows} work item(s) loaded into the dashboards`, variant: 'success' }) },
    onError: (e) => toast({ title: 'Import failed', description: errorMessage(e), variant: 'destructive' }),
  })
  const pick = (f: File | null) => { setFile(f); setResult(null); if (f) preview.mutate(f) }
  const required = (f: string) => f === 'key' || f === 'status'
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-[720px]">
        <DialogHeader><DialogTitle>Import into {connector.label}</DialogTitle><DialogDescription>Upload a CSV or JSON export from any tracker. Columns are matched automatically; adjust the mapping if needed. Re-upload any time to refresh.</DialogDescription></DialogHeader>
        <div className="space-y-4">
          <div className={cn('flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition hover:border-primary/60 hover:bg-primary/5', file && 'border-primary/50 bg-primary/5')}
            onClick={() => fileRef.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0] ?? null) }} role="button" tabIndex={0}>
            <FileUp className="h-6 w-6 text-primary" />
            <p className="mt-2 text-sm font-medium">{file ? file.name : 'Drop a .csv or .json file here, or click to choose'}</p>
            <p className="text-xs text-muted-foreground">{rows !== null ? `${rows} row(s) - ${columns.length} column(s)` : 'Up to 25 MB'}</p>
            <input ref={fileRef} type="file" accept=".csv,.json,text/csv,application/json" className="hidden" onChange={(e) => pick(e.target.files?.[0] ?? null)} />
          </div>
          {columns.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Column mapping</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {FIELDS.map((f) => (
                  <label key={f} className="flex items-center justify-between gap-2 text-xs">
                    <span className={cn('font-medium', required(f) && !mapping[f] && 'text-destructive')}>{f.replace('_', ' ')}{required(f) && ' *'}</span>
                    <NativeSelect value={mapping[f] ?? ''} onChange={(e) => setMapping({ ...mapping, [f]: e.target.value })} className="h-8 w-[60%] text-xs">
                      <option value="">-</option>{columns.map((c) => <option key={c} value={c}>{c}</option>)}
                    </NativeSelect>
                  </label>
                ))}
              </div>
            </div>
          )}
          {result && (
            <Notice tone={result.warnings.length ? 'warning' : 'success'} icon={result.warnings.length ? XCircle : CheckCircle2}>
              <span className="block text-sm">{result.rows} work item(s) imported.{result.warnings.length > 0 && ` ${result.warnings.join(' ')}`}</span>
              <span className="mt-1 block text-xs text-muted-foreground">Sample: {result.sample.map((s) => `${s.key} (${s.status ?? '?'})`).join(', ')}</span>
            </Notice>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={result ? onDone : onClose}>{result ? 'Done' : 'Cancel'}</Button>
          <Button onClick={() => run.mutate()} disabled={!file || !mapping.key || !mapping.status || run.isPending}>{run.isPending && <Loader2 className="animate-spin" />} Import and reload</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
