import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'

/**
 * A right-docked panel that collapses to a thin vertical strip.
 * Collapsed: a narrow bar with the icon + vertical title (click to expand).
 * Expanded: a header (icon, title, collapse chevron) over scrollable content.
 */
export function CollapsiblePanel({
	title,
	icon,
	collapsed,
	onToggle,
	width = 'w-[340px]',
	children,
}: {
	title: string
	icon: ReactNode
	collapsed: boolean
	onToggle: () => void
	width?: string
	children: ReactNode
}) {
	if (collapsed) {
		return (
			<button
				type="button"
				onClick={onToggle}
				title={`Expand ${title}`}
				className="flex w-9 shrink-0 flex-col items-center gap-2 border-l py-2 text-[var(--color-muted)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-fg)]"
			>
				{icon}
				<span className="rotate-180 text-xs [writing-mode:vertical-rl]">{title}</span>
			</button>
		)
	}
	return (
		<aside className={`flex ${width} min-w-0 shrink-0 flex-col border-l`}>
			<div className="flex h-9 shrink-0 items-center gap-1.5 border-b px-2 text-sm">
				{icon}
				<span className="font-medium">{title}</span>
				<button
					type="button"
					onClick={onToggle}
					title={`Collapse ${title}`}
					className="ml-auto text-[var(--color-muted)] hover:text-[var(--color-fg)]"
				>
					<ChevronRight className="size-4" />
				</button>
			</div>
			<div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-3">{children}</div>
		</aside>
	)
}
