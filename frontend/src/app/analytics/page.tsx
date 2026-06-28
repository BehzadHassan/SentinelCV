'use client'

import { useEffect, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'
import { Activity, AlertTriangle, Users, BarChart3, Database } from 'lucide-react'

export default function Analytics() {
  const [stats, setStats] = useState({ tracks: 0, alerts_today: 0 })
  const [alerts, setAlerts] = useState<any[]>([])

  useEffect(() => {
    // Fetch stats
    const fetchStats = () => {
      fetch('http://localhost:8000/stats')
        .then(res => res.json())
        .then(data => setStats(data))
        .catch(() => {})
    }
    
    // Fetch alerts for charts
    const fetchAlerts = () => {
      fetch('http://localhost:8000/alerts?limit=500')
        .then(res => res.json())
        .then(data => setAlerts(data))
        .catch(() => {})
    }

    fetchStats()
    fetchAlerts()
    
    // Refresh stats periodically
    const interval = setInterval(fetchStats, 2000)
    return () => clearInterval(interval)
  }, [])

  // Process data for charts
  const typeData = [
    { name: 'BREACH', value: alerts.filter(a => a.type === 'restricted_breach').length },
    { name: 'LOITERING', value: alerts.filter(a => a.type === 'loitering').length },
    { name: 'ABANDONED', value: alerts.filter(a => a.type === 'abandoned_object').length },
  ]
  const COLORS = ['#ef4444', '#f59e0b', '#eab308']

  // Group by hour for bar chart
  const alertsByHour = alerts.reduce((acc, alert) => {
    const hour = new Date(alert.timestamp * 1000).getHours()
    const label = `${hour.toString().padStart(2, '0')}:00`
    if (!acc[label]) {
      acc[label] = { time: label, Breach: 0, Loitering: 0, Abandoned: 0 }
    }
    
    if (alert.type === 'restricted_breach') acc[label].Breach++
    else if (alert.type === 'loitering') acc[label].Loitering++
    else if (alert.type === 'abandoned_object') acc[label].Abandoned++
      
    return acc
  }, {} as Record<string, any>)

  const barData = Object.values(alertsByHour).sort((a: any, b: any) => parseInt(a.time) - parseInt(b.time))

  return (
    <div className="flex flex-col gap-6 h-full pb-10 relative z-10 pt-6">
      <div className="flex items-center gap-4 bg-[#020617]/50 p-6 rounded-xl border border-slate-800/80 backdrop-blur-md shadow-lg">
        <div className="p-3 bg-cyan-500/10 border border-cyan-500/20 rounded-lg">
          <BarChart3 className="w-6 h-6 text-cyan-400" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-slate-100 tracking-tight flex items-center gap-2">
            System Analytics
          </h2>
          <div className="text-xs text-slate-400 font-mono mt-1 tracking-wider uppercase">Data Intelligence Center</div>
        </div>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-[#020617]/50 border border-slate-800/80 rounded-xl p-6 flex items-center gap-4 shadow-lg backdrop-blur-md relative overflow-hidden group">
          <div className="absolute top-0 left-0 w-1 h-full bg-cyan-500" />
          <div className="absolute -right-4 -top-4 opacity-5 group-hover:opacity-10 transition-opacity">
            <Users className="w-32 h-32 text-cyan-500" />
          </div>
          <div className="p-4 bg-cyan-500/10 rounded-full border border-cyan-500/20 shadow-[0_0_15px_rgba(6,182,212,0.15)] relative z-10">
            <Users className="w-8 h-8 text-cyan-400" />
          </div>
          <div className="relative z-10">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-1">Active Tracks</div>
            <div className="text-4xl font-black text-slate-100 font-mono">{stats.tracks}</div>
          </div>
        </div>
        
        <div className="bg-[#020617]/50 border border-slate-800/80 rounded-xl p-6 flex items-center gap-4 shadow-lg backdrop-blur-md relative overflow-hidden group">
          <div className="absolute top-0 left-0 w-1 h-full bg-red-500" />
          <div className="absolute -right-4 -top-4 opacity-5 group-hover:opacity-10 transition-opacity">
            <AlertTriangle className="w-32 h-32 text-red-500" />
          </div>
          <div className="p-4 bg-red-500/10 rounded-full border border-red-500/20 shadow-[0_0_15px_rgba(239,68,68,0.15)] relative z-10">
            <AlertTriangle className="w-8 h-8 text-red-400 animate-pulse" />
          </div>
          <div className="relative z-10">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-1">Alerts Today</div>
            <div className="text-4xl font-black text-slate-100 font-mono">{stats.alerts_today}</div>
          </div>
        </div>

        <div className="bg-[#020617]/50 border border-slate-800/80 rounded-xl p-6 flex items-center gap-4 shadow-lg backdrop-blur-md relative overflow-hidden group">
          <div className="absolute top-0 left-0 w-1 h-full bg-blue-500" />
          <div className="absolute -right-4 -top-4 opacity-5 group-hover:opacity-10 transition-opacity">
            <Database className="w-32 h-32 text-blue-500" />
          </div>
          <div className="p-4 bg-blue-500/10 rounded-full border border-blue-500/20 shadow-[0_0_15px_rgba(59,130,246,0.15)] relative z-10">
            <Activity className="w-8 h-8 text-blue-400" />
          </div>
          <div className="relative z-10">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-1">System Status</div>
            <div className="text-xl font-black text-blue-400 uppercase tracking-wider mt-2">Nominal</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-2 flex-1 min-h-[400px]">
        <div className="bg-[#020617]/80 border border-slate-800/80 rounded-xl p-6 flex flex-col shadow-xl backdrop-blur-xl relative">
          <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-slate-600 to-transparent opacity-50" />
          <h3 className="text-slate-100 font-bold mb-6 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-cyan-400" />
            TEMPORAL ALERT DISTRIBUTION
          </h3>
          <div className="flex-1 w-full min-h-[300px]">
            {barData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.1)" vertical={false} />
                  <XAxis dataKey="time" stroke="#64748b" tick={{fill: '#94a3b8', fontSize: 12, fontFamily: 'monospace'}} />
                  <YAxis stroke="#64748b" tick={{fill: '#94a3b8', fontSize: 12, fontFamily: 'monospace'}} allowDecimals={false} />
                  <RechartsTooltip 
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#f1f5f9', borderRadius: '0.5rem', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.5)' }}
                    itemStyle={{ color: '#e2e8f0', fontFamily: 'monospace', fontSize: '12px' }}
                    labelStyle={{ color: '#94a3b8', marginBottom: '8px', fontFamily: 'monospace', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ paddingTop: '20px', fontFamily: 'monospace', fontSize: '12px' }} />
                  <Bar dataKey="Breach" stackId="a" fill="#ef4444" radius={[0, 0, 4, 4]} />
                  <Bar dataKey="Loitering" stackId="a" fill="#f59e0b" />
                  <Bar dataKey="Abandoned" stackId="a" fill="#eab308" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-slate-500 font-mono text-xs uppercase tracking-widest">Awaiting telemetry data</div>
            )}
          </div>
        </div>

        <div className="bg-[#020617]/80 border border-slate-800/80 rounded-xl p-6 flex flex-col shadow-xl backdrop-blur-xl relative">
          <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-slate-600 to-transparent opacity-50" />
          <h3 className="text-slate-100 font-bold mb-6 flex items-center gap-2">
            <Activity className="w-4 h-4 text-cyan-400" />
            INCIDENT CLASSIFICATION BREAKDOWN
          </h3>
          <div className="flex-1 w-full min-h-[300px]">
            {alerts.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={typeData}
                    cx="50%"
                    cy="50%"
                    innerRadius={80}
                    outerRadius={120}
                    paddingAngle={5}
                    dataKey="value"
                    stroke="none"
                  >
                    {typeData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <RechartsTooltip 
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#f1f5f9', borderRadius: '0.5rem', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.5)' }}
                    itemStyle={{ color: '#e2e8f0', fontFamily: 'monospace', fontSize: '12px', fontWeight: 'bold' }}
                  />
                  <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontFamily: 'monospace', fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-slate-500 font-mono text-xs uppercase tracking-widest">Awaiting telemetry data</div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
