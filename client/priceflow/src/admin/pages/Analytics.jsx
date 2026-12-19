import PropTypes from 'prop-types'
import {useData,pct} from '../../api'
import { useState } from 'react';
import {
  FaBrain,
  FaGlobe,
  FaPercent,
  FaExclamationTriangle,
  FaBoxes
} from 'react-icons/fa';
import {
  MdInsights,
} from 'react-icons/md';

const PredictiveCard = ({ title, prediction, confidence, trend, icon: Icon }) => (
  <div className="bg-gradient-to-br from-indigo-50 to-white rounded-xl p-6 shadow-md hover:shadow-lg transition-all">
    <div className="flex justify-between items-start">
      <div>
        <div className="flex items-center gap-2">
          <Icon className="text-indigo-600 text-xl" />
          <h3 className="text-gray-700 font-medium">{title}</h3>
        </div>
        <p className="text-2xl font-bold mt-3 text-gray-800">{prediction}</p>
        <div className="flex items-center mt-2 gap-2">
          <span className="text-sm text-gray-500">Share:</span>
          <div className="w-24 h-2 bg-gray-200 rounded-full">
            <div
              className="h-full bg-indigo-600 rounded-full"
              style={{ width: `${confidence}%` }}
            />
          </div>
          <span className="text-sm text-indigo-600">{confidence}%</span>
        </div>
      </div>
      <span className={`text-sm ${trend >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
        {trend}
      </span>
    </div>
  </div>
);

const InsightCard = ({ title, insights }) => (
  <div className="bg-white rounded-xl p-6 shadow-md">
    <div className="flex items-center gap-2 mb-4">
      <MdInsights className="text-indigo-600 text-xl" />
      <h3 className="text-gray-700 font-medium">{title}</h3>
    </div>
    <div className="space-y-3">
      {insights.map((insight, index) => (
        <div key={index} className="flex items-start gap-3">
          <div className="w-2 h-2 rounded-full bg-indigo-600 mt-2" />
          <p className="text-sm text-gray-600 flex-1">{insight}</p>
        </div>
      ))}
    </div>
  </div>
);

const MarketAnalysis = ({ data,days,setDays }) => (
  <div className="bg-white rounded-xl p-6 shadow-md">
    <div className="flex items-center justify-between mb-6">
      <div className="flex items-center gap-2">
        <FaGlobe className="text-indigo-600 text-xl" />
        <h3 className="text-gray-700 font-medium">Market Analysis</h3>
      </div>
      <select value={days} onChange={e=>setDays(e.target.value)} className="px-3 py-1 border rounded-lg text-sm text-gray-600">
        <option value="0">All time</option><option value="30">Last 30 days</option>
        <option value="90">Last 90 days</option>
        <option value="365">Last year</option>
      </select>
    </div>
    <div className="grid grid-cols-2 gap-4">
      {data.map((item, index) => (
        <div key={index} className="p-4 bg-gray-50 rounded-lg">
          <p className="text-sm text-gray-500">{item.category}</p>
          <p className="text-lg font-semibold mt-1">{item.value}</p>
          <div className="flex items-center gap-2 mt-2">
            <div className="flex-1 h-1.5 bg-gray-200 rounded-full">
              <div
                className="h-full bg-indigo-600 rounded-full"
                style={{ width: `${item.share}%` }}
              />
            </div>
            <span className="text-sm text-gray-600">{pct(item.share)}</span>
          </div>
        </div>
      ))}
    </div>
  </div>
);

const RiskIndicator = ({ level, description }) => {
  const colors = {
    low: 'bg-green-500',
    medium: 'bg-yellow-500',
    high: 'bg-red-500'
  };

  return (
    <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
      <div className={`w-3 h-3 rounded-full ${colors[level]}`} />
      <p className="text-sm text-gray-600">{description}</p>
    </div>
  );
};

const Analytics = () => {
  const [activeView,setActiveView]=useState('assets')
  const [days,setDays]=useState('0')
  const {data:a,error,loading}=useData('analytics?days='+days)
  const share=n=>a?.total?Math.round(100*n/a.total):0
  const groups=activeView==='assets'?a?.assets:activeView==='months'?a?.months:a?[{...a,label:'All signals'}]:[]
  const marketData=(groups || []).map(r=>({category:r.symbol?r.label.slice(0,3)+' · '+r.symbol:r.label,value:r.won+' wins / '+r.lost+' losses',share:r.accuracy}))
  const aiInsights=a?['Total: '+a.total,'Resolved: '+a.resolved,'Pending: '+a.pending,'Cancelled: '+a.cancelled]:[]
  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">Advanced Analytics</h1>
            <p className="text-gray-600 mt-1">{error || (loading?'Loading…':'Manual signals · '+pct(a?.accuracy)+' accuracy')}</p>
          </div>
          <div className="flex gap-2">
            {['assets','months','overall'].map((view) => (
              <button
                key={view}
                onClick={() => setActiveView(view)}
                className={`px-4 py-2 rounded-lg transition-colors ${
                  activeView === view
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white text-gray-600 hover:bg-gray-50'
                }`}
              >
                {view.charAt(0).toUpperCase() + view.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* Predictive Analytics Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <PredictiveCard
            title="Wins"
            prediction={(a?.won) ?? "—"}
            confidence={share(a?.won)}
            trend=""
            icon={FaBrain}
          />
          <PredictiveCard
            title="Losses"
            prediction={(a?.lost) ?? "—"}
            confidence={share(a?.lost)}
            trend=""
            icon={FaPercent}
          />
          <PredictiveCard
            title="Unresolved / cancelled"
            prediction={(a && a.pending+a.cancelled) ?? "—"}
            confidence={share(a && a.pending+a.cancelled)}
            trend=""
            icon={FaBoxes}
          />
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Market Analysis */}
          <div className="lg:col-span-2">
            <MarketAnalysis data={marketData} days={days} setDays={setDays} />
          </div>

          {/* AI Insights */}
          <div>
            <InsightCard
              title="Signal counts"
              insights={aiInsights}
            />
          </div>
        </div>

        {/* Calculation notes */}
        <div className="bg-white rounded-xl p-6 shadow-md">
          <div className="flex items-center gap-2 mb-6">
            <FaExclamationTriangle className="text-indigo-600 text-xl" />
            <h3 className="text-gray-700 font-medium">Calculation notes</h3>
          </div>
          <div className="space-y-3">
            <RiskIndicator
              level="high"
              description="Closing prices are historical references, not executable quotes."
            />
            <RiskIndicator
              level="medium"
              description="Flat and missing closes are excluded from accuracy."
            />
            <RiskIndicator
              level="low"
              description="Accuracy uses wins and losses only."
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default Analytics;

PredictiveCard.propTypes = {
  title: PropTypes.string,
  prediction: PropTypes.node,
  confidence: PropTypes.number,
  trend: PropTypes.string,
  icon: PropTypes.elementType
}
InsightCard.propTypes = {
  title: PropTypes.string,
  insights: PropTypes.array
}
MarketAnalysis.propTypes = {
  data: PropTypes.array,
  days: PropTypes.string,
  setDays: PropTypes.func
}
RiskIndicator.propTypes = {
  level: PropTypes.string,
  description: PropTypes.string
}
