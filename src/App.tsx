import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BranchProvider } from "@/contexts/BranchContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { RoleGuard } from "@/components/RoleGuard";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import Inventory from "./pages/Inventory";
import CarDetail from "./pages/CarDetail";
import Customers from "./pages/Customers";
import Sales from "./pages/Sales";
import Expenses from "./pages/Expenses";
import Repairs from "./pages/Repairs";
import Appointments from "./pages/Appointments";
import Users from "./pages/Users";
import Documents from "./pages/Documents";
import PublicShowroom from "./pages/PublicShowroom";
import PublicCarDetail from "./pages/PublicCarDetail";
import Contact from "./pages/Contact";
import Index from "./pages/Index";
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
            {/* Public site (no auth) */}
            <Route path="/" element={<Index />} />
            <Route path="/showroom" element={<PublicShowroom />} />
            <Route path="/showroom/:id" element={<PublicCarDetail />} />
            <Route path="/contact" element={<Contact />} />

            {/* Auth */}
            <Route path="/auth" element={<Auth />} />

            {/* Internal app — staff & up */}
            <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/inventory" element={<ProtectedRoute><Inventory /></ProtectedRoute>} />
            <Route path="/inventory/:id" element={<ProtectedRoute><CarDetail /></ProtectedRoute>} />
            <Route path="/customers" element={<ProtectedRoute><Customers /></ProtectedRoute>} />
            <Route path="/sales" element={<ProtectedRoute><Sales /></ProtectedRoute>} />
            <Route path="/appointments" element={<ProtectedRoute><Appointments /></ProtectedRoute>} />

            {/* Manager + Admin only */}
            <Route path="/expenses" element={<RoleGuard allow={["admin", "manager"]}><Expenses /></RoleGuard>} />
            <Route path="/repairs" element={<RoleGuard allow={["admin", "manager"]}><Repairs /></RoleGuard>} />
            <Route path="/documents" element={<RoleGuard allow={["admin", "manager"]}><Documents /></RoleGuard>} />

            {/* Admin only */}
            <Route path="/users" element={<RoleGuard allow={["admin"]}><Users /></RoleGuard>} />

            <Route path="*" element={<NotFound />} />
          </Routes>
        </BranchProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
