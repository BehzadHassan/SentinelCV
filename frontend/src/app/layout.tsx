'use client'

import { Inter, JetBrains_Mono } from 'next/font/google'
import './globals.css'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState, ReactNode } from 'react'
import { Activity, Shield, LayoutDashboard, History, Video, Wifi, WifiOff, Loader2, Monitor } from 'lucide-react'
import { Toaster } from 'sonner'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono' })

function ServerStatus() {
  const [status, setStatus] = useState<'online' | 'offline' | 'connecting'>('connecting')
  const [latency, setLatency] = useState<number | null>(null)

  useEffect(() => {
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
      } catch {
        setStatus('offline')
      }
    }

    checkStatus()
    const interval: NodeJS.Timeout = setInterval(checkStatus, 3000)
    
    return () => clearInterval(interval)
  }, [])

  return (
    <div className="p-4 border-t border-slate-800/60 bg-slate-950/50">
      <div className="flex flex-col gap-2 px-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em]">System Link</span>
          {status === 'online' ? (
            <Wifi className="w-3.5 h-3.5 text-cyan-500" />
          ) : status === 'offline' ? (
            <WifiOff className="w-3.5 h-3.5 text-red-500" />
          ) : (
            <Loader2 className="w-3.5 h-3.5 text-blue-500 animate-spin" />
          )}
        </div>
        
        <div className="flex items-center gap-3 text-sm mt-1">
          {status === 'online' ? (
            <>
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-cyan-500 shadow-[0_0_8px_rgba(6,182,212,0.8)]"></span>
              </span>
              <span className="text-cyan-400 font-semibold tracking-wide text-xs">ONLINE</span>
              <span className="ml-auto text-xs font-mono text-cyan-500/70">{latency}ms</span>
            </>
          ) : status === 'offline' ? (
            <>
              <span className="relative flex h-2 w-2">
                <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]"></span>
              </span>
              <span className="text-red-400 font-semibold tracking-wide text-xs">OFFLINE</span>
            </>
          ) : (
            <>
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
              </span>
              <span className="text-blue-400 font-semibold tracking-wide text-xs">SEARCHING</span>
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
    { name: 'Live Monitor', path: '/', icon: <Video className="w-4 h-4" /> },
    { name: 'Zone Rules', path: '/zones', icon: <LayoutDashboard className="w-4 h-4" /> },
    { name: 'Alert History', path: '/alerts', icon: <History className="w-4 h-4" /> },
    { name: 'Analytics', path: '/analytics', icon: <Activity className="w-4 h-4" /> },
    { name: 'Test Feed', path: '/test', icon: <Monitor className="w-4 h-4" /> },
  ]

  return (
    <html lang="en" className="dark">
      <head>
        <title>SentinelCV Enterprise</title>
      </head>
      <body className={`${inter.variable} ${mono.variable} font-sans bg-slate-950 text-slate-200 h-screen overflow-hidden flex antialiased selection:bg-cyan-500/30 selection:text-white`}>
        {/* Sidebar */}
        <aside className="w-[260px] bg-slate-950/92 border-r border-white/8 backdrop-blur-2xl flex flex-col fixed inset-y-0 z-50 shadow-[4px_0_40px_rgba(2,6,23,0.6)]">
          <div className="h-20 flex items-center gap-3 px-6 border-b border-white/8 bg-white/[0.02]">
            <div className="p-2 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-lg shadow-[0_0_18px_rgba(6,182,212,0.28)] border border-cyan-400/20">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-lg tracking-tight bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">
                SentinelCV
              </h1>
              <div className="text-[9px] uppercase tracking-[0.3em] text-cyan-400 font-bold mt-0.5 opacity-80">Command Center</div>
            </div>
          </div>

          <div className="flex-1 py-6 px-4 flex flex-col gap-1.5 overflow-y-auto custom-scrollbar">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em] mb-3 px-3">Navigation</div>
            {navItems.map((item) => {
              const isActive = pathname === item.path
              return (
                <Link
                  key={item.path}
                  href={item.path}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-md transition-all duration-300 group relative overflow-hidden ${
                    isActive 
                      ? 'bg-cyan-500/10 text-cyan-50 border border-cyan-500/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]' 
                      : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  {isActive && (
                    <div className="absolute left-0 top-0 bottom-0 w-0.5 bg-cyan-500 shadow-[0_0_8px_rgba(6,182,212,0.8)]" />
                  )}
                  <div className={`${isActive ? 'text-cyan-400' : 'text-slate-500 group-hover:text-slate-300'} transition-colors relative z-10`}>
                    {item.icon}
                  </div>
                  <span className="text-sm font-medium tracking-wide relative z-10">{item.name}</span>
                </Link>
              )
            })}
          </div>
          
          <ServerStatus />
        </aside>

        {/* Main Content */}
        <main className="flex-1 ml-[260px] p-6 overflow-hidden relative h-screen flex flex-col bg-[radial-gradient(circle_at_top,rgba(34,211,238,0.08),transparent_30%),radial-gradient(circle_at_bottom_right,rgba(59,130,246,0.1),transparent_26%)]">
          {/* Background Pattern with Blur */}
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.06),transparent_28%),radial-gradient(circle_at_bottom_right,rgba(34,211,238,0.08),transparent_30%)] pointer-events-none -z-20"></div>
          <div className="absolute inset-0 backdrop-blur-[3px] pointer-events-none -z-20 bg-slate-950/35"></div>

          {/* Subtle background glow */}
          <div className="absolute top-[-20%] left-1/2 -translate-x-1/2 w-3/4 h-[600px] bg-cyan-900/10 blur-[150px] rounded-full pointer-events-none -z-10" />
          <div className="absolute bottom-[-20%] right-[-10%] w-1/2 h-[500px] bg-blue-900/10 blur-[150px] rounded-full pointer-events-none -z-10" />
          
          <div className="max-w-[1600px] mx-auto flex-1 flex flex-col min-h-0 w-full relative z-10">
            {children}
          </div>
        </main>
        
        <Toaster theme="dark" position="top-right" toastOptions={{ className: 'bg-slate-900 border-slate-800 text-slate-200' }} />
      </body>
    </html>
  )
}

