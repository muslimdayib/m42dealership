import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BranchProvider } from "@/contexts/BranchContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { RoleGuard } from "@/components/RoleGuard";
import Auth from "./pages/Auth";
import AuthCallback from "./pages/AuthCallback";
import Dashboard from "./pages/Dashboard";
import Inventory from "./pages/Inventory";
import CarDetail from "./pages/CarDetail";
import Customers from "./pages/Customers";
import CustomerDetail from "./pages/CustomerDetail";
import Sales from "./pages/Sales";
import SaleDetail from "./pages/SaleDetail";
// Car Expenses page removed — costs now flow through Repairs/Auction/Tasks
import Repairs from "./pages/Repairs";
import RepairDetail from "./pages/RepairDetail";
import BusinessExpenses from "./pages/BusinessExpenses";
import Reports from "./pages/Reports";
import Budgets from "./pages/Budgets";
import Appointments from "./pages/Appointments";
import Users from "./pages/Users";
import Documents from "./pages/Documents";
import Settings from "./pages/Settings";
import Installments from "./pages/Installments";
import InstallmentDetail from "./pages/InstallmentDetail";
import Invoices from "./pages/Invoices";
import Auctions from "./pages/Auctions";
import Employees from "./pages/Employees";
import EmployeeDetail from "./pages/EmployeeDetail";
import AuctionSources from "./pages/AuctionSources";
import AuctionDetail from "./pages/AuctionDetail";
import PublicShowroom from "./pages/PublicShowroom";
import PublicCarDetail from "./pages/PublicCarDetail";
import Contact from "./pages/Contact";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner richColors position="top-right" />
      <BrowserRouter>
        <BranchProvider>
          <Routes>
            {/* Public site (no auth) — showroom is the homepage */}
            <Route path="/" element={<PublicShowroom />} />
            <Route path="/showroom" element={<Navigate to="/" replace />} />
            <Route path="/showroom/:id" element={<PublicCarDetail />} />
            <Route path="/contact" element={<Contact />} />

            {/* Auth */}
            <Route path="/auth" element={<Auth />} />
            <Route path="/auth/callback" element={<AuthCallback />} />

            {/* Admin app — all under /admin */}
            <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="/admin/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/admin/inventory" element={<ProtectedRoute><Inventory /></ProtectedRoute>} />
            <Route path="/admin/inventory/:id" element={<ProtectedRoute><CarDetail /></ProtectedRoute>} />
            <Route path="/admin/customers" element={<ProtectedRoute><Customers /></ProtectedRoute>} />
            <Route path="/admin/customers/:id" element={<ProtectedRoute><CustomerDetail /></ProtectedRoute>} />
            <Route path="/admin/sales" element={<ProtectedRoute><Sales /></ProtectedRoute>} />
            <Route path="/admin/sales/:id" element={<ProtectedRoute><SaleDetail /></ProtectedRoute>} />
            <Route path="/admin/appointments" element={<ProtectedRoute><Appointments /></ProtectedRoute>} />

            {/* Manager + Admin only */}
            <Route path="/admin/expenses" element={<Navigate to="/admin/business-expenses" replace />} />
            <Route path="/admin/repairs" element={<RoleGuard allow={["admin", "manager"]}><Repairs /></RoleGuard>} />
            <Route path="/admin/documents" element={<RoleGuard allow={["admin", "manager"]}><Documents /></RoleGuard>} />

            {/* Admin only */}
            <Route path="/admin/users" element={<RoleGuard allow={["admin"]}><Users /></RoleGuard>} />
            <Route path="/admin/settings" element={<RoleGuard allow={["admin", "manager"]}><Settings /></RoleGuard>} />

            {/* Legacy redirects from old top-level admin paths */}
            <Route path="/dashboard" element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="/inventory" element={<Navigate to="/admin/inventory" replace />} />
            <Route path="/inventory/:id" element={<Navigate to="/admin/inventory" replace />} />
            <Route path="/admin/repairs/:id" element={<RoleGuard allow={["admin", "manager"]}><RepairDetail /></RoleGuard>} />
            <Route path="/admin/business-expenses" element={<RoleGuard allow={["admin", "manager"]}><BusinessExpenses /></RoleGuard>} />
            <Route path="/admin/reports" element={<RoleGuard allow={["admin", "manager"]}><Reports /></RoleGuard>} />
            <Route path="/admin/budgets" element={<RoleGuard allow={["admin", "manager"]}><Budgets /></RoleGuard>} />
            <Route path="/customers" element={<Navigate to="/admin/customers" replace />} />
            <Route path="/sales" element={<Navigate to="/admin/sales" replace />} />
            <Route path="/appointments" element={<Navigate to="/admin/appointments" replace />} />
            <Route path="/expenses" element={<Navigate to="/admin/business-expenses" replace />} />
            <Route path="/repairs" element={<Navigate to="/admin/repairs" replace />} />
            <Route path="/documents" element={<Navigate to="/admin/documents" replace />} />
            <Route path="/admin/installments" element={<RoleGuard allow={["admin", "manager"]}><Installments /></RoleGuard>} />
            <Route path="/admin/installments/:id" element={<RoleGuard allow={["admin", "manager"]}><InstallmentDetail /></RoleGuard>} />
            <Route path="/admin/invoices" element={<RoleGuard allow={["admin", "manager"]}><Invoices /></RoleGuard>} />
            <Route path="/admin/auctions" element={<RoleGuard allow={["admin", "manager"]}><Auctions /></RoleGuard>} />
            <Route path="/admin/auctions/:id" element={<RoleGuard allow={["admin", "manager"]}><AuctionDetail /></RoleGuard>} />
            <Route path="/admin/auction-sources" element={<RoleGuard allow={["admin", "manager"]}><AuctionSources /></RoleGuard>} />
            <Route path="/admin/hr" element={<RoleGuard allow={["admin", "manager"]}><Employees /></RoleGuard>} />
            <Route path="/admin/hr/:id" element={<RoleGuard allow={["admin", "manager"]}><EmployeeDetail /></RoleGuard>} />
            <Route path="/users" element={<Navigate to="/admin/users" replace />} />

            <Route path="*" element={<NotFound />} />
          </Routes>
        </BranchProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
