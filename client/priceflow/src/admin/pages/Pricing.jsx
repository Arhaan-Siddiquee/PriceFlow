import {useStocks,record} from '../../api'
import StockPages from '../../StockPages'
import { FaSearch, FaEdit, FaChartLine, FaTag, FaHistory, FaPlus, FaFilter } from 'react-icons/fa';
import { Line } from 'react-chartjs-2';
import 'chart.js/auto';

const Pricing = () => {
  const market = useStocks(6)
  const {search,setSearch,selected,candles,last} = market
  const filter = ()=>market.setExchange(({ALL:'NSE',NSE:'BSE',BSE:'ALL'})[market.exchange])
  const add = ()=>last ? record(selected.id,last) : alert('Select a stock with a completed close first.')
  return (
    <div className="p-6 bg-gray-100 min-h-screen">
      <h1 className="text-3xl font-bold text-blue-800 mb-4">Pricing Management</h1>
      
      {/* Search & Filters */}
      <div className="flex items-center bg-white p-3 rounded-xl shadow-md mb-6">
        <FaSearch className="text-gray-500 mr-2" />
        <input
          type="text"
          placeholder="Search stocks"
          className="w-full outline-none"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <FaFilter title="Cycle exchange" onClick={filter} className="text-gray-500 ml-3 cursor-pointer" />
        <FaPlus title="Record manual signal" onClick={add} className="text-green-600 ml-3 cursor-pointer" />
      </div>
      
      {/* Pricing Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {market.items.map(stock => (
            <div key={stock.id} className="bg-white p-4 rounded-2xl shadow-lg cursor-pointer" onClick={() => market.select(stock.id)}>
              <div className="flex justify-between items-center">
                <h2 className="text-xl font-semibold text-gray-800">{stock.symbol}</h2>
                <FaEdit className="text-blue-600 cursor-pointer" />
              </div>
              <p className="text-gray-500 mt-1">{stock.exchange} · {stock.name}</p>
              <div className="flex justify-between items-center mt-4">
                <span className="text-2xl font-bold text-green-600">{selected?.id===stock.id && last ? '₹'+last.close : '—'}</span>
                <FaTag className="text-gray-500" />
              </div>
              <button className="mt-4 w-full bg-blue-500 text-white py-2 rounded-lg flex items-center justify-center">
                <FaHistory className="mr-2" /> View Price History
              </button>
            </div>
          ))}
      </div>
      
      <StockPages market={market} />
      <div className="mt-8 bg-white p-6 rounded-xl shadow-lg flex items-center">
        <FaChartLine className="text-blue-600 text-3xl mr-4" />
        <div>
          <h3 className="text-xl font-semibold text-gray-800">Price Trends & Insights</h3>
          <p className="text-gray-500">{market.error || (market.loading?'Loading…':market.exchange+' · Select a stock for daily closes. Use + to record a signal.')}</p>
        </div>
      </div>
      
      {/* Price History Chart */}
      {selected && last && (
        <div className="mt-8 bg-white p-6 rounded-xl shadow-lg">
          <h3 className="text-xl font-semibold text-gray-800 mb-4">Price History for {selected.name}</h3>
          <Line
            data={{
              labels: candles.map(c=>c.date),
              datasets: [
                {
                  label: 'Price Trend',
                  data: candles.map(c=>c.close),
                  borderColor: 'rgb(75, 192, 192)',
                  backgroundColor: 'rgba(75, 192, 192, 0.2)',
                },
              ],
            }}
          />
        </div>
      )}
    </div>
  );
};

export default Pricing;
