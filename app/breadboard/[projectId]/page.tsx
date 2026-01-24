'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Loader2, RefreshCw, Download, ZoomIn, ZoomOut } from 'lucide-react'
import { generateBreadboard, getProject } from '@/lib/api'
import { BreadboardLayout, SchematicData } from '@/types'
import BreadboardCanvas from '@/components/breadboard/BreadboardCanvas'
import { ProjectNav } from '@/components/project/ProjectNav'

export default function BreadboardPage() {
  const params = useParams()
  const router = useRouter()
  const projectId = params.projectId as string

  const [layout, setLayout] = useState<BreadboardLayout | null>(null)
  const [schematic, setSchematic] = useState<SchematicData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [zoom, setZoom] = useState(1)
  const [projectName, setProjectName] = useState('')

  useEffect(() => {
    loadProject()
  }, [projectId])

  const loadProject = async () => {
    setLoading(true)
    setError(null)

    try {
      const project = await getProject(projectId)
      setProjectName(project.name)
      setSchematic(project.schematic_data)

      if (project.schematic_data.components.length === 0) {
        setError('No components in schematic. Add components in Studio first.')
        setLoading(false)
        return
      }

      const result = await generateBreadboard(project.schematic_data)
      setLayout(result)
    } catch (e) {
      setError('Failed to load project or generate breadboard')
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  const regenerate = async () => {
    if (!schematic) return
    setLoading(true)
    try {
      const result = await generateBreadboard(schematic)
      setLayout(result)
    } catch (e) {
      setError('Failed to regenerate breadboard')
    } finally {
      setLoading(false)
    }
  }

  const handleExport = () => {
    const svg = document.querySelector('svg')
    if (!svg) return

    const svgData = new XMLSerializer().serializeToString(svg)
    const blob = new Blob([svgData], { type: 'image/svg+xml' })
    const url = URL.createObjectURL(blob)

    const a = document.createElement('a')
    a.href = url
    a.download = `${projectName}-breadboard.svg`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="h-screen flex flex-col bg-gray-950">
      <header className="h-14 border-b border-gray-800 flex items-center justify-between px-4">
        <div className="flex items-center gap-4">
          <h1 className="font-medium text-sm">{projectName}</h1>
          <div className="h-4 w-px bg-gray-800" />
          <ProjectNav projectId={projectId} />
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setZoom(z => Math.max(0.5, z - 0.25))}
            className="p-2 hover:bg-gray-800 rounded-lg transition-colors"
            title="Zoom out"
          >
            <ZoomOut className="w-4 h-4 text-gray-400" />
          </button>

          <span className="text-sm text-gray-500 w-16 text-center">{Math.round(zoom * 100)}%</span>

          <button
            onClick={() => setZoom(z => Math.min(2, z + 0.25))}
            className="p-2 hover:bg-gray-800 rounded-lg transition-colors"
            title="Zoom in"
          >
            <ZoomIn className="w-4 h-4 text-gray-400" />
          </button>

          <div className="h-6 w-px bg-gray-800 mx-2" />

          <button
            onClick={regenerate}
            disabled={loading}
            className="p-2 hover:bg-gray-800 rounded-lg transition-colors"
            title="Regenerate layout"
          >
            <RefreshCw className={`w-4 h-4 text-gray-400 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={handleExport}
            disabled={!layout}
            className="p-2 hover:bg-gray-800 rounded-lg transition-colors"
            title="Export SVG"
          >
            <Download className="w-4 h-4 text-gray-400" />
          </button>
        </div>
      </header>

      <main className="flex-1 overflow-auto p-8">
        {loading && (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <Loader2 className="w-8 h-8 text-green-500 animate-spin mx-auto mb-4" />
              <p className="text-gray-400">Generating breadboard layout...</p>
            </div>
          </div>
        )}

        {error && !loading && (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <p className="text-gray-400 mb-4">{error}</p>
              <button
                onClick={() => router.push(`/studio/${projectId}`)}
                className="px-4 py-2 bg-green-600 hover:bg-green-700 rounded-lg transition-colors"
              >
                Go to Studio
              </button>
            </div>
          </div>
        )}

        {layout && !loading && (
          <div className="flex flex-col items-center gap-6">
            <BreadboardCanvas layout={layout} zoom={zoom} />

            {layout.notes && (
              <div className="bg-gray-900 border border-gray-800 rounded-lg p-4 max-w-xl">
                <h3 className="font-medium mb-2">Assembly Notes</h3>
                <p className="text-sm text-gray-400">{layout.notes}</p>
              </div>
            )}

            {layout.components.length > 0 && (
              <div className="bg-gray-900 border border-gray-800 rounded-lg p-4 max-w-xl w-full">
                <h3 className="font-medium mb-3">Parts List</h3>
                <div className="space-y-1">
                  {layout.components.map(comp => (
                    <div key={comp.id} className="flex justify-between text-sm">
                      <span className="text-gray-300 font-mono">{comp.label}</span>
                      <span className="text-gray-500">{comp.value || comp.type}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  )
}
