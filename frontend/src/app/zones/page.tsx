'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { Trash2, Save, Camera, Target, Crosshair, Shapes } from 'lucide-react'
import { toast } from 'sonner'
import { CustomSelect } from '../../components/ui/CustomSelect'

type Point = [number, number]

type Zone = {
  name: string
  type: string
  polygon: Point[]
  threshold: number
}

export default function ZoneEditor() {
  const [zones, setZones] = useState<Zone[]>([])
  const [currentPoints, setCurrentPoints] = useState<Point[]>([])
  const [activeZoneType, setActiveZoneType] = useState('restricted')
  const [zoneName, setZoneName] = useState('')
  const [threshold, setThreshold] = useState(30)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [bgImage, setBgImage] = useState<HTMLImageElement | null>(null)
  const [bgWidth, setBgWidth] = useState(640)
  const [bgHeight, setBgHeight] = useState(480)

  const captureFrame = () => {
    const img = new window.Image()
    img.crossOrigin = 'Anonymous'
    img.src = `http://localhost:8000/current-frame?t=${Date.now()}`
    img.onload = () => {
      setBgImage(img)
      setBgWidth(img.width)
      setBgHeight(img.height)
    }
    img.onerror = () => {
      // Retry fetching if frame is not ready yet
      setTimeout(captureFrame, 1000)
    }
  }

  useEffect(() => {
    fetch('http://localhost:8000/zones')
      .then(res => res.json())
      .then(data => setZones(data || []))
      .catch(err => console.error('Failed to load zones', err))

    captureFrame()
  }, [])

  const drawPolygon = useCallback((ctx: CanvasRenderingContext2D, points: Point[], color: string, label: string, closed: boolean = true) => {
    if (points.length === 0) return

    ctx.fillStyle = `${color}22`
    ctx.strokeStyle = color
    ctx.lineWidth = 2

    ctx.beginPath()
    ctx.moveTo(points[0][0], points[0][1])
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i][0], points[i][1])
    }

    if (closed && points.length > 2) {
      ctx.closePath()
      ctx.fill()
    }
    ctx.stroke()

    if (label) {
      ctx.fillStyle = color
      ctx.font = 'bold 12px "JetBrains Mono", monospace'
      ctx.fillText(label.toUpperCase(), points[0][0], points[0][1] - 10)
    }
  }, [])

  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.clearRect(0, 0, canvas.width, canvas.height)

    if (bgImage) {
      ctx.drawImage(bgImage, 0, 0, bgWidth, bgHeight)
    } else {
      ctx.fillStyle = '#020617'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }

    ctx.strokeStyle = 'rgba(6, 182, 212, 0.15)'
    ctx.lineWidth = 1
    for (let i = 0; i < canvas.width; i += 40) {
      ctx.beginPath()
      ctx.moveTo(i, 0)
      ctx.lineTo(i, canvas.height)
      ctx.stroke()
    }
    for (let i = 0; i < canvas.height; i += 40) {
      ctx.beginPath()
      ctx.moveTo(0, i)
      ctx.lineTo(canvas.width, i)
      ctx.stroke()
    }

    zones.forEach(zone => {
      drawPolygon(
        ctx,
        zone.polygon,
        zone.type === 'restricted' ? '#ef4444' : zone.type === 'loitering' ? '#f59e0b' : '#eab308',
        zone.name,
      )
    })

    if (currentPoints.length > 0) {
      drawPolygon(ctx, currentPoints, '#06b6d4', '', false)
      currentPoints.forEach(point => {
        ctx.fillStyle = '#22d3ee'
        ctx.shadowColor = '#06b6d4'
        ctx.shadowBlur = 10
        ctx.beginPath()
        ctx.arc(point[0], point[1], 4, 0, Math.PI * 2)
        ctx.fill()
        ctx.shadowBlur = 0
      })
    }
  }, [bgHeight, bgImage, bgWidth, currentPoints, drawPolygon, zones])

  useEffect(() => {
    drawCanvas()
  }, [drawCanvas])

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect || !canvasRef.current) return

    const scaleX = canvasRef.current.width / rect.width
    const scaleY = canvasRef.current.height / rect.height
    const x = Math.round((e.clientX - rect.left) * scaleX)
    const y = Math.round((e.clientY - rect.top) * scaleY)

    setCurrentPoints([...currentPoints, [x, y]])
  }

  const saveZone = () => {
    if (currentPoints.length < 3) {
      toast.error('A zone requires at least 3 points.')
      return
    }

    if (!zoneName) {
      toast.error('Please provide a name for the zone.')
      return
    }

    const newZone: Zone = {
      name: zoneName,
      type: activeZoneType,
      polygon: currentPoints,
      threshold: activeZoneType === 'restricted' ? 0 : threshold,
    }

    const updatedZones = [...zones, newZone]
    setZones(updatedZones)
    setCurrentPoints([])
    setZoneName('')

    fetch('http://localhost:8000/zones', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedZones),
    })
      .then(() => toast.success('Zone configuration secured'))
      .catch(err => {
        console.error('Failed to save zones', err)
        toast.error('Failed to commit zone to server')
      })
  }

  const deleteZone = (index: number) => {
    const updatedZones = zones.filter((_, i) => i !== index)
    setZones(updatedZones)
    fetch('http://localhost:8000/zones', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedZones),
    }).then(() => toast.success('Zone removed from active configuration'))
  }

  return (
    <div className="relative z-10 flex h-full min-h-0 gap-6 flex-col xl:flex-row pt-6 pb-6">
      <div className="flex-1 app-panel p-6 flex flex-col items-center justify-center relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-cyan-500/50 to-transparent" />

        <div className="mb-6 w-full max-w-[800px] flex justify-between items-end relative z-10">
          <div>
            <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
              <Crosshair className="w-5 h-5 text-cyan-400" />
              Zone Calibration
            </h2>
            <p className="text-xs text-slate-400 font-mono mt-1 tracking-wider uppercase">Define Spatial Boundaries</p>
          </div>
          <div className="flex gap-3 items-center">
            <button onClick={captureFrame} className="app-button text-xs tracking-wider">
              <Camera className="w-3.5 h-3.5" /> REFRESH FRAME
            </button>
            <button onClick={() => setCurrentPoints([])} className="app-button-muted text-xs tracking-wider">
              <Trash2 className="w-3.5 h-3.5" /> CLEAR POINTS
            </button>
          </div>
        </div>

        <div className="relative w-full max-w-[800px] flex justify-center bg-slate-950 border border-white/8 shadow-[0_0_40px_rgba(0,0,0,0.8)] rounded-2xl overflow-hidden group">
          <canvas
            ref={canvasRef}
            width={bgWidth}
            height={bgHeight}
            onClick={handleCanvasClick}
            className="cursor-crosshair w-full h-auto object-contain relative z-10"
          />
          <div className="absolute inset-0 pointer-events-none opacity-20 z-20 transition-opacity group-hover:opacity-100">
            <div className="absolute top-0 bottom-0 left-1/2 w-[1px] bg-cyan-500/30" />
            <div className="absolute left-0 right-0 top-1/2 h-[1px] bg-cyan-500/30" />
          </div>
        </div>

        <div className="mt-6 text-[10px] text-slate-500 w-full max-w-[800px] text-center font-mono uppercase tracking-[0.2em] flex items-center justify-center gap-2">
          <Target className="w-3.5 h-3.5 text-cyan-500" />
          Click on canvas to plot coordinates. Connect minimum 3 nodes to register boundary.
        </div>
      </div>

      <div className="w-[400px] flex flex-col gap-6 shrink-0">
        <div className="app-panel p-5 relative z-20">
          <div className="absolute top-0 left-0 w-1 h-full bg-cyan-500 rounded-l-2xl" />
          <h3 className="font-bold mb-5 text-slate-100 flex items-center gap-2">
            <Shapes className="w-4 h-4 text-cyan-400" />
            Parameter Configuration
          </h3>

          <div className="space-y-5">
            <div>
              <label className="block text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mb-1.5">Zone Identifier</label>
              <input
                type="text"
                value={zoneName || ''}
                onChange={e => setZoneName(e.target.value)}
                className="app-input font-mono text-sm"
                placeholder="e.g. SECTOR_7G"
              />
            </div>

            <div>
              <label className="block text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mb-1.5">Rule Class</label>
              <CustomSelect
                value={activeZoneType || 'restricted'}
                onChange={setActiveZoneType}
                className="app-select w-full font-mono text-sm tracking-wide"
                options={[
                  { value: 'restricted', label: 'CRITICAL (BREACH)' },
                  { value: 'loitering', label: 'WARNING (LOITERING)' },
                  { value: 'abandoned_object', label: 'ALERT (ABANDONED)' }
                ]}
              />
            </div>

            {activeZoneType !== 'restricted' && (
              <div>
                <label className="block text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mb-1.5 flex justify-between items-center">
                  <span>Threshold Duration</span>
                  <span className="text-cyan-400">{threshold}s</span>
                </label>
                <input
                  type="range"
                  min="5"
                  max="300"
                  value={Number.isNaN(threshold) ? 30 : threshold}
                  onChange={e => setThreshold(parseInt(e.target.value))}
                  className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-500 mt-2"
                />
              </div>
            )}

            <button onClick={saveZone} className="app-button w-full mt-2">
              <Save className="w-4 h-4" />
              COMMIT PARAMETERS
            </button>
          </div>
        </div>

        <div className="app-panel p-5 flex-1 overflow-y-auto custom-scrollbar flex flex-col min-h-0">
          <h3 className="font-bold mb-4 text-slate-100 flex items-center justify-between">
            <span>Active Protocols</span>
            <span className="text-[10px] font-mono bg-slate-800 text-cyan-400 px-2 py-0.5 rounded-full">{zones.length} LOADED</span>
          </h3>

          <div className="space-y-3 flex-1 overflow-y-auto pr-1">
            {zones.length === 0 ? (
              <div className="text-slate-500 text-xs font-mono uppercase tracking-widest text-center py-8">No protocols active</div>
            ) : (
              zones.map((zone, idx) => (
                <div key={idx} className="bg-white/[0.03] border border-white/8 rounded-xl p-3.5 flex justify-between items-center group hover:border-cyan-500/40 transition-colors relative overflow-hidden">
                  <div
                    className={`absolute left-0 top-0 bottom-0 w-1 ${
                      zone.type === 'restricted' ? 'bg-red-500' : zone.type === 'loitering' ? 'bg-amber-500' : 'bg-yellow-500'
                    }`}
                  />
                  <div className="pl-2">
                    <div className="font-bold text-sm text-slate-200 uppercase tracking-wide">{zone.name}</div>
                    <div className="text-[10px] text-slate-500 mt-1 font-mono uppercase tracking-[0.15em] flex items-center gap-2">
                      <span
                        className={
                          zone.type === 'restricted' ? 'text-red-400' : zone.type === 'loitering' ? 'text-amber-400' : 'text-yellow-400'
                        }
                      >
                        {zone.type.replace('_', ' ')}
                      </span>
                      {zone.type !== 'restricted' && <span className="text-slate-600">| THRESHOLD: {zone.threshold}s</span>}
                    </div>
                  </div>
                  <button
                    onClick={() => deleteZone(idx)}
                    className="text-slate-500 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all bg-slate-950/80 p-2 rounded-md border border-white/8 hover:border-red-500/30"
                    title="Remove Protocol"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
