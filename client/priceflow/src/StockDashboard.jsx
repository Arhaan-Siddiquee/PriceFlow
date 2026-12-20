import PropTypes from "prop-types";

import { Layers, Landmark, ChartColumn } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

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
  const nse = stocks.filter((s) => s.exchange === "NSE").length;
  const categoryData = stocks.reduce((acc, med) => {
    const category = med.series || "Uncategorized";
    acc[category] = (acc[category] || 0) + 1;
    return acc;
  }, {});

  const chartData = Object.entries(categoryData).map(([name, value]) => ({
    name,
    value,
  }));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Stock listings"
          value={total}
          icon={Layers}
          description="Matching both filters"
        />
        <StatCard title="NSE" value={nse} icon={Landmark} description="On this page" />
        <StatCard title="BSE" value={stocks.length - nse} icon={Landmark} description="On this page" />
        <StatCard
          title="Categories"
          value={Object.keys(categoryData).length}
          icon={ChartColumn}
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
              <Bar dataKey="value" fill="#bded78" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

StatCard.propTypes = {
  title: PropTypes.string,
  value: PropTypes.node,
  icon: PropTypes.elementType,
  description: PropTypes.string,
};
StockDashboard.propTypes = {
  stocks: PropTypes.array,
  total: PropTypes.number,
};
export default StockDashboard;
