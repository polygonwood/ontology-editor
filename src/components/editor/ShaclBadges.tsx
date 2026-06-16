import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react'
import { shorten } from '@/lib/rdf/prefixes'
import type { ShaclResult } from '@/types/ontology'

const STYLE = {
	Violation: {
		icon: ShieldAlert,
		cls: 'text-[var(--color-danger)] border-[var(--color-danger)]/40',
	},
	Warning: {
		icon: AlertTriangle,
		cls: 'text-[var(--color-warning)] border-[var(--color-warning)]/40',
	},
	Info: { icon: Info, cls: 'text-[var(--color-primary)] border-[var(--color-primary)]/40' },
} as const

export function ShaclBadges({
	results,
	hasShapes,
	loading,
}: {
	results: ShaclResult[]
	hasShapes: boolean
	loading?: boolean
}) {
	if (loading) return <p className="text-xs text-[var(--color-muted)]">validating…</p>
	if (!hasShapes) return null
	if (results.length === 0) {
		return (
			<div className="flex items-center gap-1.5 rounded-md border border-[var(--color-success)]/40 px-2 py-1 text-xs text-[var(--color-success)]">
				<CheckCircle2 className="size-3.5" /> conforms to SHACL shapes
			</div>
		)
	}
	return (
		<div className="flex flex-col gap-1">
			{results.map((r, i) => {
				const s = STYLE[r.severity]
				const Icon = s.icon
				return (
					<div
						// biome-ignore lint/suspicious/noArrayIndexKey: validation results render in a stable order
						key={`${r.path}-${i}`}
						className={`flex items-start gap-1.5 rounded-md border px-2 py-1 text-xs ${s.cls}`}
					>
						<Icon className="mt-0.5 size-3.5 shrink-0" />
						<div>
							<div>{r.message}</div>
							{r.path && <div className="opacity-70">on {shorten(r.path)}</div>}
						</div>
					</div>
				)
			})}
		</div>
	)
}
