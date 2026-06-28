'use client'

import { useState, useRef, useEffect } from 'react'
import { Plus, Trash2, Save, Camera, Target, Crosshair, Shapes } from 'lucide-react'
import { toast } from 'sonner'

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
    img.crossOrigin = "Anonymous"
    img.src = `http://localhost:8000/current-frame?t=${Date.now()}`
    img.onload = () => {
      setBgImage(img)
      setBgWidth(img.width)
      setBgHeight(img.height)
    }
  }

  useEffect(() => {
    // Fetch existing zones
    fetch('http://localhost:8000/zones')
      .then(res => res.json())
      .then(data => setZones(data || []))
      .catch(err => console.error("Failed to load zones", err))
      
    captureFrame()
  }, [])

  useEffect(() => {
    drawCanvas()
  }, [zones, currentPoints, bgImage, bgWidth, bgHeight])

  const drawCanvas = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Clear
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    
    if (bgImage) {
      ctx.drawImage(bgImage, 0, 0, bgWidth, bgHeight)
    } else {
      // Draw background (simulated camera frame)
      ctx.fillStyle = '#020617' // slate-950
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }
    
    // Grid lines for reference
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.15)' // cyan-500 with low opacity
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

    // Draw saved zones
    zones.forEach(zone => {
      drawPolygon(ctx, zone.polygon, zone.type === 'restricted' ? '#ef4444' : zone.type === 'loitering' ? '#f59e0b' : '#eab308', zone.name)
    })

    // Draw current points
    if (currentPoints.length > 0) {
      drawPolygon(ctx, currentPoints, '#06b6d4', '', false)
      // Draw handles
      currentPoints.forEach(p => {
        ctx.fillStyle = '#22d3ee'
        ctx.shadowColor = '#06b6d4'
        ctx.shadowBlur = 10
        ctx.beginPath()
        ctx.arc(p[0], p[1], 4, 0, Math.PI * 2)
        ctx.fill()
        ctx.shadowBlur = 0 // Reset
      })
    }
  }

  const drawPolygon = (ctx: CanvasRenderingContext2D, points: Point[], color: string, label: string, closed: boolean = true) => {
    if (points.length === 0) return
    
    ctx.fillStyle = color + '22' // ~15% opacity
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
    
    if (label && points.length > 0) {
      ctx.fillStyle = color
      ctx.font = 'bold 12px "JetBrains Mono", monospace'
      ctx.fillText(label.toUpperCase(), points[0][0], points[0][1] - 10)
    }
  }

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
      toast.error("A zone requires at least 3 points.")
      return
    }
    if (!zoneName) {
      toast.error("Please provide a name for the zone.")
      return
    }

    const newZone: Zone = {
      name: zoneName,
      type: activeZoneType,
      polygon: currentPoints,
      threshold: activeZoneType === 'restricted' ? 0 : threshold
    }

    const updatedZones = [...zones, newZone]
    setZones(updatedZones)
    setCurrentPoints([])
    setZoneName('')
    
    // Save to backend
    fetch('http://localhost:8000/zones', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedZones)
    }).then(() => toast.success("Zone configuration secured"))
      .catch(err => {
        console.error("Failed to save zones", err)
        toast.error("Failed to commit zone to server")
      })
  }

  const deleteZone = (index: number) => {
    const updatedZones = zones.filter((_, i) => i !== index)
    setZones(updatedZones)
    fetch('http://localhost:8000/zones', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedZones)
    }).then(() => toast.success("Zone removed from active configuration"))
  }

  return (
    <div className="flex gap-6 h-[calc(100vh-6rem)] relative z-10 pt-6">
      <div className="flex-1 bg-[#020617]/50 border border-slate-800/80 rounded-xl p-6 flex flex-col items-center justify-center shadow-lg backdrop-blur-md relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-cyan-500/50 to-transparent"></div>
        
        <div className="mb-6 w-full max-w-[800px] flex justify-between items-end relative z-10">
          <div>
            <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
              <Crosshair className="w-5 h-5 text-cyan-400" />
              Zone Calibration
            </h2>
            <p className="text-xs text-slate-400 font-mono mt-1 tracking-wider uppercase">Define Spatial Boundaries</p>
          </div>
          <div className="flex gap-3 items-center">
            <button 
              onClick={captureFrame}
              className="text-xs font-bold tracking-wider text-cyan-400 hover:text-cyan-300 flex items-center gap-1.5 transition-colors border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 rounded-md hover:bg-cyan-500/20"
            >
              <Camera className="w-3.5 h-3.5" /> REFRESH FRAME
            </button>
            <button 
              onClick={() => setCurrentPoints([])}
              className="text-xs font-bold tracking-wider text-slate-400 hover:text-red-400 flex items-center gap-1.5 transition-colors border border-slate-700 bg-slate-900/50 px-3 py-1.5 rounded-md hover:border-red-500/30 hover:bg-red-500/10"
            >
              <Trash2 className="w-3.5 h-3.5" /> CLEAR POINTS
            </button>
          </div>
        </div>
        
        <div className="relative w-full max-w-[800px] flex justify-center bg-black border border-slate-800 shadow-[0_0_30px_rgba(0,0,0,0.8)] rounded-lg overflow-hidden group">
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

      <div className="w-[400px] flex flex-col gap-6">
        <div className="bg-[#020617]/50 border border-slate-800/80 rounded-xl p-5 shadow-lg backdrop-blur-md relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1 h-full bg-cyan-500" />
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
                className="w-full bg-[#0f172a] border border-slate-700 rounded-lg p-2.5 text-slate-200 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 focus:outline-none transition-all shadow-inner font-mono text-sm"
                placeholder="e.g. SECTOR_7G"
              />
            </div>
            
            <div>
              <label className="block text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mb-1.5">Rule Class</label>
              <select 
                value={activeZoneType || 'restricted'}
                onChange={e => setActiveZoneType(e.target.value)}
                className="w-full bg-[#0f172a] border border-slate-700 rounded-lg p-2.5 text-slate-200 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 focus:outline-none transition-all shadow-inner font-mono text-sm tracking-wide"
              >
                <option value="restricted">CRITICAL (BREACH)</option>
                <option value="loitering">WARNING (LOITERING)</option>
                <option value="abandoned_object">ALERT (ABANDONED)</option>
              </select>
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
            
            <button 
              onClick={saveZone}
              className="w-full bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg p-3 flex items-center justify-center gap-2 transition-all font-bold text-sm tracking-wider shadow-[0_0_15px_rgba(6,182,212,0.3)] mt-2"
            >
              <Save className="w-4 h-4" />
              COMMIT PARAMETERS
            </button>
          </div>
        </div>

        <div className="bg-[#020617]/50 border border-slate-800/80 rounded-xl p-5 shadow-lg backdrop-blur-md flex-1 overflow-y-auto custom-scrollbar flex flex-col min-h-0">
          <h3 className="font-bold mb-4 text-slate-100 flex items-center justify-between">
            <span>Active Protocols</span>
            <span className="text-[10px] font-mono bg-slate-800 text-cyan-400 px-2 py-0.5 rounded-full">{zones.length} LOADED</span>
          </h3>
          
          <div className="space-y-3 flex-1 overflow-y-auto pr-1">
            {zones.length === 0 ? (
              <div className="text-slate-500 text-xs font-mono uppercase tracking-widest text-center py-8">No protocols active</div>
            ) : (
              zones.map((zone, idx) => (
                <div key={idx} className="bg-[#0f172a]/80 border border-slate-700 rounded-lg p-3.5 flex justify-between items-center group hover:border-cyan-500/50 transition-colors relative overflow-hidden">
                  <div className={`absolute left-0 top-0 bottom-0 w-1 ${
                    zone.type === 'restricted' ? 'bg-red-500' : 
                    zone.type === 'loitering' ? 'bg-amber-500' : 'bg-yellow-500'
                  }`} />
                  <div className="pl-2">
                    <div className="font-bold text-sm text-slate-200 uppercase tracking-wide">{zone.name}</div>
                    <div className="text-[10px] text-slate-500 mt-1 font-mono uppercase tracking-[0.15em] flex items-center gap-2">
                      <span className={
                        zone.type === 'restricted' ? 'text-red-400' : 
                        zone.type === 'loitering' ? 'text-amber-400' : 'text-yellow-400'
                      }>{zone.type.replace('_', ' ')}</span>
                      {zone.type !== 'restricted' && (
                        <span className="text-slate-600">| THRESHOLD: {zone.threshold}s</span>
                      )}
                    </div>
                  </div>
                  <button 
                    onClick={() => deleteZone(idx)}
                    className="text-slate-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all bg-slate-900 p-2 rounded-md border border-slate-800 hover:border-red-500/30"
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
