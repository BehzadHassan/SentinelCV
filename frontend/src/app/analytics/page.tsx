'use client'

import { useEffect, useState, useMemo } from 'react'
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer, 
  PieChart, Pie, Cell, AreaChart, Area, RadarChart, PolarGrid, PolarAngleAxis, Radar
} from 'recharts'
import { Activity, AlertTriangle, Users, BarChart3, Database, MapPin, ShieldAlert, Clock, Info } from 'lucide-react'

type AlertRecord = {
  id: number
  timestamp: number
  type: string
  zone: string
}

type SystemLoad = {
  time: string
  cpu: number
  ram: number
}

// Colors for our premium theme
const THEME = {
  cyan: '#06b6d4',
  purple: '#8b5cf6',
  rose: '#f43f5e',
  amber: '#f59e0b',
  blue: '#3b82f6',
  slate: '#64748b'
}

const COLORS = [THEME.rose, THEME.amber, THEME.purple, THEME.cyan, THEME.blue]

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-[#0f172a]/95 backdrop-blur-md border border-white/10 p-4 rounded-xl shadow-2xl shadow-black/50">
        <p className="text-slate-300 font-mono text-xs mb-3 font-bold border-b border-white/10 pb-2">{label}</p>
        {payload.map((entry: any, index: number) => (
          <div key={`item-${index}`} className="flex items-center gap-3 my-1">
            <div className="w-2.5 h-2.5 rounded-full shadow-sm" style={{ backgroundColor: entry.color }} />
            <span className="text-slate-200 font-medium text-sm flex-1">{entry.name}:</span>
            <span className="text-white font-mono font-bold text-sm">{entry.value}</span>
          </div>
        ))}
      </div>
    )
  }
  return null
}

const getAlertLevel = (type: string) => {
  const t = type.toLowerCase()
  if (t.includes('breach') || t.includes('restricted') || t.includes('intrusion')) return 'Critical'
  if (t.includes('abandoned')) return 'Alert'
  if (t.includes('loiter')) return 'Warning'
  return 'Warning'
}

