import PropTypes from 'prop-types'
import {useData,pct,download,title,details} from '../../api'
import { useState } from 'react';
import { 
  FiDownload,
  FiBarChart2,
  FiTrendingUp,
  FiActivity 
} from 'react-icons/fi';
import { RiStockLine } from 'react-icons/ri';

  const KPICard = ({ title, value, icon, trend, color }) => (
    <div className="bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow">
      <div className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-500">{title}</p>
            <h3 className="text-2xl font-bold mt-2">{value}</h3>
            <p className={`text-sm mt-2 ${trend >= 0 ? 'text-green-500' : 'text-red-500'}`}>
              {trend}
            </p>
          </div>
          <div className={`p-4 rounded-full ${color}`}>
            {icon}
          </div>
        </div>
      </div>
    </div>
  );

  const SimpleBarChart = ({ data }) => (
    <div className="relative h-64 w-full flex items-end justify-between gap-2 p-4">
      {data.map((item, index) => {
        const height = (item.value / Math.max(...data.map(d => d.value))) * 155;
        return (
          <div key={index} className="relative flex-1 flex flex-col items-center">
            <div 
              className="w-full bg-blue-500 rounded-t"
              style={{ height: `${height}px` }}
            />
            <span className="text-sm mt-2">{item.name}</span>
            <span className="text-xs text-gray-500">{item.value}</span>
          </div>
        );
      })}
    </div>
  );

const Reports = () => {
  const [dateRange, setDateRange] = useState('monthly');
  const [activeTab, setActiveTab] = useState('signals');

  const {data:a,error,loading}=useData('analytics')
  const history=useData(activeTab==='history'?'signals':null)
  const periods={}
  for(const month of a?.months || []) {
    const key=dateRange==='monthly'?month.label:month.label.slice(0,4)+' Q'+Math.ceil(Number(month.label.slice(5))/3)
    periods[key]=(periods[key] || 0)+month.total
  }
  const counts=Object.entries(periods).slice(0,12).reverse().map(([name,value])=>({name,value}))
  const share=n=>a?.total?100*n/a.total:0
  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-semibold text-blue-800">Reports</h1>
          <p className="text-gray-600 mt-1">{error || (loading?'Loading…':'Manual signals · '+pct(a?.accuracy)+' accuracy')}</p>
        </div>
        <div className="flex gap-2">
          <button disabled={!a} onClick={()=>download("signal-report",a)} className="flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100">
            <FiDownload size={20} />
            Export Report
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          title="Total"
          value={a?.total ?? "—"}
          icon={<FiBarChart2 size={24} className="text-green-500" />}
          trend="All manual signals"
          color="bg-green-50"
        />
        <KPICard
          title="Won"
          value={a?.won ?? "—"}
          icon={<RiStockLine size={24} className="text-blue-500" />}
          trend="Successful"
          color="bg-blue-50"
        />
        <KPICard
          title="Lost"
          value={a?.lost ?? "—"}
          icon={<FiTrendingUp size={24} className="text-purple-500" />}
          trend="Unsuccessful"
          color="bg-purple-50"
        />
        <KPICard
          title="Pending"
          value={a?.pending ?? "—"}
          icon={<FiActivity size={24} className="text-orange-500" />}
          trend="Awaiting close"
          color="bg-orange-50"
        />
      </div>

      <div className="w-full">
        <div className="flex space-x-4 border-b">
          {['signals', 'stocks', 'history'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 -mb-px text-sm font-medium ${
                activeTab === tab
                  ? 'border-b-2 border-blue-500 text-blue-600'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)} Analysis
            </button>
          ))}
        </div>

        <div className="mt-4">
          {activeTab === 'signals' && (
            <div className="bg-white rounded-lg shadow-md p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-semibold">Signal counts</h2>
                <div className="flex gap-2">
                  <button
                    onClick={() => setDateRange('monthly')}
                    className={`px-3 py-1 rounded ${
                      dateRange === 'monthly' ? 'bg-blue-100 text-blue-600' : 'text-gray-600'
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    onClick={() => setDateRange('quarterly')}
                    className={`px-3 py-1 rounded ${
                      dateRange === 'quarterly' ? 'bg-blue-100 text-blue-600' : 'text-gray-600'
                    }`}
                  >
                    Quarterly
                  </button>
                </div>
              </div>
              {counts.length ? <SimpleBarChart data={counts} /> : <p>No signals recorded in this period.</p>}
            </div>
          )}

          {activeTab === 'stocks' && (
            <div className="bg-white rounded-lg shadow-md p-6">
              <div className="space-y-4">
                <h3 className="text-lg font-semibold">Most recorded stocks</h3>
                {a?.assets.map((item) => (
                  <div key={item.label} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center">
                        <RiStockLine size={24} className="text-blue-500" />
                      </div>
                      <div>
                        <h4 className="font-medium">{item.symbol}</h4>
                        <p className="text-sm text-gray-500">{item.label}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold">{item.total} signals</p>
                      <p className="text-sm text-green-500">{pct(item.accuracy)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'history' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white rounded-lg shadow-md p-6">
                <h2 className="text-lg font-semibold mb-4">Signal status</h2>
                <div className="space-y-4">
                  {['won','lost','pending','cancelled'].map((segment) => (
                    <div key={segment} className="flex justify-between items-center">
                      <span>{segment} · {a?.[segment]}</span>
                      <div className="w-48 h-2 bg-gray-200 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-blue-500" 
                          style={{width: `${share(a?.[segment])}%`}}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-lg shadow-md p-6">
                <h2 className="text-lg font-semibold mb-4">Recent signals</h2>
                <div className="space-y-4">
                  {history.error || history.data?.items.map((order) => (
                    <div key={order._id} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                      <div>
                        <p className="font-medium">{title(order)}</p>
                        <p className="text-sm text-gray-500">{details(order)}</p>
                      </div>
                      <span className="font-semibold">{order.status}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Reports;

KPICard.propTypes = {
  title: PropTypes.string,
  value: PropTypes.node,
  icon: PropTypes.node,
  trend: PropTypes.string,
  color: PropTypes.string
}
SimpleBarChart.propTypes = {
  data: PropTypes.array
}
