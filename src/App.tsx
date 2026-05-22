import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BranchProvider } from "@/contexts/BranchContext";
import { ModuleProvider } from "@/contexts/ModuleContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { RoleGuard, PermissionGuard } from "@/components/RoleGuard";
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
import ModuleManager from "./pages/ModuleManager";
import Diagnostics from "./pages/Diagnostics";
import Suppliers from "./pages/Suppliers";
import Marketing from "./pages/Marketing";
import Tasks from "./pages/Tasks";
import TaskDetail from "./pages/TaskDetail";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30 * 1000, // 30 seconds — prevents auto refetch
      refetchOnWindowFocus: false, // VERY IMPORTANT — stops reload on tab focus
      refetchOnMount: false, // Don't refetch if data is fresh
      retry: 1,
    },
  },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner richColors position="top-right" />
      <BrowserRouter>
        <BranchProvider>
          <ModuleProvider>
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
            <Route path="/admin/repairs" element={<PermissionGuard permission="manage_repairs"><Repairs /></PermissionGuard>} />
            <Route path="/admin/documents" element={<PermissionGuard permission="manage_finance"><Documents /></PermissionGuard>} />

            {/* Admin only */}
            <Route path="/admin/users" element={<PermissionGuard permission="manage_users"><Users /></PermissionGuard>} />
            <Route path="/admin/settings" element={<PermissionGuard permission="manage_settings"><Settings /></PermissionGuard>} />
            <Route path="/admin/modules" element={<PermissionGuard permission="manage_users"><ModuleManager /></PermissionGuard>} />
            <Route path="/admin/diagnostics" element={<PermissionGuard permission="manage_repairs"><Diagnostics /></PermissionGuard>} />
            <Route path="/admin/suppliers" element={<PermissionGuard permission="edit_inventory"><Suppliers /></PermissionGuard>} />
            <Route path="/admin/marketing" element={<PermissionGuard permission="manage_marketing"><Marketing /></PermissionGuard>} />
            <Route path="/admin/tasks" element={<ProtectedRoute><Tasks /></ProtectedRoute>} />
            <Route path="/admin/tasks/:id" element={<ProtectedRoute><TaskDetail /></ProtectedRoute>} />

            {/* Legacy redirects from old top-level admin paths */}
            <Route path="/dashboard" element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="/inventory" element={<Navigate to="/admin/inventory" replace />} />
            <Route path="/inventory/:id" element={<Navigate to="/admin/inventory" replace />} />
            <Route path="/admin/repairs/:id" element={<PermissionGuard permission="manage_repairs"><RepairDetail /></PermissionGuard>} />
            <Route path="/admin/business-expenses" element={<PermissionGuard permission="manage_finance"><BusinessExpenses /></PermissionGuard>} />
            <Route path="/admin/reports" element={<PermissionGuard permission="view_reports"><Reports /></PermissionGuard>} />
            <Route path="/admin/budgets" element={<PermissionGuard permission="manage_finance"><Budgets /></PermissionGuard>} />
            <Route path="/customers" element={<Navigate to="/admin/customers" replace />} />
            <Route path="/sales" element={<Navigate to="/admin/sales" replace />} />
            <Route path="/appointments" element={<Navigate to="/admin/appointments" replace />} />
            <Route path="/expenses" element={<Navigate to="/admin/business-expenses" replace />} />
            <Route path="/repairs" element={<Navigate to="/admin/repairs" replace />} />
            <Route path="/documents" element={<Navigate to="/admin/documents" replace />} />
            <Route path="/admin/installments" element={<PermissionGuard permission="manage_finance"><Installments /></PermissionGuard>} />
            <Route path="/admin/installments/:id" element={<PermissionGuard permission="manage_finance"><InstallmentDetail /></PermissionGuard>} />
            <Route path="/admin/invoices" element={<PermissionGuard permission="manage_finance"><Invoices /></PermissionGuard>} />
            <Route path="/admin/auctions" element={<PermissionGuard permission="edit_inventory"><Auctions /></PermissionGuard>} />
            <Route path="/admin/auctions/:id" element={<PermissionGuard permission="edit_inventory"><AuctionDetail /></PermissionGuard>} />
            <Route path="/admin/auction-sources" element={<PermissionGuard permission="edit_inventory"><AuctionSources /></PermissionGuard>} />
            <Route path="/admin/hr" element={<PermissionGuard permission="manage_hr"><Employees /></PermissionGuard>} />
            <Route path="/admin/hr/:id" element={<PermissionGuard permission="manage_hr"><EmployeeDetail /></PermissionGuard>} />
            <Route path="/users" element={<Navigate to="/admin/users" replace />} />

            <Route path="*" element={<NotFound />} />
          </Routes>
          </ModuleProvider>
        </BranchProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
