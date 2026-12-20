import { NavLink, useLocation } from "react-router-dom";
import {
  BarChart3,
  ChartCandlestick,
  Layers,
  Radio,
  ShieldCheck,
  LogOut,
  ClipboardList,
  LayoutDashboard,
  FileChartColumn,
} from "lucide-react";
import Navbar from "./landingpage/Navbar";
import { logout } from "./api";
import PropTypes from "prop-types";
const dashboard = ["dashboard", "Dashboard", LayoutDashboard];
const compliance = ["compliance", "Compliance", ShieldCheck];
const sections = {
  client: [
    dashboard,
    ["products", "Stocks", ChartCandlestick],
    ["invoices", "Signals", Radio],
    ["orders", "Orders", ClipboardList],
    compliance,
  ],
  admin: [
    dashboard,
    ["pricelist", "Stocks", Layers],
    ["pricing", "Pricing", ChartCandlestick],
    ["analytics", "Analytics", BarChart3],
    ["reports", "Reports", FileChartColumn],
    compliance,
  ],
};
export default function Workspace({ role, children }) {
  const { pathname } = useLocation();
  return (
    <div className="desk">
      <header>
        <Navbar />
        <nav aria-label="Workspace">
          {sections[role].map(([path, name, Icon]) => (
            <NavLink key={path} to={"/" + role + "/" + path}>
              <Icon size={16} />
              {name}
              {["compliance", "orders"].includes(path) && <sup>Demo</sup>}
            </NavLink>
          ))}
        </nav>
        <button onClick={logout} className="out" title="Sign out">
          <LogOut size={16} />
          Sign out
        </button>
      </header>
      <main key={pathname}>{children}</main>
    </div>
  );
}
Workspace.propTypes = { role: PropTypes.string.isRequired, children: PropTypes.node };
