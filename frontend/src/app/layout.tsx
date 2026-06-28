'use client'

import { Inter } from 'next/font/google'
import './globals.css'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState, ReactNode } from 'react'
import { Activity, Shield, Camera, LayoutDashboard, History, Settings, Video, Wifi, WifiOff, Loader2, Monitor } from 'lucide-react'
import { Toaster } from 'sonner'

const inter = Inter({ subsets: ['latin'] })

function ServerStatus() {
  const [status, setStatus] = useState<'online' | 'offline' | 'connecting'>('connecting')
  const [latency, setLatency] = useState<number | null>(null)

  useEffect(() => {
    let interval: NodeJS.Timeout;
    
    const checkStatus = async () => {
      const start = performance.now()
      try {
        // Ping backend
        const res = await fetch('http://localhost:8000/stats', { 
          method: 'GET',
          headers: { 'Cache-Control': 'no-cache' }
        })
        if (res.ok) {
          setStatus('online')
          setLatency(Math.round(performance.now() - start))
        } else {
          setStatus('offline')
        }
      } catch (err) {
        setStatus('offline')
      }
    }

    checkStatus()
    interval = setInterval(checkStatus, 3000)
    
    return () => clearInterval(interval)
  }, [])

  return (
    <div className="p-4 border-t border-gray-800/60 bg-gray-900/30">
      <div className="flex flex-col gap-2 px-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Server Link</span>
          {status === 'online' ? (
            <Wifi className="w-4 h-4 text-emerald-500" />
          ) : status === 'offline' ? (
            <WifiOff className="w-4 h-4 text-red-500" />
          ) : (
            <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />
          )}
        </div>
        
        <div className="flex items-center gap-3 text-sm mt-1">
          {status === 'online' ? (
            <>
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="text-emerald-400 font-medium tracking-wide">Online</span>
              <span className="ml-auto text-xs font-mono text-emerald-500/70">{latency}ms</span>
            </>
          ) : status === 'offline' ? (
            <>
              <span className="relative flex h-2 w-2">
                <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
              </span>
              <span className="text-red-400 font-medium tracking-wide">Offline</span>
            </>
          ) : (
            <>
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
              </span>
              <span className="text-blue-400 font-medium tracking-wide">Searching...</span>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export default function RootLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname()

  const navItems = [
    { name: 'Live Monitor', path: '/', icon: <Video className="w-5 h-5" /> },
    { name: 'Zone Rules', path: '/zones', icon: <LayoutDashboard className="w-5 h-5" /> },
    { name: 'Alert History', path: '/alerts', icon: <History className="w-5 h-5" /> },
    { name: 'Analytics', path: '/analytics', icon: <Activity className="w-5 h-5" /> },
    { name: 'Test Feed', path: '/test', icon: <Monitor className="w-5 h-5" /> },
  ]

  return (
    <html lang="en" className="dark">
      <head>
        <title>SentinelCV Enterprise</title>
      </head>
      <body className={`${inter.className} bg-gray-950 text-white h-screen overflow-hidden flex antialiased selection:bg-blue-500/30`}>
        {/* Sidebar */}
        <aside className="w-64 bg-gray-900/50 border-r border-gray-800/60 backdrop-blur-xl flex flex-col fixed inset-y-0 z-50">
          <div className="p-6 flex items-center gap-3 border-b border-gray-800/60">
            <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg shadow-lg shadow-blue-500/20">
              <Shield className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-lg tracking-tight bg-gradient-to-r from-gray-100 to-gray-400 bg-clip-text text-transparent">
                SentinelCV
              </h1>
              <div className="text-[10px] uppercase tracking-widest text-blue-400 font-semibold mt-0.5">Enterprise</div>
            </div>
          </div>

          <div className="flex-1 py-6 px-4 flex flex-col gap-2">
            <div className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-2 px-2">Navigation</div>
            {navItems.map((item) => {
              const isActive = pathname === item.path
              return (
                <Link
                  key={item.path}
                  href={item.path}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 group ${
                    isActive 
                      ? 'bg-blue-500/10 text-blue-400 font-medium border border-blue-500/20' 
                      : 'text-gray-400 hover:bg-gray-800/50 hover:text-gray-200'
                  }`}
                >
                  <div className={`${isActive ? 'text-blue-400' : 'text-gray-500 group-hover:text-gray-300'} transition-colors`}>
                    {item.icon}
                  </div>
                  {item.name}
                </Link>
              )
            })}
          </div>
          
          <ServerStatus />
        </aside>

        {/* Main Content */}
        <main className="flex-1 ml-64 p-6 overflow-hidden relative h-screen flex flex-col">
          {/* Subtle background glow */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-3/4 h-[500px] bg-blue-500/5 blur-[120px] rounded-full pointer-events-none -z-10" />
          
          <div className="max-w-7xl mx-auto flex-1 flex flex-col min-h-0 w-full">
            {children}
          </div>
        </main>
        
        <Toaster theme="dark" position="top-right" />
      </body>
    </html>
  )
}
