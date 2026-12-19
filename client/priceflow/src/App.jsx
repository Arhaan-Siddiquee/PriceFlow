import {lazy,Suspense} from "react";
import {useData} from "./api";
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from "react-router-dom";
import Sidebar from "./admin/components/Sidebar";
const Dashboard = lazy(()=>import("./admin/pages/Dashboard"));
const Pricing = lazy(()=>import("./admin/pages/Pricing"));
const Compliance = lazy(()=>import("./admin/pages/Compliance"));
const Analytics = lazy(()=>import("./admin/pages/Analytics"));
const Reports = lazy(()=>import("./admin/pages/Reports"));
import LandingPage from "./landingpage/LandingPage";
import AdminSignin from "./landingpage/signin/AdminSignin";
import ClientSignin from "./landingpage/signin/ClientSignin";
import AdminSignup from "./landingpage/signup/AdminSignup";
import ClientSignup from "./landingpage/signup/ClientSignup";
const ClientDashboard = lazy(()=>import("./clientportal/pages/ClientDashboard"));
import Navbar from "./landingpage/Navbar";
const CliCompliance = lazy(()=>import("./clientportal/pages/CliCompliance"));
const Invoices = lazy(()=>import("./clientportal/pages/Invoices"));
const Orders = lazy(()=>import("./clientportal/pages/Orders"));
const Products = lazy(()=>import("./clientportal/pages/Products"));
import CliSidebar from "./clientportal/components/CliSidebar";
const PriceList = lazy(()=>import("./admin/pages/PriceList"));

function App() {
  return (
    <Router>
      <Suspense fallback="Loading…"><RouteWithNavbar /></Suspense>
    </Router>
  );
}

function RouteWithNavbar() {
  const location = useLocation(); // Now inside the Router

  const role = location.pathname.match(/^\/(admin|client)(?:\/|$)/i)?.[1].toLowerCase()
  const session = useData(role ? "session" : null)
  if(role && session.loading) return "Checking session…"
  if(role && session.error) return <button onClick={session.refresh}>{session.error} · Retry</button>
  if(role && session.data?.role !== role) return <Navigate replace to={"/signin/"+role} />
  return (
    <>
      {/* Render Navbar only if the current path is the homepage ("/") */}
      {location.pathname === "/" && <Navbar />}
      
      <Routes>
        {/* Landing page */}
        <Route path="/" element={<LandingPage />} />

        {/* Authentication */}
        <Route path="/signin/admin" element={<AdminSignin />} />
        <Route path="/signin/client" element={<ClientSignin />} />
        <Route path="/signup/admin" element={<AdminSignup />} />
        <Route path="/signup/client" element={<ClientSignup />} />

        {/* Admin Panel (Sidebar Persistent) */}
        <Route
          path="/admin/*"
          element={
            <div className="flex">
              <Sidebar />
              <div className="flex-1 bg-gray-100 p-6">
                <Routes>
                  <Route path="*" element={<Navigate replace to={"/"+role+"/dashboard"} />} />
                  <Route path="dashboard" element={<Dashboard />} />
                  <Route path="pricing" element={<Pricing />} />
                  <Route path="compliance" element={<Compliance />} />
                  <Route path="analytics" element={<Analytics />} />
                  <Route path="reports" element={<Reports />} />
                  <Route path="PriceList" element={<PriceList />} />
                </Routes>
              </div>
            </div>
          }
        />

        {/* Client Panel (Sidebar Persistent) */}
        <Route
          path="/client/*"
          element={
            <div className="flex">
              <CliSidebar />
              <div className="flex-1 bg-gray-100 p-6">
                <Routes>
                  <Route path="*" element={<Navigate replace to={"/"+role+"/dashboard"} />} />
                  <Route path="dashboard" element={<ClientDashboard />} />
                  <Route path="compliance" element={<CliCompliance />} />
                  <Route path="invoices" element={<Invoices />} />
                  <Route path="orders" element={<Orders />} />
                  <Route path="products" element={<Products />} />
                </Routes>
              </div>
            </div>
          }
        />
      <Route path="*" element={<Navigate replace to="/" />} />
      </Routes>
    </>
  );
}

export default App;
