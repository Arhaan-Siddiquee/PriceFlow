import {useData,pct} from '../../api'
import {Link} from 'react-router-dom'
import { useState } from 'react';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

const ClientDashboard = () => {
  const [selectedTimeframe,setSelectedTimeframe]=useState('0')
  const {data:a,loading,error}=useData('analytics?days='+selectedTimeframe)
  const series=(a?.months || []).slice().reverse()
  const share=(n,d)=>d?Math.round(100*n/d)+'%':'—'
  return (
    <div className="min-h-screen bg-gray-50 p-6">
      {/* Header Section */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-800">{error || (loading?"Loading…":"Manual signals")}</h1>
        <div className="flex items-center mt-4">
          <select 
            className="bg-white border border-gray-300 rounded-lg px-4 py-2 text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={selectedTimeframe}
            onChange={(e) => setSelectedTimeframe(e.target.value)}
          >
            <option value="0">All time</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
            <option value="365">Last year</option>
          </select>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <Link to="/client/invoices?status=all" className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <h3 className="text-gray-500 text-sm font-medium">Total signals</h3>
          <p className="text-2xl font-bold text-gray-800 mt-2">{a?.total ?? "—"}</p>
          <span className="text-green-500 text-sm font-medium">Manual</span>
        </Link>
        <Link to="/client/invoices?status=pending" className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <h3 className="text-gray-500 text-sm font-medium">Pending</h3>
          <p className="text-2xl font-bold text-gray-800 mt-2">{a?.pending ?? "—"}</p>
          <span className="text-green-500 text-sm font-medium">Awaiting outcome</span>
        </Link>
        <Link to="/client/invoices?status=cancelled" className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <h3 className="text-gray-500 text-sm font-medium">Cancelled</h3>
          <p className="text-2xl font-bold text-gray-800 mt-2">{a?.cancelled ?? "—"}</p>
          <span className="text-green-500 text-sm font-medium">Excluded</span>
        </Link>
        <Link to="/client/invoices?status=resolved" className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <h3 className="text-gray-500 text-sm font-medium">Accuracy</h3>
          <p className="text-2xl font-bold text-gray-800 mt-2">{pct(a?.accuracy)}</p>
          <span className="text-red-500 text-sm font-medium">Resolved only</span>
        </Link>
      </div>

      {!series.length ? <div className="empty bg-white">{loading?'Loading history…':error || 'Your results will appear here after you record a signal.'}<Link className="lime" to="/client/products">Explore stocks →</Link></div> : <>
      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Monthly signal count */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <h2 className="text-xl font-semibold text-gray-800 mb-4">Monthly signal count</h2>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="label" />
                <YAxis allowDecimals={false} width={32} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="total" stroke="#c2fb74" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Resolved signals */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <h2 className="text-xl font-semibold text-gray-800 mb-4">Resolved signals</h2>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="label" />
                <YAxis allowDecimals={false} width={32} />
                <Tooltip />
                <Legend />
                <Bar dataKey="won" fill="#c2fb74" />
                <Bar dataKey="lost" fill="#ff8799" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Performance by stock */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 mb-8">
        <div className="p-6">
          <h2 className="text-xl font-semibold text-gray-800 mb-4">Performance by stock</h2>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead>
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Stock</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Signals</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Resolved</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Accuracy</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {a?.assets.map((category, index) => (
                  <tr key={index}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900"><Link to={'/client/products?'+new URLSearchParams({q:category.symbol,exchange:category.label.slice(0,3)})}>{category.label.slice(0,3)+' · '+category.symbol} ↗</Link></td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{category.total}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{category.resolved}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-green-500">{pct(category.accuracy)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Additional Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <h3 className="text-gray-500 text-sm font-medium mb-4">Share of all signals</h3>
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Resolved</span>
              <div className="w-2/3 bg-gray-200 rounded-full h-2.5">
                <div className="bg-green-500 h-2.5 rounded-full" style={{ width: a?.total ? share(a?.resolved,a?.total) : '0%' }}></div>
              </div>
              <span className="text-sm font-medium text-gray-900">{share(a?.resolved,a?.total)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Pending</span>
              <div className="w-2/3 bg-gray-200 rounded-full h-2.5">
                <div className="bg-yellow-500 h-2.5 rounded-full" style={{ width: a?.total ? share(a?.pending,a?.total) : '0%' }}></div>
              </div>
              <span className="text-sm font-medium text-gray-900">{share(a?.pending,a?.total)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Cancelled</span>
              <div className="w-2/3 bg-gray-200 rounded-full h-2.5">
                <div className="bg-red-500 h-2.5 rounded-full" style={{ width: a?.total ? share(a?.cancelled,a?.total) : '0%' }}></div>
              </div>
              <span className="text-sm font-medium text-gray-900">{share(a?.cancelled,a?.total)}</span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <h3 className="text-gray-500 text-sm font-medium mb-4">Outcome split</h3>
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Wins</span>
              <div className="w-2/3 bg-gray-200 rounded-full h-2.5">
                <div className="bg-blue-500 h-2.5 rounded-full" style={{ width: a?.total ? share(a?.won,a?.total) : '0%' }}></div>
              </div>
              <span className="text-sm font-medium text-gray-900">{share(a?.won,a?.total)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Losses</span>
              <div className="w-2/3 bg-gray-200 rounded-full h-2.5">
                <div className="bg-blue-500 h-2.5 rounded-full" style={{ width: a?.total ? share(a?.lost,a?.total) : '0%' }}></div>
              </div>
              <span className="text-sm font-medium text-gray-900">{share(a?.lost,a?.total)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Other</span>
              <div className="w-2/3 bg-gray-200 rounded-full h-2.5">
                <div className="bg-blue-500 h-2.5 rounded-full" style={{ width: a?.total ? share(a?.pending+a?.cancelled,a?.total) : '0%' }}></div>
              </div>
              <span className="text-sm font-medium text-gray-900">{share(a?.pending+a?.cancelled,a?.total)}</span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <h3 className="text-gray-500 text-sm font-medium mb-4">Resolution</h3>
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Wins</span>
              <div className="w-2/3 bg-gray-200 rounded-full h-2.5">
                <div className="bg-purple-500 h-2.5 rounded-full" style={{ width: a?.resolved ? share(a?.won,a?.resolved) : '0%' }}></div>
              </div>
              <span className="text-sm font-medium text-gray-900">{share(a?.won,a?.resolved)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Losses</span>
              <div className="w-2/3 bg-gray-200 rounded-full h-2.5">
                <div className="bg-purple-500 h-2.5 rounded-full" style={{ width: a?.resolved ? share(a?.lost,a?.resolved) : '0%' }}></div>
              </div>
              <span className="text-sm font-medium text-gray-900">{share(a?.lost,a?.resolved)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Settled or cancelled</span>
              <div className="w-2/3 bg-gray-200 rounded-full h-2.5">
                <div className="bg-purple-500 h-2.5 rounded-full" style={{ width: a?.total ? share(a?.resolved+a?.cancelled,a?.total) : '0%' }}></div>
              </div>
              <span className="text-sm font-medium text-gray-900">{share(a?.resolved+a?.cancelled,a?.total)}</span>
            </div>
          </div>
        </div>
      </div>
    </>}
    </div>
  );
};

export default ClientDashboard;