'use client'

import { useEffect, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'
import { Activity, AlertTriangle, Users } from 'lucide-react'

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
    { name: 'Breach', value: alerts.filter(a => a.type === 'restricted_breach').length },
    { name: 'Loitering', value: alerts.filter(a => a.type === 'loitering').length },
    { name: 'Abandoned', value: alerts.filter(a => a.type === 'abandoned_object').length },
  ]
  const COLORS = ['#ef4444', '#f59e0b', '#eab308']

  // Group by hour for bar chart
  const alertsByHour = alerts.reduce((acc, alert) => {
    const hour = new Date(alert.timestamp * 1000).getHours()
    const label = `${hour}:00`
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
    <div className="flex flex-col gap-6 h-full pb-10">
      <h2 className="text-xl font-semibold text-gray-200">System Analytics</h2>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-6 flex items-center gap-4 shadow-lg">
          <div className="p-4 bg-blue-500/10 rounded-full border border-blue-500/20">
            <Users className="w-8 h-8 text-blue-400" />
          </div>
          <div>
            <div className="text-sm text-gray-400">Active Tracks</div>
            <div className="text-3xl font-bold text-gray-100">{stats.tracks}</div>
          </div>
        </div>
        
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-6 flex items-center gap-4 shadow-lg">
          <div className="p-4 bg-red-500/10 rounded-full border border-red-500/20">
            <AlertTriangle className="w-8 h-8 text-red-400" />
          </div>
          <div>
            <div className="text-sm text-gray-400">Alerts Today</div>
            <div className="text-3xl font-bold text-gray-100">{stats.alerts_today}</div>
          </div>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-lg p-6 flex items-center gap-4 shadow-lg">
          <div className="p-4 bg-green-500/10 rounded-full border border-green-500/20">
            <Activity className="w-8 h-8 text-green-400" />
          </div>
          <div>
            <div className="text-sm text-gray-400">System Status</div>
            <div className="text-xl font-bold text-green-400">Online & Active</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-2 flex-1 min-h-[400px]">
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-6 flex flex-col shadow-lg">
          <h3 className="text-gray-300 font-medium mb-6">Alerts Over Time</h3>
          <div className="flex-1 w-full min-h-[300px]">
            {barData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" vertical={false} />
                  <XAxis dataKey="time" stroke="#9CA3AF" tick={{fill: '#9CA3AF'}} />
                  <YAxis stroke="#9CA3AF" tick={{fill: '#9CA3AF'}} allowDecimals={false} />
                  <RechartsTooltip 
                    contentStyle={{ backgroundColor: '#1F2937', borderColor: '#374151', color: '#fff' }}
                    itemStyle={{ color: '#E5E7EB' }}
                  />
                  <Legend wrapperStyle={{ paddingTop: '20px' }} />
                  <Bar dataKey="Breach" stackId="a" fill="#ef4444" radius={[0, 0, 4, 4]} />
                  <Bar dataKey="Loitering" stackId="a" fill="#f59e0b" />
                  <Bar dataKey="Abandoned" stackId="a" fill="#eab308" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-gray-500">No alert data available</div>
            )}
          </div>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-lg p-6 flex flex-col shadow-lg">
          <h3 className="text-gray-300 font-medium mb-6">Alert Breakdown</h3>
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
                    contentStyle={{ backgroundColor: '#1F2937', borderColor: '#374151', color: '#fff' }}
                    itemStyle={{ color: '#E5E7EB' }}
                  />
                  <Legend verticalAlign="bottom" height={36} iconType="circle" />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-gray-500">No alert data available</div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
