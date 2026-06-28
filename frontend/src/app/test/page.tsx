'use client'

import { useRef, useEffect, useState } from 'react'

export default function TestFeed() {
  const rawRef = useRef<HTMLImageElement>(null)
  const processedRef = useRef<HTMLImageElement>(null)
  const [rawSize, setRawSize] = useState('')
  const [processedSize, setProcessedSize] = useState('')
  const streamUrl = 'http://localhost:8000/stream'
  const rawUrl = 'http://localhost:8000/raw-stream'

  useEffect(() => {
    const interval = setInterval(() => {
      if (rawRef.current && rawRef.current.naturalWidth) {
        setRawSize(`${rawRef.current.naturalWidth} × ${rawRef.current.naturalHeight}`)
      }
      if (processedRef.current && processedRef.current.naturalWidth) {
        setProcessedSize(`${processedRef.current.naturalWidth} × ${processedRef.current.naturalHeight}`)
      }
    }, 1000)
    return () => clearInterval(interval)
  }, [])

  return (
    <div className="h-full overflow-auto custom-scrollbar app-page">
      <div className="app-panel p-6">
        <h2 className="text-xl font-semibold text-slate-100 mb-2 tracking-tight">Feed Diagnostic Test</h2>
        <p className="text-slate-400 text-sm mb-5">
          Both images have ZERO CSS sizing. They render at exact native backend resolution.
        </p>

        <div className="flex gap-6 flex-wrap">
          <div>
            <h3 className="text-emerald-400 font-medium mb-1">
              Raw Camera (no YOLO) — <code className="text-xs bg-gray-800 px-2 py-0.5 rounded">/raw-stream</code>
            </h3>
            <p className="text-yellow-400 text-sm mb-2">
              Native Size: <strong>{rawSize || 'loading...'}</strong>
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {rawUrl && <img ref={rawRef} src={rawUrl} alt="Raw" />}
          </div>

          <div>
            <h3 className="text-blue-400 font-medium mb-1">
              Processed (YOLO + Annotator) — <code className="text-xs bg-gray-800 px-2 py-0.5 rounded">/stream</code>
            </h3>
            <p className="text-yellow-400 text-sm mb-2">
              Native Size: <strong>{processedSize || 'loading...'}</strong>
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {streamUrl && <img ref={processedRef} src={streamUrl} alt="Processed" />}
          </div>
        </div>
      </div>
    </div>
  )
}
