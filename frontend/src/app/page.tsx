'use client'

import { useEffect, useState, useRef, FormEvent } from 'react'
import { AlertTriangle, Info, Clock, AlertOctagon, Settings, Video, Plug, Camera, Film, Shield, ScanLine, Maximize, Activity, Minimize } from 'lucide-react'
import { toast } from 'sonner'

type Alert = {
  id: number
  type: string
  zone: string
  track_id: number
  timestamp: number
  snapshot_url: string
}

export default function Home() {
  const [alerts, setAlerts] = useState<Alert[]>([])
  const ws = useRef<WebSocket | null>(null)
  const [streamSrc, setStreamSrc] = useState('http://localhost:8000/stream')
  const [currentSource, setCurrentSource] = useState('0')
  const [showSettings, setShowSettings] = useState(false)
  const [newSource, setNewSource] = useState('0')
  const [sourceType, setSourceType] = useState('webcam') // webcam, rtsp, file
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [isUpdatingSource, setIsUpdatingSource] = useState(false)
  const videoContainerRef = useRef<HTMLDivElement>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      videoContainerRef.current?.requestFullscreen().catch((err) => {
        toast.error(`Error attempting to enable fullscreen: ${err.message}`)
      })
    } else {
      document.exitFullscreen()
    }
  }

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement)
    }
    document.addEventListener('fullscreenchange', handleFullscreenChange)

    // Add cache-busting timestamp on client-side to avoid SSR hydration mismatch
    setStreamSrc(`http://localhost:8000/stream?t=${Date.now()}`)

    // Fetch initial source
    fetch('http://localhost:8000/source')
      .then(res => res.json())
      .then(data => setCurrentSource(String(data.path ?? '0')))
      .catch(() => {})

    // Connect to WebSocket with auto-reconnection
    let reconnectTimeout: NodeJS.Timeout
    let reconnectDelay = 1000
    let shouldReconnect = true

    const connectWs = () => {
      const socket = new WebSocket('ws://localhost:8000/ws/alerts')
      ws.current = socket

      socket.onopen = () => {
        reconnectDelay = 1000 // Reset delay on successful connection
      }

      socket.onmessage = (event) => {
        const alert: Alert = JSON.parse(event.data)
        setAlerts((prev) => [alert, ...prev].slice(0, 50))
      }

      socket.onclose = () => {
        if (shouldReconnect) {
          reconnectTimeout = setTimeout(() => {
            connectWs()
            reconnectDelay = Math.min(reconnectDelay * 1.5, 10000) // Cap at 10s
          }, reconnectDelay)
        }
      }

      socket.onerror = () => {
        socket.close() // Will trigger onclose → reconnect
      }
    }

    connectWs()

    // Fetch initial source
    fetch('http://localhost:8000/source')
      .then(res => res.json())
      .then(data => {
        if (data.path) setCurrentSource(String(data.path))
      })
      .catch(err => console.error("Failed to fetch initial source:", err))

    return () => {
      shouldReconnect = false
      clearTimeout(reconnectTimeout)
      ws.current?.close()
      setStreamSrc('')
      document.removeEventListener('fullscreenchange', handleFullscreenChange)
    }
  }, [])

  const getAlertStyle = (type: string) => {
    switch(type) {
      case 'restricted_breach': return { icon: <AlertOctagon className="text-red-500 w-4 h-4" />, border: 'border-red-500/30', bg: 'bg-red-500/5', shadow: 'shadow-[inset_4px_0_0_rgba(239,68,68,1)]' }
      case 'loitering': return { icon: <Clock className="text-amber-500 w-4 h-4" />, border: 'border-amber-500/30', bg: 'bg-amber-500/5', shadow: 'shadow-[inset_4px_0_0_rgba(245,158,11,1)]' }
      case 'abandoned_object': return { icon: <AlertTriangle className="text-yellow-500 w-4 h-4" />, border: 'border-yellow-500/30', bg: 'bg-yellow-500/5', shadow: 'shadow-[inset_4px_0_0_rgba(234,179,8,1)]' }
      default: return { icon: <Info className="text-cyan-500 w-4 h-4" />, border: 'border-cyan-500/30', bg: 'bg-cyan-500/5', shadow: 'shadow-[inset_4px_0_0_rgba(6,182,212,1)]' }
    }
  }

  const handleOpenSettings = () => {
    let type = 'webcam'
    let sourceStr = currentSource

    if (currentSource.startsWith('rtsp://') || currentSource.startsWith('http://')) {
      type = 'rtsp'
    } else if (currentSource !== '0' && currentSource !== '1' && currentSource.includes('.')) {
      type = 'file'
    } else {
      type = 'webcam'
    }

    setSourceType(type)
    setNewSource(sourceStr)
    setSelectedFile(null)
    setShowSettings(true)
  }

  const handleUpdateSource = async (e: FormEvent) => {
    e.preventDefault()
    setIsUpdatingSource(true)
    try {
      let res;
      if (sourceType === 'file' && selectedFile) {
        const formData = new FormData();
        formData.append('file', selectedFile);
        res = await fetch('http://localhost:8000/upload-video', {
          method: 'POST',
          body: formData
        })
      } else {
        res = await fetch('http://localhost:8000/source', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ path: newSource })
        })
      }
      
      const data = await res.json()
      if (data.status === 'success') {
        setCurrentSource(String(data.source ?? '0'))
        // Refresh the video stream completely
        setStreamSrc('')
        setTimeout(() => setStreamSrc(`http://localhost:8000/stream?t=${Date.now()}`), 500)
        setShowSettings(false)
        setAlerts([]) // Clear alerts for new feed
        toast.success("Video source updated successfully")
      } else {
        toast.error("Failed to change source: " + data.message)
      }
    } catch {
      toast.error("Network error changing source.")
    }
    setIsUpdatingSource(false)
  }

  return (
    <div className="relative z-10 flex h-full min-h-0 gap-6 flex-col xl:flex-row pb-6">
      {/* Main Video Area */}
      <div className="flex-1 flex flex-col gap-4 min-w-0">
        <div className="app-panel p-5 flex justify-between items-end">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-cyan-500/10 border border-cyan-500/20 rounded-lg">
              <ScanLine className="w-6 h-6 text-cyan-400" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-slate-100 tracking-tight flex items-center gap-2">
                Live Intelligence View
                <span className="flex h-2 w-2 relative ml-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-cyan-500"></span>
                </span>
              </h2>
              <div className="text-xs text-slate-400 font-mono mt-1 tracking-wider uppercase">Active Surveillance Grid</div>
            </div>
          </div>
          <button 
            onClick={handleOpenSettings}
            className="app-button-muted group"
          >
            <Settings className="w-4 h-4 group-hover:text-cyan-400 group-hover:rotate-90 transition-all duration-300" />
            <span className="text-sm font-semibold tracking-wide">Configure Feed</span>
          </button>
        </div>

        <div ref={videoContainerRef} className="app-panel-strong flex-1 overflow-hidden relative flex flex-col group min-h-0">
          {/* Overlay Status Bar */}
          <div className="absolute top-0 left-0 right-0 p-4 bg-gradient-to-b from-[#020617]/90 to-transparent z-10 flex justify-between items-start pointer-events-none">
            <div className={`flex gap-3 ${isFullscreen ? 'hidden' : ''}`}>
              <div className="flex items-center gap-2 bg-[#020617]/80 backdrop-blur-md px-3 py-1.5 rounded-md border border-red-500/30 shadow-[0_0_10px_rgba(239,68,68,0.2)]">
                <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.8)]" />
                <span className="text-[10px] font-bold text-red-400 tracking-[0.2em] uppercase">Rec</span>
              </div>
              <div className="flex items-center gap-2 bg-[#020617]/80 backdrop-blur-md px-3 py-1.5 rounded-md border border-slate-700/80 font-mono text-[10px] text-cyan-400 tracking-wider">
                <Plug className="w-3.5 h-3.5 text-cyan-500" />
                SRC: {currentSource === '0' ? 'DEV_00' : currentSource.split('/').pop()?.substring(0, 15)}
              </div>
            </div>
            <div className="flex gap-3 ml-auto">
              <div className={`bg-[#020617]/80 backdrop-blur-md border border-cyan-500/30 px-3 py-1.5 rounded-md flex items-center gap-2 ${isFullscreen ? 'hidden' : ''}`}>
                <Activity className="w-3.5 h-3.5 text-cyan-400" />
                <span className="text-cyan-300 text-[10px] font-bold tracking-[0.2em] uppercase">Engine: YOLOv8 + ByteTrack</span>
              </div>
              <button 
                onClick={toggleFullscreen}
                className="bg-[#020617]/80 backdrop-blur-md border border-slate-700/80 px-2 py-1.5 rounded-md hover:bg-slate-800 transition-colors pointer-events-auto cursor-pointer"
                title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
              >
                {isFullscreen ? <Minimize className="w-3.5 h-3.5 text-slate-400 hover:text-slate-200" /> : <Maximize className="w-3.5 h-3.5 text-slate-400 hover:text-slate-200" />}
              </button>
            </div>
          </div>

          <div className="flex-1 bg-black relative flex items-center justify-center min-h-0 overflow-hidden" style={{ backgroundImage: 'radial-gradient(circle at center, #0f172a 0%, #000000 100%)' }}>
            {isUpdatingSource ? (
              <div className="flex flex-col items-center gap-4">
                <div className="relative">
                  <div className="w-16 h-16 border-4 border-slate-800 rounded-full" />
                  <div className="absolute top-0 left-0 w-16 h-16 border-4 border-cyan-500 rounded-full animate-spin border-t-transparent" />
                  <Shield className="w-6 h-6 text-cyan-500 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
                </div>
                <div className="text-cyan-400 font-mono text-xs tracking-widest uppercase animate-pulse">Establishing Connection...</div>
              </div>
            ) : streamSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img 
                src={streamSrc} 
                alt="Live Stream" 
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="flex flex-col items-center gap-4 opacity-50">
                <Video className="w-12 h-12 text-slate-500" />
                <div className="text-slate-500 font-mono text-xs tracking-[0.3em] uppercase">Signal Lost</div>
              </div>
            )}
            

          </div>
        </div>
      </div>

      {/* Sidebar Alerts */}
      <div className="w-96 flex flex-col gap-4 h-full shrink-0">
        <div className="app-panel p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-red-500/10 rounded-lg border border-red-500/20 shadow-[0_0_10px_rgba(239,68,68,0.1)]">
              <AlertTriangle className="w-5 h-5 text-red-500 animate-pulse" />
            </div>
            <div>
              <h3 className="font-bold text-slate-100 tracking-wide text-lg">Threat Log</h3>
              <div className="text-[10px] text-slate-400 font-mono tracking-widest uppercase">Real-time alerts</div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-2xl font-black text-slate-100 font-mono leading-none">{alerts.length}</div>
            <div className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mt-1">Today</div>
          </div>
        </div>

        <div className="app-panel-strong flex-1 overflow-hidden flex flex-col relative">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-red-500 via-amber-500 to-cyan-500 z-10" />
          
          <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar relative z-0">
            {alerts.length === 0 ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-500 gap-4">
                <div className="w-16 h-16 rounded-full border border-slate-800 flex items-center justify-center bg-slate-900/50">
                  <Shield className="w-8 h-8 text-slate-600" />
                </div>
                <div className="text-xs font-mono tracking-[0.2em] uppercase">All Systems Secure</div>
              </div>
            ) : (
              alerts.map((a) => {
                const style = getAlertStyle(a.type)
                return (
                  <div key={`${a.id}-${a.timestamp}`} className={`border ${style.border} ${style.bg} ${style.shadow} rounded-lg p-3.5 transition-all animate-in fade-in slide-in-from-right-4 backdrop-blur-sm group relative overflow-hidden`}>
                    <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-white/20 to-transparent" />
                    <div className="flex gap-3 relative z-10">
                      <div className="mt-0.5">{style.icon}</div>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-start">
                          <div className="font-bold text-slate-200 tracking-wide text-sm">{a.type.split('_').map(w => w.toUpperCase()).join(' ')}</div>
                          <div className="text-[10px] text-slate-400 font-mono bg-slate-950/50 px-1.5 py-0.5 rounded border border-slate-800">
                            {new Date(a.timestamp * 1000).toLocaleTimeString([], { hour12: false, hour: '2-digit', minute:'2-digit', second:'2-digit' })}
                          </div>
                        </div>
                        <div className="text-slate-400 text-xs mt-2 flex items-center justify-between">
                          <span className="truncate pr-2 font-medium">Zone: <span className="text-slate-200">{a.zone}</span></span>
                          <span className="bg-slate-950/80 px-2 py-0.5 rounded border border-slate-800 text-slate-400 font-mono text-[10px] tracking-wider uppercase">TRK-{String(a.track_id).padStart(4, '0')}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      </div>

      {/* Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 bg-[#020617]/80 backdrop-blur-md z-50 flex items-center justify-center animate-in fade-in duration-200">
          <div className="bg-[#0f172a] border border-slate-700 p-8 rounded-2xl max-w-lg w-full shadow-[0_0_50px_rgba(0,0,0,0.5)] relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1 bg-cyan-500" />
            
            <div className="flex items-center gap-3 mb-6">
              <Settings className="w-6 h-6 text-cyan-400" />
              <h3 className="text-xl font-bold text-slate-100 tracking-wide">Configure Stream Source</h3>
            </div>
            
            <form onSubmit={handleUpdateSource} className="space-y-6">
              <div className="space-y-3">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">Source Type</label>
                <div className="grid grid-cols-3 gap-3">
                  <button type="button" onClick={() => { setSourceType('webcam'); setNewSource('0') }} className={`cursor-pointer flex flex-col items-center justify-center gap-2 p-4 rounded-xl border transition-all ${sourceType === 'webcam' ? 'border-cyan-500 bg-cyan-500/10 text-cyan-400 shadow-[inset_0_0_15px_rgba(6,182,212,0.15)] scale-105' : 'border-slate-800 bg-slate-900/50 hover:border-slate-700 hover:bg-slate-800/80 text-slate-500 hover:text-slate-200'}`}>
                    <Camera className="w-6 h-6" />
                    <span className="text-[11px] font-bold uppercase tracking-wider">Device</span>
                  </button>
                  <button type="button" onClick={() => { setSourceType('rtsp'); setNewSource('rtsp://') }} className={`cursor-pointer flex flex-col items-center justify-center gap-2 p-4 rounded-xl border transition-all ${sourceType === 'rtsp' ? 'border-cyan-500 bg-cyan-500/10 text-cyan-400 shadow-[inset_0_0_15px_rgba(6,182,212,0.15)] scale-105' : 'border-slate-800 bg-slate-900/50 hover:border-slate-700 hover:bg-slate-800/80 text-slate-500 hover:text-slate-200'}`}>
                    <Video className="w-6 h-6" />
                    <span className="text-[11px] font-bold uppercase tracking-wider">RTSP/IP</span>
                  </button>
                  <button type="button" onClick={() => { setSourceType('file'); setNewSource(''); setSelectedFile(null) }} className={`cursor-pointer flex flex-col items-center justify-center gap-2 p-4 rounded-xl border transition-all ${sourceType === 'file' ? 'border-cyan-500 bg-cyan-500/10 text-cyan-400 shadow-[inset_0_0_15px_rgba(6,182,212,0.15)] scale-105' : 'border-slate-800 bg-slate-900/50 hover:border-slate-700 hover:bg-slate-800/80 text-slate-500 hover:text-slate-200'}`}>
                    <Film className="w-6 h-6" />
                    <span className="text-[11px] font-bold uppercase tracking-wider">Upload</span>
                  </button>
                </div>
              </div>

              <div className="space-y-3 bg-slate-900/50 p-4 rounded-xl border border-slate-800">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
                  <Plug className="w-3 h-3 text-cyan-500" />
                  {sourceType === 'webcam' ? 'Hardware Index' : sourceType === 'rtsp' ? 'Stream URI' : 'Video File Selection'}
                </label>
                {sourceType === 'file' ? (
                  <input 
                    key="file-input"
                    type="file"
                    accept="video/mp4,video/x-m4v,video/*"
                    onChange={e => setSelectedFile(e.target.files?.[0] || null)}
                    className="w-full bg-[#020617] border border-slate-700 rounded-lg p-2 text-slate-300 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 focus:outline-none transition-all text-sm file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-[11px] file:font-bold file:uppercase file:tracking-wider file:bg-slate-800 file:text-slate-300 hover:file:bg-slate-700 cursor-pointer"
                    required
                  />
                ) : (
                  <input 
                    key="text-input"
                    type="text"
                    value={newSource ?? ''}
                    onChange={e => setNewSource(e.target.value)}
                    className="w-full bg-[#020617] border border-slate-700 rounded-lg p-3 text-cyan-300 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 focus:outline-none transition-all font-mono text-sm shadow-inner"
                    placeholder={sourceType === 'rtsp' ? 'rtsp://user:pass@ip:port/stream' : 'e.g. 0 or 1'}
                    required
                  />
                )}
              </div>

              <div className="flex gap-3 pt-4">
                <button 
                  type="button" 
                  onClick={() => setShowSettings(false)}
                  className="flex-1 bg-slate-900 border border-slate-700 hover:bg-slate-800 hover:border-slate-600 text-slate-300 py-3 rounded-lg font-bold text-sm tracking-wide transition-colors"
                >
                  CANCEL
                </button>
                <button 
                  type="submit"
                  disabled={isUpdatingSource}
                  className="flex-1 bg-cyan-600 hover:bg-cyan-500 text-white py-3 rounded-lg font-bold text-sm tracking-wide transition-all shadow-[0_0_15px_rgba(6,182,212,0.4)] disabled:opacity-50 disabled:shadow-none"
                >
                  {isUpdatingSource ? 'INITIALIZING...' : 'INITIALIZE FEED'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
