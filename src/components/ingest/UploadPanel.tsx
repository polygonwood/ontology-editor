import { Download, Loader2, Upload } from 'lucide-react'
import { type ChangeEvent, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useDatasets, useUpload } from '@/lib/api/hooks'
import { previewTurtle } from '@/lib/rdf/parse'
import { Button } from '../ui/button'

export function UploadPanel() {
	const upload = useUpload()
	const datasets = useDatasets()
	const inputRef = useRef<HTMLInputElement>(null)
	const [isShapes, setIsShapes] = useState(false)
	const [exporting, setExporting] = useState(false)

	const onExport = async () => {
		setExporting(true)
		try {
			const res = await fetch('/api/export')
			if (!res.ok) {
				const err = await res.json().catch(() => ({}))
				throw new Error((err as { error?: string }).error ?? `Export failed (${res.status})`)
			}
			const blob = await res.blob()
			const url = URL.createObjectURL(blob)
			const a = document.createElement('a')
			a.href = url
			a.download = `${datasets.data?.dataset ?? 'ontology'}.ttl`
			a.click()
			URL.revokeObjectURL(url)
			toast.success('Exported ontology to .ttl')
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Export failed')
		} finally {
			setExporting(false)
		}
	}

	const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0]
		if (!file) return
		const turtle = await file.text()
		const preview = previewTurtle(turtle)
		if (preview.error) {
			toast.error(`Invalid Turtle: ${preview.error}`)
			if (inputRef.current) inputRef.current.value = ''
			return
		}
		try {
			const res = await upload.mutateAsync({ name: file.name, turtle, isShapes })
			toast.success(`Loaded ${res.triples} triples into ${res.graph}`)
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Upload failed')
		} finally {
			if (inputRef.current) inputRef.current.value = ''
		}
	}

	return (
		<div className="flex flex-col gap-2 border-b pb-3">
			<input
				ref={inputRef}
				type="file"
				accept=".ttl,.turtle,.n3,.nt,.rdf,.owl"
				className="hidden"
				onChange={onFile}
			/>
			<div className="flex gap-2">
				<Button
					className="flex-1"
					onClick={() => inputRef.current?.click()}
					disabled={upload.isPending}
				>
					{upload.isPending ? (
						<Loader2 className="size-4 animate-spin" />
					) : (
						<Upload className="size-4" />
					)}
					Upload .ttl
				</Button>
				<Button
					variant="outline"
					title="Export the ontology data graph as Turtle"
					onClick={onExport}
					disabled={exporting || !datasets.data}
				>
					{exporting ? (
						<Loader2 className="size-4 animate-spin" />
					) : (
						<Download className="size-4" />
					)}
					Export
				</Button>
			</div>
			<label className="flex items-center gap-1.5 text-xs text-[var(--color-muted)]">
				<input type="checkbox" checked={isShapes} onChange={(e) => setIsShapes(e.target.checked)} />
				Load as SHACL shapes graph
			</label>
			{datasets.data && (
				<p className="text-xs text-[var(--color-muted)]">
					{datasets.data.triples.toLocaleString()} triples · {datasets.data.graphs.length} graph(s)
				</p>
			)}
			{datasets.error && (
				<p className="text-xs text-[var(--color-warning)]">
					Fuseki unavailable — set credentials in .env &amp; run npm run setup:fuseki.
				</p>
			)}
		</div>
	)
}
