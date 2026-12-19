import PropTypes from 'prop-types'
import {useStocks,record} from '../../api'
import StockPages from '../../StockPages'
import { useState } from 'react';

import { RefreshCw, ArrowUp, ArrowDown, ShoppingCart, DollarSign, Package, Thermometer } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

const StatCard = ({ title, value, icon: Icon, description }) => (
  <div className="bg-white rounded-lg shadow-md p-6">
    <div className="flex items-center justify-between space-x-4">
      <div>
        <p className="text-sm font-medium text-gray-500">{title}</p>
        <p className="text-2xl font-bold">{value}</p>
        <p className="text-sm text-gray-500">{description}</p>
      </div>
      <div className="p-3 bg-blue-50 rounded-full">
        <Icon className="w-8 h-8 text-blue-500" />
      </div>
    </div>
  </div>
);

const StockDashboard = ({ stocks, total }) => {
  const nse = stocks.filter(s=>s.exchange==='NSE').length
  const categoryData = stocks.reduce((acc, med) => {
    const category = med.series || 'Uncategorized';
    acc[category] = (acc[category] || 0) + 1;
    return acc;
  }, {});

  const chartData = Object.entries(categoryData).map(([name, value]) => ({
    name,
    value
  }));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Stock listings"
          value={total}
          icon={DollarSign}
          description="Matching both filters"
        />
        <StatCard
          title="NSE"
          value={nse}
          icon={Package}
          description="On this page"
        />
        <StatCard
          title="BSE"
          value={stocks.length-nse}
          icon={Package}
          description="On this page"
        />
        <StatCard
          title="Categories"
          value={Object.keys(categoryData).length}
          icon={Thermometer}
          description="Series on this page"
        />
      </div>

      <div className="bg-white rounded-lg shadow-md p-6">
        <h3 className="text-lg font-semibold mb-4">Stock series on this page</h3>
        <div className="h-[200px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="value" fill="#3b82f6" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

function PriceCard({ stock, market }) {
  const active = market.selected?.id === stock.id && !!market.last
  const price = active ? market.last.close : null
  const previousPrice = active ? market.candles.at(-2)?.close : null
  const choose = () => active ? record(stock.id,market.last) : market.select(stock.id)
  const priceChange = previousPrice ? price - previousPrice : 0;
  const priceChangePercent = previousPrice
    ? ((price - previousPrice) / previousPrice * 100).toFixed(1)
    : '0';

  return (
    <div className="bg-white rounded-xl shadow-lg p-6 transition-all hover:shadow-2xl">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg font-bold text-gray-800">{stock.symbol}</h3>
          <span className="text-sm px-2 py-1 bg-cyan-100 text-blue-800 rounded-full">
            {stock.exchange}
          </span>
        </div>
        <div className="flex items-center">
          <div className="flex text-yellow-400 mr-2">
            {stock.series}
          </div>
          <span className="text-sm text-gray-600">({stock.code})</span>
        </div>
      </div>

      <p className="text-sm text-gray-600 mb-4">{stock.name}</p>

      <div className="space-y-2">
        <p className="text-sm text-gray-600">{stock.exchange}</p>
        <div className="grid grid-cols-2 gap-2">
          <p className="text-sm text-gray-600"><span className="font-medium">Series:</span> {stock.series}</p>
          <p className="text-sm text-gray-600"><span className="font-medium">Exchange:</span> {stock.exchange}</p>
          <p className="text-sm text-gray-600"><span className="font-medium">Code:</span> {stock.code}</p>
          <p className="text-sm text-gray-600"><span className="font-medium">ISIN:</span> {stock.isin}</p>
        </div>

        <div className="flex items-center justify-between mt-4">
          <div>
            <p className="text-2xl font-bold text-gray-900">{active ? '₹'+price.toFixed(2) : '—'}</p>
            {priceChange !== 0 && (
              <div className={`flex items-center text-sm ${priceChange > 0 ? 'text-red-500' : 'text-green-500'}`}>
                {priceChange > 0 ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
                <span>{Math.abs(Number(priceChangePercent))}%</span>
              </div>
            )}
          </div>

          <button
            onClick={choose}
            disabled={market.loading}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition duration-300 ${
              !market.loading
                ? 'bg-cyan-500 text-white hover:bg-cyan-600'
                : 'bg-red-500 text-white cursor-not-allowed'
            }`}
          >
            <ShoppingCart className="w-5 h-5" />
            {active ? 'Record signal' : 'Fetch close'}
          </button>
        </div>

        <p className="text-xs text-gray-500 mt-2">Daily close: {active ? market.last.date+' IST' : 'Select for price'}</p>
      </div>
    </div>
  );
}

const Products = () => {
  const market = useStocks()
  const {loading,error,setSearch,refresh:updatePrices} = market
  const [showDashboard,setShowDashboard] = useState(false)

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-bold">NSE & BSE Stocks</h1>
          <div className="flex items-center gap-4">
            <button
              onClick={() => setShowDashboard(!showDashboard)}
              className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition duration-300"
            >
              {showDashboard ? 'Show Stocks' : 'Show Dashboard'}
            </button>
            <button
              onClick={updatePrices}
              className="flex items-center gap-2 px-4 py-2 bg-cyan-500 text-white rounded-lg hover:bg-cyan-600 transition duration-300"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <div className="relative">
              <ShoppingCart className="w-6 h-6" />
              {market.total > 0 && (
                <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                  {market.total}
                </span>
              )}
            </div>
          </div>
        </div>

        {showDashboard ? (
          <StockDashboard stocks={market.items} total={market.total} />
        ) : (
          <>
            <div className="flex flex-col md:flex-row gap-4 mb-6">
              <input
                type="text"
                value={market.search} placeholder="Search symbol, company, code or ISIN"
                className="flex-1 p-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                onChange={(e) => setSearch(e.target.value)}
              />
              <select
                className="p-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                value={market.exchange}
                onChange={(e) => market.setExchange(e.target.value)}
              >
                <option value="ALL">All Exchanges</option>
                {['NSE','BSE'].map(category => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
            </div>

            {error && (
              <div className="text-red-500 text-center mb-6 bg-red-50 p-4 rounded-lg">
                {error}
              </div>
            )}

            {loading && (
              <div className="flex justify-center items-center mt-10">
                <div className="animate-spin h-12 w-12 border-t-4 border-cyan-500 rounded-full"></div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
              {market.items.map(stock => <PriceCard key={stock.id} stock={stock} market={market} />)}
            </div>
            <StockPages market={market} />
          </>
        )}
      </div>
    </div>
  );
};

export default Products;

StatCard.propTypes = {
  title: PropTypes.string,
  value: PropTypes.node,
  icon: PropTypes.elementType,
  description: PropTypes.string
}
StockDashboard.propTypes = {
  stocks: PropTypes.array,
  total: PropTypes.number
}
PriceCard.propTypes = {
  stock: PropTypes.object,
  market: PropTypes.object
}