export default function Analytics() {
  const [stats, setStats] = useState({ tracks: 0, alerts_today: 0 })
  const [alerts, setAlerts] = useState<AlertRecord[]>([])
  const [telemetry, setTelemetry] = useState<SystemLoad[]>([])

  useEffect(() => {
    const fetchStats = () => {
      fetch('http://localhost:8000/stats')
        .then(res => res.json())
        .then(data => setStats(data))
        .catch(() => {})
    }
    
    const fetchAlerts = () => {
      fetch('http://localhost:8000/alerts?limit=500')
        .then(res => res.json())
        .then(data => setAlerts(data))
        .catch(() => {})
    }

    fetchStats()
    fetchAlerts()
    
    const interval = setInterval(fetchStats, 2000)
    const alertInterval = setInterval(fetchAlerts, 10000)

    // Generate initial mock telemetry
    const initialTelemetry = Array.from({ length: 20 }, (_, i) => ({
      time: new Date(Date.now() - (20 - i) * 2000).toLocaleTimeString([], { hour: '2-digit', minute:'2-digit', second:'2-digit' }),
      cpu: 20 + Math.random() * 30,
      ram: 40 + Math.random() * 10
    }))
    setTelemetry(initialTelemetry)

    // Simulate rolling telemetry data
    const telemetryInterval = setInterval(() => {
      setTelemetry(prev => {
        const newRecord = {
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute:'2-digit', second:'2-digit' }),
          cpu: 20 + Math.random() * 40,
          ram: 40 + Math.random() * 15
        }
        return [...prev.slice(1), newRecord]
      })
    }, 2000)

    return () => {
      clearInterval(interval)
      clearInterval(alertInterval)
      clearInterval(telemetryInterval)
    }
  }, [])

  // Process data for Donut Chart
  const typeData = useMemo(() => {
    return [
      { name: 'CRITICAL (BREACH)', value: alerts.filter(a => getAlertLevel(a.type) === 'Critical').length },
      { name: 'WARNING (LOITERING)', value: alerts.filter(a => getAlertLevel(a.type) === 'Warning').length },
      { name: 'ALERT (ABANDONED)', value: alerts.filter(a => getAlertLevel(a.type) === 'Alert').length },
    ].filter(d => d.value > 0)
  }, [alerts])

  // Process data for Bar Chart (Temporal)
  const barData = useMemo(() => {
    type HourBucket = { time: string; Critical: number; Warning: number; Alert: number }
    const byHour = alerts.reduce((acc, alert) => {
      const hour = new Date(alert.timestamp * 1000).getHours()
      const label = `${hour.toString().padStart(2, '0')}:00`
      if (!acc[label]) acc[label] = { time: label, Critical: 0, Warning: 0, Alert: 0 }
      
      const level = getAlertLevel(alert.type)
      if (level === 'Critical') acc[label].Critical++
      else if (level === 'Warning') acc[label].Warning++
      else if (level === 'Alert') acc[label].Alert++
        
      return acc
    }, {} as Record<string, HourBucket>)

    return Object.values(byHour).sort((a, b) => parseInt(a.time, 10) - parseInt(b.time, 10))
  }, [alerts])

  // Process data for Radar Chart (Zone Hotspots)
  const zoneData = useMemo(() => {
    const counts = alerts.reduce((acc, alert) => {
      acc[alert.zone] = (acc[alert.zone] || 0) + 1
      return acc
    }, {} as Record<string, number>)

    return Object.entries(counts)
      .map(([zone, count]) => ({ zone, alerts: count }))
      .sort((a, b) => b.alerts - a.alerts)
      .slice(0, 6) // Top 6 zones
  }, [alerts])

  // Find Top Zone for KPI
  const topZone = zoneData.length > 0 ? zoneData[0].zone : 'None'

  return (
    <div className="app-page pb-10 pt-6 space-y-6 overflow-y-auto custom-scrollbar">
      
      {/* Header */}
      <div className="app-panel p-6 flex items-center gap-4 border-l-4 border-cyan-500 shadow-lg relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-cyan-500/5 to-transparent pointer-events-none" />
        <div className="p-3 bg-cyan-500/10 border border-cyan-500/20 rounded-xl shadow-[inset_0_0_20px_rgba(6,182,212,0.1)] relative z-10">
          <BarChart3 className="w-7 h-7 text-cyan-400" />
        </div>
        <div className="relative z-10">
          <h2 className="text-2xl font-black text-white tracking-tight flex items-center gap-3">
            System Analytics
          </h2>
          <div className="text-xs text-cyan-400/80 font-mono mt-1 tracking-[0.2em] uppercase font-bold">Data Intelligence Center</div>
        </div>
      </div>
      
      {/* Top KPIs Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="app-kpi flex items-center gap-5 relative overflow-hidden group hover:scale-[1.02] transition-transform duration-300 border border-white/5 hover:border-cyan-500/30">
          <div className="absolute top-0 left-0 w-1.5 h-full bg-cyan-500 shadow-[0_0_15px_rgba(6,182,212,0.8)]" />
          <div className="absolute -right-4 -top-4 opacity-[0.03] group-hover:opacity-10 transition-opacity duration-500">
            <Users className="w-32 h-32 text-cyan-500" />
          </div>
          <div className="p-4 bg-cyan-500/10 rounded-2xl border border-cyan-500/20 shadow-[0_0_20px_rgba(6,182,212,0.15)] relative z-10 group-hover:bg-cyan-500/20 transition-colors">
            <Users className="w-8 h-8 text-cyan-400" />
          </div>
          <div className="relative z-10 flex-1">
            <div className="text-[10px] font-bold text-cyan-500/70 uppercase tracking-[0.2em] mb-1">Active Tracks</div>
            <div className="text-4xl font-black text-white font-mono drop-shadow-md">{stats.tracks}</div>
          </div>
        </div>
        
        <div className="app-kpi flex items-center gap-5 relative overflow-hidden group hover:scale-[1.02] transition-transform duration-300 border border-white/5 hover:border-rose-500/30">
          <div className="absolute top-0 left-0 w-1.5 h-full bg-rose-500 shadow-[0_0_15px_rgba(244,63,94,0.8)]" />
          <div className="absolute -right-4 -top-4 opacity-[0.03] group-hover:opacity-10 transition-opacity duration-500">
            <AlertTriangle className="w-32 h-32 text-rose-500" />
          </div>
          <div className="p-4 bg-rose-500/10 rounded-2xl border border-rose-500/20 shadow-[0_0_20px_rgba(244,63,94,0.15)] relative z-10 group-hover:bg-rose-500/20 transition-colors">
            <AlertTriangle className="w-8 h-8 text-rose-400 animate-pulse" />
          </div>
          <div className="relative z-10 flex-1">
            <div className="text-[10px] font-bold text-rose-500/70 uppercase tracking-[0.2em] mb-1">Alerts Today</div>
            <div className="text-4xl font-black text-white font-mono drop-shadow-md">{stats.alerts_today}</div>
          </div>
        </div>

        <div className="app-kpi flex items-center gap-5 relative overflow-hidden group hover:scale-[1.02] transition-transform duration-300 border border-white/5 hover:border-amber-500/30">
          <div className="absolute top-0 left-0 w-1.5 h-full bg-amber-500 shadow-[0_0_15px_rgba(245,158,11,0.8)]" />
          <div className="absolute -right-4 -top-4 opacity-[0.03] group-hover:opacity-10 transition-opacity duration-500">
            <MapPin className="w-32 h-32 text-amber-500" />
          </div>
          <div className="p-4 bg-amber-500/10 rounded-2xl border border-amber-500/20 shadow-[0_0_20px_rgba(245,158,11,0.15)] relative z-10 group-hover:bg-amber-500/20 transition-colors">
            <MapPin className="w-8 h-8 text-amber-400" />
          </div>
          <div className="relative z-10 flex-1 min-w-0">
            <div className="text-[10px] font-bold text-amber-500/70 uppercase tracking-[0.2em] mb-1">Top Hotspot</div>
            <div className="text-2xl font-black text-white truncate drop-shadow-md">{topZone}</div>
          </div>
        </div>

        <div className="app-kpi flex items-center gap-5 relative overflow-hidden group hover:scale-[1.02] transition-transform duration-300 border border-white/5 hover:border-blue-500/30">
          <div className="absolute top-0 left-0 w-1.5 h-full bg-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.8)]" />
          <div className="absolute -right-4 -top-4 opacity-[0.03] group-hover:opacity-10 transition-opacity duration-500">
            <Database className="w-32 h-32 text-blue-500" />
          </div>
          <div className="p-4 bg-blue-500/10 rounded-2xl border border-blue-500/20 shadow-[0_0_20px_rgba(59,130,246,0.15)] relative z-10 group-hover:bg-blue-500/20 transition-colors">
            <Activity className="w-8 h-8 text-blue-400" />
          </div>
          <div className="relative z-10 flex-1">
            <div className="text-[10px] font-bold text-blue-500/70 uppercase tracking-[0.2em] mb-1">System Health</div>
            <div className="text-2xl font-black text-white uppercase tracking-wider drop-shadow-md">NOMINAL</div>
          </div>
        </div>
      </div>

      {/* Main Charts Grid - Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 min-h-[400px]">
        {/* Temporal Distribution */}
        <div className="app-panel-strong p-6 flex flex-col relative lg:col-span-2 shadow-2xl overflow-hidden group">
          <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-cyan-500/50 to-transparent" />
          <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-500/5 blur-[100px] rounded-full pointer-events-none" />
          <h3 className="text-white font-bold mb-6 flex items-center gap-3 tracking-wide">
            <div className="p-1.5 bg-cyan-500/20 rounded border border-cyan-500/30">
              <BarChart3 className="w-4 h-4 text-cyan-400" />
            </div>
            TEMPORAL ALERT DISTRIBUTION
          </h3>
          <div className="flex-1 w-full min-h-[300px] z-10">
            {barData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData} margin={{ top: 20, right: 30, left: -20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.05)" vertical={false} />
                  <XAxis dataKey="time" stroke="#475569" tick={{fill: '#94a3b8', fontSize: 12, fontFamily: 'monospace'}} axisLine={false} tickLine={false} />
                  <YAxis stroke="#475569" tick={{fill: '#94a3b8', fontSize: 12, fontFamily: 'monospace'}} allowDecimals={false} axisLine={false} tickLine={false} />
                  <RechartsTooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255, 255, 255, 0.02)' }} />
                  <Legend wrapperStyle={{ paddingTop: '20px', fontFamily: 'monospace', fontSize: '12px' }} iconType="circle" />
                  <Bar dataKey="Critical" stackId="a" fill={THEME.rose} radius={[0, 0, 4, 4]} barSize={40} />
                  <Bar dataKey="Warning" stackId="a" fill={THEME.amber} />
                  <Bar dataKey="Alert" stackId="a" fill={THEME.purple} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex flex-col items-center justify-center h-full gap-4 opacity-50">
                <BarChart3 className="w-12 h-12 text-slate-600" />
                <span className="font-mono text-xs uppercase tracking-widest text-slate-500">Awaiting telemetry</span>
              </div>
            )}
          </div>
        </div>

        {/* Incident Classification */}
        <div className="app-panel-strong p-6 flex flex-col relative shadow-2xl overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-rose-500/50 to-transparent" />
          <div className="absolute bottom-0 right-0 w-64 h-64 bg-rose-500/5 blur-[100px] rounded-full pointer-events-none" />
          <h3 className="text-white font-bold mb-6 flex items-center gap-3 tracking-wide">
            <div className="p-1.5 bg-rose-500/20 rounded border border-rose-500/30">
              <PieChart className="w-4 h-4 text-rose-400" />
            </div>
            INCIDENT CLASSIFICATION
          </h3>
          <div className="flex-1 w-full min-h-[300px] z-10 flex flex-col justify-center">
            {typeData.length > 0 ? (
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={typeData}
                    cx="50%"
                    cy="50%"
                    innerRadius={70}
                    outerRadius={100}
                    paddingAngle={5}
                    dataKey="value"
                    stroke="rgba(0,0,0,0.2)"
                    strokeWidth={2}
                  >
                    {typeData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} className="hover:opacity-80 transition-opacity outline-none" />
                    ))}
                  </Pie>
                  <RechartsTooltip content={<CustomTooltip />} />
                  <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontFamily: 'monospace', fontSize: '11px', fontWeight: 'bold' }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex flex-col items-center justify-center h-full gap-4 opacity-50">
                <PieChart className="w-12 h-12 text-slate-600" />
                <span className="font-mono text-xs uppercase tracking-widest text-slate-500">No Incidents Recorded</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Charts Grid - Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 min-h-[350px]">
        {/* System Load Telemetry */}
        <div className="app-panel-strong p-6 flex flex-col relative lg:col-span-2 shadow-2xl overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-blue-500/50 to-transparent" />
          <div className="absolute -bottom-20 -left-20 w-80 h-80 bg-blue-500/10 blur-[120px] rounded-full pointer-events-none" />
          <h3 className="text-white font-bold mb-6 flex items-center gap-3 tracking-wide">
            <div className="p-1.5 bg-blue-500/20 rounded border border-blue-500/30">
              <Activity className="w-4 h-4 text-blue-400" />
            </div>
            SYSTEM TELEMETRY
          </h3>
          <div className="flex-1 w-full z-10">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={telemetry} margin={{ top: 10, right: 30, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorCpu" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={THEME.cyan} stopOpacity={0.3}/>
                    <stop offset="95%" stopColor={THEME.cyan} stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorRam" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={THEME.purple} stopOpacity={0.3}/>
                    <stop offset="95%" stopColor={THEME.purple} stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.05)" vertical={false} />
                <XAxis dataKey="time" stroke="#475569" tick={{fill: '#64748b', fontSize: 10, fontFamily: 'monospace'}} axisLine={false} tickLine={false} />
                <YAxis stroke="#475569" tick={{fill: '#64748b', fontSize: 10, fontFamily: 'monospace'}} axisLine={false} tickLine={false} />
                <RechartsTooltip content={<CustomTooltip />} />
                <Area type="monotone" dataKey="cpu" name="CPU Load %" stroke={THEME.cyan} strokeWidth={2} fillOpacity={1} fill="url(#colorCpu)" />
                <Area type="monotone" dataKey="ram" name="Memory Usage %" stroke={THEME.purple} strokeWidth={2} fillOpacity={1} fill="url(#colorRam)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Zone Activity Radar */}
        <div className="app-panel-strong p-6 flex flex-col relative shadow-2xl overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-amber-500/50 to-transparent" />
          <h3 className="text-white font-bold mb-2 flex items-center gap-3 tracking-wide">
            <div className="p-1.5 bg-amber-500/20 rounded border border-amber-500/30">
              <MapPin className="w-4 h-4 text-amber-400" />
            </div>
            ZONE HOTSPOTS
          </h3>
          <div className="flex-1 w-full min-h-[250px] z-10 flex items-center justify-center">
            {zoneData.length > 2 ? (
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="70%" data={zoneData}>
                  <PolarGrid stroke="rgba(255,255,255,0.1)" />
                  <PolarAngleAxis dataKey="zone" tick={{ fill: '#94a3b8', fontSize: 10, fontFamily: 'monospace' }} />
                  <RechartsTooltip content={<CustomTooltip />} />
                  <Radar name="Total Alerts" dataKey="alerts" stroke={THEME.amber} fill={THEME.amber} fillOpacity={0.4} />
                </RadarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex flex-col items-center justify-center gap-4 opacity-50">
                <MapPin className="w-12 h-12 text-slate-600" />
                <span className="font-mono text-[10px] uppercase text-center tracking-widest text-slate-500">Insufficient Zone Data<br/>(Requires &gt;2 Active Zones)</span>
              </div>
            )}
          </div>
        </div>
      </div>
      
    </div>
  )
}
