import { useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Loader2, RotateCcw, X, XCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { api, type SettingsResponse, type SettingsUpdate } from '@/lib/api/client'
import { useProfile } from '@/lib/api/hooks'
import { resetPrefixes } from '@/lib/rdf/prefixes'
import { type ModeOverride, useModeStore } from '@/stores/mode-store'
import { Button } from '../ui/button'
import { Input } from '../ui/input'

interface FormState {
	url: string
	dataset: string
	user: string
	password: string
	graph: string
}

const EMPTY: FormState = { url: '', dataset: '', user: '', password: '', graph: '' }

/** Dataset chooser: a real <select> of existing Fuseki datasets, or a text input to name a new one. */
function DatasetField({
	value,
	datasets,
	creatingNew,
	setCreatingNew,
	onChange,
	loaded,
}: {
	value: string
	datasets: string[]
	creatingNew: boolean
	setCreatingNew: (v: boolean) => void
	onChange: (dataset: string) => void
	loaded: boolean
}) {
	// Only force the "type a name" input once we KNOW the server has no datasets — not while the list
	// is still loading (otherwise the field briefly becomes a text box pre-filled with the current
	// dataset name, and a stray keystroke silently renames the live connection).
	const typingNew = creatingNew || (loaded && datasets.length === 0)
	return (
		// biome-ignore lint/a11y/noLabelWithoutControl: the select/input below is the associated control
		<label className="flex flex-col gap-1 text-xs text-[var(--color-muted)]">
			Dataset
			{typingNew ? (
				<>
					<Input
						value={value}
						placeholder="new-dataset-name"
						onChange={(e) => onChange(e.target.value)}
					/>
					{datasets.length > 0 && (
						<button
							type="button"
							onClick={() => {
								setCreatingNew(false)
								onChange(datasets[0])
							}}
							className="self-start text-[11px] text-[var(--color-primary)] hover:underline"
						>
							← pick an existing dataset
						</button>
					)}
					<span className="text-[11px]">It will be created on save if it doesn't exist.</span>
				</>
			) : (
				<>
					<select
						value={value || '__new__'}
						onChange={(e) => {
							if (e.target.value === '__new__') {
								setCreatingNew(true)
								onChange('')
							} else {
								onChange(e.target.value)
							}
						}}
						className="h-8 w-full rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--color-primary)]"
					>
						{!datasets.includes(value) && value && <option value={value}>{value}</option>}
						{datasets.map((d) => (
							<option key={d} value={d}>
								{d}
							</option>
						))}
						<option value="__new__">＋ Create new dataset…</option>
					</select>
					<span className="text-[11px]">
						Pick an existing dataset, or choose “Create new” to add one.
					</span>
				</>
			)}
		</label>
	)
}

export function SettingsDialog({ onClose }: { onClose: () => void }) {
	const qc = useQueryClient()
	const profile = useProfile()
	const override = useModeStore((s) => s.override)
	const setOverride = useModeStore((s) => s.setOverride)
	const [form, setForm] = useState<FormState>(EMPTY)
	const [hasPassword, setHasPassword] = useState(false)
	const [status, setStatus] = useState<SettingsResponse['status'] | null>(null)
	const [datasets, setDatasets] = useState<string[]>([])
	const [datasetsLoaded, setDatasetsLoaded] = useState(false)
	const [creatingNew, setCreatingNew] = useState(false)
	const [connected, setConnected] = useState({ url: '', dataset: '' })
	const [loading, setLoading] = useState(true)
	const [saving, setSaving] = useState(false)

	const apply = (res: SettingsResponse) => {
		setForm({ ...res.config, password: '' })
		setHasPassword(res.config.hasPassword)
		setStatus(res.status)
		setConnected({ url: res.config.url, dataset: res.config.dataset })
	}

	// Existing dataset names on the server (best-effort — empty if unreachable or no admin rights).
	const refreshDatasets = () =>
		api
			.listServerDatasets()
			.then((r) => setDatasets(r.datasets))
			.catch(() => setDatasets([]))
			.finally(() => setDatasetsLoaded(true))

	// biome-ignore lint/correctness/useExhaustiveDependencies: load current settings once on mount
	useEffect(() => {
		api
			.getSettings()
			.then(apply)
			.catch((e) => toast.error(e instanceof Error ? e.message : 'Failed to load settings'))
			.finally(() => setLoading(false))
		refreshDatasets()
	}, [])

	const set = (k: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement>) =>
		setForm((f) => ({ ...f, [k]: e.target.value }))

	const save = async (body: SettingsUpdate, msg: string, closeOnSuccess = false) => {
		setSaving(true)
		try {
			const res = await api.saveSettings(body)
			// A different dataset/server means a different vocabulary — drop prefixes learned from the
			// previous dataset so they don't leak into labels, coloring, or the new-entity IRI picker.
			if (res.config.dataset !== connected.dataset || res.config.url !== connected.url) {
				resetPrefixes()
			}
			apply(res)
			refreshDatasets() // a newly-created dataset should show up in the picker
			// Connection target changed — refetch everything.
			await qc.invalidateQueries()
			if (res.status.ok) {
				const prefix = res.status.created ? `${msg} — created dataset` : msg
				toast.success(`${prefix} — connected (${res.status.triples} triples)`)
				if (closeOnSuccess) onClose()
			} else {
				toast.error(`${msg}, but connection failed: ${res.status.error}`)
			}
		} catch (e) {
			toast.error(e instanceof Error ? e.message : 'Save failed')
		} finally {
			setSaving(false)
		}
	}

	const field = (label: string, key: keyof FormState, placeholder?: string, type = 'text') => (
		// biome-ignore lint/a11y/noLabelWithoutControl: the <Input> below is the associated control
		<label className="flex flex-col gap-1 text-xs text-[var(--color-muted)]">
			{label}
			<Input type={type} value={form[key]} placeholder={placeholder} onChange={set(key)} />
		</label>
	)

	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: modal backdrop; closes on click-outside or Escape, plus a dedicated close button
		<div
			role="presentation"
			className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
			onClick={(e) => {
				if (e.target === e.currentTarget) onClose()
			}}
			onKeyDown={(e) => e.key === 'Escape' && onClose()}
		>
			<div
				role="dialog"
				aria-modal="true"
				aria-label="Fuseki connection settings"
				className="flex w-full max-w-md flex-col gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-xl"
			>
				<div className="flex items-center justify-between">
					<h2 className="font-semibold">Fuseki connection</h2>
					<button
						type="button"
						onClick={onClose}
						className="text-[var(--color-muted)] hover:text-[var(--color-fg)]"
					>
						<X className="size-4" />
					</button>
				</div>

				{loading ? (
					<div className="flex items-center gap-2 py-6 text-sm text-[var(--color-muted)]">
						<Loader2 className="size-4 animate-spin" /> loading…
					</div>
				) : (
					<>
						{field('Fuseki URL', 'url', 'http://localhost:3030')}
						<DatasetField
							value={form.dataset}
							datasets={datasets}
							loaded={datasetsLoaded}
							creatingNew={creatingNew}
							setCreatingNew={setCreatingNew}
							onChange={(dataset) =>
								// Named graphs are dataset-specific — switching datasets must clear a stale graph,
								// else an upload would land in the previous dataset's named graph (not the default).
								setForm((f) => (dataset === f.dataset ? f : { ...f, dataset, graph: '' }))
							}
						/>
						<div className="grid grid-cols-2 gap-2">
							{field('User', 'user', 'admin')}
							{field('Password', 'password', hasPassword ? '•••• (unchanged)' : 'none', 'password')}
						</div>
						{field('Named graph (optional)', 'graph', 'default graph')}
						<p className="text-[11px] text-[var(--color-muted)]">
							Leave the graph blank to use the dataset's default graph. Leave the password blank to
							keep the current one.
						</p>

						{status && (
							<div
								className={`flex items-center gap-1.5 text-xs ${
									status.ok ? 'text-[var(--color-success)]' : 'text-[var(--color-danger)]'
								}`}
							>
								{status.ok ? (
									<CheckCircle2 className="size-3.5" />
								) : (
									<XCircle className="size-3.5" />
								)}
								{status.ok
									? `Connected · ${status.triples} triples`
									: `Not reachable: ${status.error}`}
							</div>
						)}

						<div className="flex items-center justify-between gap-2 border-t border-[var(--color-border)] pt-2">
							<div className="text-xs text-[var(--color-muted)]">
								Content type
								{profile.data && (
									<span className="ml-1.5 text-[var(--color-fg)]">
										detected: <b>{profile.data.mode}</b>
										{profile.data.mode !== 'empty' &&
											` (${profile.data.schemaCount} schema · ${profile.data.instanceCount} instances)`}
									</span>
								)}
							</div>
							<select
								value={override}
								onChange={(e) => setOverride(e.target.value as ModeOverride)}
								title="Treat the data as the model (T-Box) or the data (A-Box)"
								className="h-7 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-1 text-[11px]"
							>
								<option value="auto">Auto-detect</option>
								<option value="tbox">T-Box (model)</option>
								<option value="abox">A-Box (data)</option>
							</select>
						</div>

						<div className="mt-1 flex items-center justify-between gap-2">
							<Button
								variant="ghost"
								size="sm"
								disabled={saving}
								onClick={() => save({ reset: true }, 'Reset to defaults')}
							>
								<RotateCcw className="size-3.5" /> Defaults
							</Button>
							<div className="flex gap-2">
								<Button variant="outline" size="sm" onClick={onClose} disabled={saving}>
									Close
								</Button>
								<Button
									size="sm"
									disabled={saving}
									onClick={() =>
										save(
											{
												url: form.url,
												dataset: form.dataset,
												user: form.user,
												graph: form.graph,
												...(form.password ? { password: form.password } : {}),
											},
											'Settings saved',
											true, // close on a successful connect
										)
									}
								>
									{saving ? <Loader2 className="size-3.5 animate-spin" /> : null} Save &amp; connect
								</Button>
							</div>
						</div>
					</>
				)}
			</div>
		</div>
	)
}
