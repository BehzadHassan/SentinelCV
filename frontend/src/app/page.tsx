'use client'

import { useEffect, useState, useRef, FormEvent } from 'react'
import { AlertTriangle, Info, Clock, AlertOctagon, Settings, Video, Plug, Camera, Film, Shield } from 'lucide-react'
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
  const [streamSrc, setStreamSrc] = useState('')
  const [currentSource, setCurrentSource] = useState('0')
  const [showSettings, setShowSettings] = useState(false)
  const [newSource, setNewSource] = useState('0')
  const [sourceType, setSourceType] = useState('webcam') // webcam, rtsp, file
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [isUpdatingSource, setIsUpdatingSource] = useState(false)

  useEffect(() => {
    // Fetch initial source
    fetch('http://localhost:8000/source')
      .then(res => res.json())
      .then(data => setCurrentSource(String(data.path ?? '0')))
      .catch(() => {})

    setStreamSrc(`http://localhost:8000/stream?t=${Date.now()}`)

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

    return () => {
      shouldReconnect = false
      clearTimeout(reconnectTimeout)
      ws.current?.close()
      setStreamSrc('')
    }
  }, [])

  const getAlertIcon = (type: string) => {
    switch(type) {
      case 'restricted_breach': return <AlertOctagon className="text-red-500 w-5 h-5" />
      case 'loitering': return <Clock className="text-orange-500 w-5 h-5" />
      case 'abandoned_object': return <AlertTriangle className="text-yellow-500 w-5 h-5" />
      default: return <Info className="text-blue-500 w-5 h-5" />
    }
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
    } catch (err) {
      toast.error("Network error changing source.")
    }
    setIsUpdatingSource(false)
  }

  return (
    <div className="flex gap-6 h-full pb-6">
      {/* Main Video Area */}
      <div className="flex-1 flex flex-col gap-4 min-w-0">
        <div className="flex justify-between items-end">
          <div>
            <h2 className="text-2xl font-bold text-gray-100 tracking-tight">Live Intelligence View</h2>
            <p className="text-sm text-gray-400 mt-1">Real-time threat detection and tracking.</p>
          </div>
          <button 
            onClick={() => setShowSettings(true)}
            className="flex items-center gap-2 bg-gray-900 border border-gray-700 hover:border-gray-500 hover:bg-gray-800 text-gray-300 px-4 py-2 rounded-lg transition-all shadow-sm"
          >
            <Settings className="w-4 h-4" />
            <span className="text-sm font-medium">Configure Feed</span>
          </button>
        </div>

        <div className="flex-1 bg-gray-900 border border-gray-800/80 rounded-xl overflow-hidden shadow-2xl relative flex flex-col group min-h-0">
          {/* Overlay Status Bar */}
          <div className="absolute top-0 left-0 right-0 p-4 bg-gradient-to-b from-black/80 to-transparent z-10 flex justify-between items-start pointer-events-none transition-opacity duration-300">
            <div className="flex gap-3">
              <div className="flex items-center gap-2 bg-black/50 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
                </span>
                <span className="text-xs font-semibold text-white tracking-wider uppercase">Live</span>
              </div>
              <div className="flex items-center gap-2 bg-black/50 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10">
                <Plug className="w-3.5 h-3.5 text-gray-300" />
                <span className="text-xs font-medium text-gray-200 font-mono truncate max-w-[200px]">
                  SRC: {currentSource === '0' ? 'Webcam (0)' : currentSource.split('/').pop()}
                </span>
              </div>
            </div>
            <div className="bg-blue-500/20 backdrop-blur-md border border-blue-500/30 px-3 py-1.5 rounded-full text-blue-300 text-xs font-semibold tracking-wide">
              YOLOv8 + ByteTrack
            </div>
          </div>

          <div className="flex-1 bg-black relative flex items-center justify-center min-h-0 overflow-hidden">
            {isUpdatingSource ? (
              <div className="flex flex-col items-center gap-4 animate-pulse">
                <div className="w-12 h-12 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
                <div className="text-blue-400 font-medium tracking-wide">Connecting to Source...</div>
              </div>
            ) : streamSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img 
                src={streamSrc} 
                alt="Live Stream" 
                style={{ maxWidth: '100%', maxHeight: '100%', width: 'auto', height: 'auto', display: 'block' }}
              />
            ) : (
              <div className="text-gray-600 font-medium tracking-widest uppercase">Stream Offline</div>
            )}
            
            {/* Minimalist reticle overlay */}
            <div className="absolute inset-0 pointer-events-none opacity-20">
              <div className="absolute top-1/2 left-0 right-0 h-px bg-blue-500/50" />
              <div className="absolute left-1/2 top-0 bottom-0 w-px bg-blue-500/50" />
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 border border-blue-500/50 rounded-full" />
            </div>
          </div>
        </div>
      </div>

      {/* Sidebar Alerts */}
      <div className="w-96 flex flex-col gap-4 mt-12">
        <div className="flex items-center gap-3 mb-1 px-1">
          <div className="p-1.5 bg-red-500/10 rounded-md border border-red-500/20">
            <AlertTriangle className="w-4 h-4 text-red-500" />
          </div>
          <h3 className="font-semibold text-gray-200 tracking-wide">Threat Log</h3>
          <div className="ml-auto text-xs font-medium bg-gray-800 text-gray-400 px-2.5 py-1 rounded-full">
            {alerts.length} Today
          </div>
        </div>

        <div className="flex-1 bg-gray-900/50 backdrop-blur-xl border border-gray-800/80 rounded-xl overflow-hidden flex flex-col shadow-2xl">
          <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar relative">
            {alerts.length === 0 ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-500 gap-3">
                <Shield className="w-10 h-10 opacity-20" />
                <div className="text-sm tracking-wide">Secure — No threats detected.</div>
              </div>
            ) : (
              alerts.map((a) => (
                <div key={`${a.id}-${a.timestamp}`} className="bg-gray-950/80 border border-gray-800/80 hover:border-gray-600 rounded-lg p-3.5 transition-all animate-in fade-in slide-in-from-right-4 shadow-sm group">
                  <div className="flex gap-3.5">
                    <div className="mt-0.5">{getAlertIcon(a.type)}</div>
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-start">
                        <div className="font-medium capitalize text-gray-200 tracking-wide">{a.type.replace('_', ' ')}</div>
                        <div className="text-[10px] text-gray-500 font-mono mt-1">
                          {new Date(a.timestamp * 1000).toLocaleTimeString()}
                        </div>
                      </div>
                      <div className="text-gray-400 text-xs mt-1.5 flex items-center justify-between">
                        <span className="truncate pr-2">Zone: <span className="text-gray-300">{a.zone}</span></span>
                        <span className="bg-gray-800 px-2 py-0.5 rounded text-gray-400 font-mono text-[10px]">ID:{a.track_id}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-in fade-in duration-200">
          <div className="bg-gray-900 border border-gray-700 p-6 rounded-2xl max-w-md w-full shadow-2xl">
            <h3 className="text-xl font-bold text-white mb-6">Configure Video Source</h3>
            
            <form onSubmit={handleUpdateSource} className="space-y-6">
              <div className="space-y-3">
                <label className="text-sm font-medium text-gray-300">Source Type</label>
                <div className="grid grid-cols-3 gap-3">
                  <button type="button" onClick={() => { setSourceType('webcam'); setNewSource('0') }} className={`flex flex-col items-center gap-2 p-3 rounded-xl border transition-all ${sourceType === 'webcam' ? 'border-blue-500 bg-blue-500/10 text-blue-400' : 'border-gray-700 hover:border-gray-600 text-gray-400'}`}>
                    <Camera className="w-6 h-6" />
                    <span className="text-xs font-medium">Webcam</span>
                  </button>
                  <button type="button" onClick={() => { setSourceType('rtsp'); setNewSource('rtsp://') }} className={`flex flex-col items-center gap-2 p-3 rounded-xl border transition-all ${sourceType === 'rtsp' ? 'border-blue-500 bg-blue-500/10 text-blue-400' : 'border-gray-700 hover:border-gray-600 text-gray-400'}`}>
                    <Video className="w-6 h-6" />
                    <span className="text-xs font-medium">RTSP Feed</span>
                  </button>
                  <button type="button" onClick={() => { setSourceType('file'); setNewSource(''); setSelectedFile(null) }} className={`flex flex-col items-center gap-2 p-3 rounded-xl border transition-all ${sourceType === 'file' ? 'border-blue-500 bg-blue-500/10 text-blue-400' : 'border-gray-700 hover:border-gray-600 text-gray-400'}`}>
                    <Film className="w-6 h-6" />
                    <span className="text-xs font-medium">Upload File</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-300">
                  {sourceType === 'webcam' ? 'Device Index' : sourceType === 'rtsp' ? 'RTSP URL' : 'Upload Video File'}
                </label>
                {sourceType === 'file' ? (
                  <input 
                    key="file-input"
                    type="file"
                    accept="video/mp4,video/x-m4v,video/*"
                    onChange={e => setSelectedFile(e.target.files?.[0] || null)}
                    className="w-full bg-gray-950 border border-gray-700 rounded-lg p-2 text-gray-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none transition-all text-sm file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-blue-500/10 file:text-blue-400 hover:file:bg-blue-500/20"
                    required
                  />
                ) : (
                  <input 
                    key="text-input"
                    type="text"
                    value={newSource ?? ''}
                    onChange={e => setNewSource(e.target.value)}
                    className="w-full bg-gray-950 border border-gray-700 rounded-lg p-3 text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none transition-all font-mono text-sm"
                    placeholder={sourceType === 'rtsp' ? 'rtsp://user:pass@ip/stream' : 'Device Index (e.g., 0)'}
                    required
                  />
                )}
              </div>

              <div className="flex gap-3 pt-2">
                <button 
                  type="button" 
                  onClick={() => setShowSettings(false)}
                  className="flex-1 bg-transparent border border-gray-600 hover:border-gray-500 text-gray-300 py-2.5 rounded-lg font-medium transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  disabled={isUpdatingSource}
                  className="flex-1 bg-blue-600 hover:bg-blue-500 text-white py-2.5 rounded-lg font-medium transition-colors disabled:opacity-50"
                >
                  {isUpdatingSource ? 'Connecting...' : 'Connect Source'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
