import Workspace from "./Workspace";
import Auth from "./landingpage/Auth";
import "./workspace.css";
import { lazy, Suspense } from "react";
import { useData } from "./api";
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from "react-router-dom";
const Dashboard = lazy(() => import("./admin/pages/Dashboard"));
const Markets = lazy(() => import("./Markets"));
const Compliance = lazy(() => import("./admin/pages/Compliance"));
const Analytics = lazy(() => import("./admin/pages/Analytics"));
const Reports = lazy(() => import("./admin/pages/Reports"));
import LandingPage from "./landingpage/LandingPage";
const ClientDashboard = lazy(() => import("./clientportal/pages/ClientDashboard"));
const CliCompliance = lazy(() => import("./clientportal/pages/CliCompliance"));
const Invoices = lazy(() => import("./clientportal/pages/Invoices"));
const Orders = lazy(() => import("./clientportal/pages/Orders"));

function App() {
  return (
    <Router>
      <Suspense fallback={<div className="startup">Loading…</div>}>
        <RouteWithNavbar />
      </Suspense>
    </Router>
  );
}

function RouteWithNavbar() {
  const location = useLocation(); // Now inside the Router

  const role = location.pathname
    .toLowerCase()
    .match(/^\/(admin|client)(?:\/|$)/i)?.[1]
    .toLowerCase();
  const session = useData(role ? "session" : null);
  if (role && session.loading) return <div className="startup">Checking session…</div>;
  if (role && session.error) return <button onClick={session.refresh}>{session.error} · Retry</button>;
  if (role && session.data?.role !== role) return <Navigate replace to={"/signin/" + role + location.search} />;
  return (
    <>
      <Routes>
        {/* Landing page */}
        <Route path="/" element={<LandingPage />} />

        {/* Authentication */}
        <Route path="/signin/admin" element={<Auth key={location.pathname} />} />
        <Route path="/signin/client" element={<Auth key={location.pathname} />} />
        <Route path="/signup/admin" element={<Navigate replace to="/signin/admin" />} />
        <Route path="/signup/client" element={<Auth key={location.pathname} />} />

        {/* Admin Panel (Sidebar Persistent) */}
        <Route
          path="/admin/*"
          element={
            <Workspace role={role}>
              <Routes>
                <Route path="*" element={<Navigate replace to={"/" + role + "/dashboard"} />} />
                <Route path="dashboard" element={<Dashboard />} />
                <Route path="pricing" element={<Markets />} />
                <Route path="compliance" element={<Compliance />} />
                <Route path="analytics" element={<Analytics />} />
                <Route path="reports" element={<Reports />} />
                <Route path="PriceList" element={<Markets />} />
              </Routes>
            </Workspace>
          }
        />

        {/* Client Panel (Sidebar Persistent) */}
        <Route
          path="/client/*"
          element={
            <Workspace role={role}>
              <Routes>
                <Route path="*" element={<Navigate replace to={"/" + role + "/dashboard"} />} />
                <Route path="dashboard" element={<ClientDashboard />} />
                <Route path="compliance" element={<CliCompliance />} />
                <Route path="invoices" element={<Invoices />} />
                <Route path="orders" element={<Orders />} />
                <Route path="products" element={<Markets />} />
              </Routes>
            </Workspace>
          }
        />
        <Route path="*" element={<Navigate replace to="/" />} />
      </Routes>
    </>
  );
}

export default App;
