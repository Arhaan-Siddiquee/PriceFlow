import PropTypes from 'prop-types'
import {useStocks,record} from '../../api'
import StockPages from '../../StockPages'


import { RefreshCw, ArrowUp, ArrowDown, Pill } from 'lucide-react';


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
    <div className="bg-white rounded-xl shadow-lg p-6 transition-all hover:shadow-2xl hover:scale-105 transform duration-300">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-bold text-gray-800">{stock.symbol}</h3>
        <Pill className="text-blue-500" size={24} />
      </div>

      <div className="space-y-2">
        <p className="text-sm text-gray-600">{stock.name}</p>
        <div className="flex flex-col gap-1">
          <p className="text-sm text-gray-600">
            <span className="font-medium">Series:</span> {stock.series}
          </p>
          <p className="text-sm text-gray-600">
            <span className="font-medium">Exchange:</span> {stock.exchange}
          </p>
          <p className="text-sm text-gray-600">
            <span className="font-medium">Code:</span> {stock.code}
          </p>
          <p className="text-sm text-gray-600">
            <span className="font-medium">ISIN:</span> {stock.isin}
          </p>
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

          <div className="text-right">
            <button onClick={choose} disabled={market.loading}
              className={`px-3 py-1 text-xs font-bold rounded-full ${
                active ? 'bg-green-200 text-green-800' : 'bg-red-200 text-red-800'
              }`}
            >
              {active ? 'Record signal' : 'Fetch close'}
            </button>
          </div>
        </div>

        <p className="text-xs text-gray-500 mt-2">Daily close: {active ? market.last.date+' IST' : 'Select for price'}</p>
      </div>
    </div>
  );
}

function PriceList() {
  const market = useStocks()
  const {loading,error,setSearch,refresh:updatePrices} = market

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between mb-6">
          <h1 className="text-3xl font-bold">NSE & BSE Stocks</h1>
          <button
            onClick={updatePrices}
            className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition duration-300"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>

        <div className="relative mb-6">
          <input
            type="text"
            value={market.search} placeholder="Search symbol, company, code or ISIN"
            className="w-full p-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {error && <div className="text-red-500 text-center">{error}</div>}
        {loading && (
          <div className="flex justify-center items-center mt-10">
            <div className="animate-spin h-12 w-12 border-t-4 border-blue-500 rounded-full"></div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {market.items.map(stock => <PriceCard key={stock.id} stock={stock} market={market} />)}
            </div>
            <StockPages market={market} />
      </div>
    </div>
  );
}

export default PriceList;

PriceCard.propTypes = {
  stock: PropTypes.object,
  market: PropTypes.object
}
