'use client'

import { useState, useRef, useEffect } from 'react'
import { Plus, Trash2, Save, Camera } from 'lucide-react'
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
      ctx.fillStyle = '#111827' // gray-900
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }
    
    // Grid lines for reference
    ctx.strokeStyle = '#1F2937' // gray-800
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
      drawPolygon(ctx, zone.polygon, zone.type === 'restricted' ? '#ef4444' : '#f59e0b', zone.name)
    })

    // Draw current points
    if (currentPoints.length > 0) {
      drawPolygon(ctx, currentPoints, '#3b82f6', '', false)
      // Draw handles
      currentPoints.forEach(p => {
        ctx.fillStyle = '#60a5fa'
        ctx.beginPath()
        ctx.arc(p[0], p[1], 4, 0, Math.PI * 2)
        ctx.fill()
      })
    }
  }

  const drawPolygon = (ctx: CanvasRenderingContext2D, points: Point[], color: string, label: string, closed: boolean = true) => {
    if (points.length === 0) return
    
    ctx.fillStyle = color + '33' // 20% opacity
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
      ctx.font = '14px Arial'
      ctx.fillText(label, points[0][0], points[0][1] - 10)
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
    }).then(() => toast.success("Zone saved successfully"))
      .catch(err => {
        console.error("Failed to save zones", err)
        toast.error("Failed to save zone to server")
      })
  }

  const deleteZone = (index: number) => {
    const updatedZones = zones.filter((_, i) => i !== index)
    setZones(updatedZones)
    fetch('http://localhost:8000/zones', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedZones)
    }).then(() => toast.success("Zone deleted"))
  }

  return (
    <div className="flex gap-6 h-[calc(100vh-6rem)]">
      <div className="flex-1 bg-gray-900 border border-gray-800 rounded-lg p-6 flex flex-col items-center justify-center">
        <div className="mb-4 w-full max-w-[800px] flex justify-between items-center">
          <h2 className="font-semibold text-gray-200">Draw Polygon</h2>
          <div className="flex gap-4 items-center">
            <button 
              onClick={captureFrame}
              className="text-sm text-blue-400 hover:text-blue-300 flex items-center gap-1 transition-colors"
            >
              <Camera className="w-4 h-4" /> Refresh Frame
            </button>
            <button 
              onClick={() => setCurrentPoints([])}
              className="text-sm text-gray-400 hover:text-white transition-colors"
            >
              Clear current
            </button>
          </div>
        </div>
        
        <div className="relative w-full max-w-[800px] flex justify-center bg-black border border-gray-700 shadow-inner rounded overflow-hidden">
          <canvas
            ref={canvasRef}
            width={bgWidth}
            height={bgHeight}
            onClick={handleCanvasClick}
            className="cursor-crosshair w-full h-auto object-contain"
          />
        </div>
        <div className="mt-4 text-sm text-gray-500 w-full max-w-[800px] text-center">
          Click on the canvas to draw points. Connect at least 3 points to form a polygon.
        </div>
      </div>

      <div className="w-96 flex flex-col gap-4">
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-4 shadow-lg">
          <h3 className="font-semibold mb-4 text-gray-200">New Zone Details</h3>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1">Zone Name</label>
              <input 
                type="text" 
                value={zoneName || ''}
                onChange={e => setZoneName(e.target.value)}
                className="w-full bg-gray-950 border border-gray-800 rounded p-2 text-white focus:border-blue-500 focus:outline-none"
                placeholder="e.g. Server Room Door"
              />
            </div>
            
            <div>
              <label className="block text-sm text-gray-400 mb-1">Rule Type</label>
              <select 
                value={activeZoneType || 'restricted'}
                onChange={e => setActiveZoneType(e.target.value)}
                className="w-full bg-gray-950 border border-gray-800 rounded p-2 text-white focus:border-blue-500 focus:outline-none"
              >
                <option value="restricted">Restricted Area (Breach)</option>
                <option value="loitering">Loitering</option>
                <option value="abandoned_object">Abandoned Object</option>
              </select>
            </div>
            
            {activeZoneType !== 'restricted' && (
              <div>
                <label className="block text-sm text-gray-400 mb-1">Threshold (seconds)</label>
                <input 
                  type="number" 
                  value={Number.isNaN(threshold) ? '' : threshold}
                  onChange={e => setThreshold(parseInt(e.target.value))}
                  className="w-full bg-gray-950 border border-gray-800 rounded p-2 text-white focus:border-blue-500 focus:outline-none"
                />
              </div>
            )}
            
            <button 
              onClick={saveZone}
              className="w-full bg-blue-600 hover:bg-blue-500 text-white rounded p-2 flex items-center justify-center gap-2 transition-colors font-medium"
            >
              <Save className="w-4 h-4" />
              Save Zone
            </button>
          </div>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-lg p-4 shadow-lg flex-1 overflow-y-auto custom-scrollbar">
          <h3 className="font-semibold mb-4 text-gray-200">Configured Zones</h3>
          
          <div className="space-y-3">
            {zones.length === 0 ? (
              <div className="text-gray-500 text-sm">No zones configured</div>
            ) : (
              zones.map((zone, idx) => (
                <div key={idx} className="bg-gray-950 border border-gray-800 rounded p-3 flex justify-between items-center group">
                  <div>
                    <div className="font-medium text-sm text-gray-200">{zone.name}</div>
                    <div className="text-xs text-gray-500 mt-1 capitalize">{zone.type.replace('_', ' ')}</div>
                  </div>
                  <button 
                    onClick={() => deleteZone(idx)}
                    className="text-gray-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all"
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
