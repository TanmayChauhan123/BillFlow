import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Subscriptions from "./pages/Subscriptions";
import Invoices from "./pages/Invoices";
import InvoiceDetails from "./pages/InvoiceDetails";
import SubscriptionDetails from "./pages/SubscriptionDetails";
import Alerts from "./pages/Alerts";
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<Dashboard />} />
            <Route
              path="/subscriptions/:id"
              element={<SubscriptionDetails />}
            />
            <Route path="/subscriptions" element={<Subscriptions />} />
            <Route path="/invoices/:id" element={<InvoiceDetails />} />
            <Route path="/invoices" element={<Invoices />} />
            <Route path="/alerts" element={<Alerts />} />
          </Route>

          <Route path="*" element={<Login />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
