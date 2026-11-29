import { useQuery } from '@tanstack/react-query'
import { Flag } from 'lucide-react'
import { GlobalFilterBar, PageHeader } from '@/components/common/PageHeader'
import { KpiCard, KpiGrid } from '@/components/common/KpiCard'
import { ErrorState, LoadingState } from '@/components/common/States'
import { CommitmentsTable } from '@/components/common/Commitments'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useFilters } from '@/hooks/useFilters'
import { intelligenceApi } from '@/services/api'

/** Everything that was promised - epics, releases, open sprints - with progress, due date and the chance of landing on time. */
export default function CommitmentsPage() {
  const { queryString } = useFilters()
  const q = useQuery({ queryKey: ['commitments', queryString], queryFn: () => intelligenceApi.commitments(queryString), placeholderData: (p) => p })
  const s = q.data?.summary
  return (
    <div className="min-w-0 space-y-6">
      <PageHeader title="Commitments" description="Epics, releases and open sprints as promises to the client: how far each one is, when it is due and - from your real throughput - how likely it is to land on time." breadcrumbs={[{ label: 'Delivery', to: '/projects' }, { label: 'Commitments' }]} />
      <GlobalFilterBar compact showStatus={false} showDeployment={false} />
      <KpiGrid cols={5}>
        <KpiCard label="Active commitments" value={s?.active ?? '-'} icon={<Flag className="h-4 w-4" />} tone="blue" />
        <KpiCard label="Off track" value={s?.red ?? '-'} tone="red" hint="Past due with work left, or under 40% chance of landing" />
        <KpiCard label="At risk" value={s?.amber ?? '-'} tone="amber" hint="40-70% chance of landing on time" />
        <KpiCard label="On track" value={s?.green ?? '-'} tone="green" />
        <KpiCard label="Due in 14 days" value={s?.due_next_14_days ?? '-'} tone="purple" />
      </KpiGrid>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">All commitments</CardTitle>
          <CardDescription>Click a row for the open tickets and the basis of the probability. {q.data?.method ? `Method: ${q.data.method}.` : ''}</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {q.isLoading && !q.data ? <div className="p-4"><LoadingState rows={4} /></div> : q.isError ? <div className="p-4"><ErrorState error={q.error} onRetry={() => q.refetch()} /></div> : q.data ? <CommitmentsTable items={q.data.items} /> : null}
        </CardContent>
      </Card>
    </div>
  )
}
