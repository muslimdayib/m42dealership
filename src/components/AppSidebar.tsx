import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { LayoutDashboard, Car, Users, DollarSign, Receipt, Wrench, LogOut, Calendar, ShieldCheck, Globe, FileText, Settings as SettingsIcon, Building2, BarChart3, Wallet, CreditCard, Truck, UserCog, ShieldAlert, Megaphone, LayoutGrid, CheckSquare, ChevronRight, Settings2 } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  SidebarMenuSub,
  SidebarMenuSubItem,
  SidebarMenuSubButton,
  useSidebar,
} from "@/components/ui/sidebar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useModule } from "@/contexts/ModuleContext";
import type { Permission } from "@/lib/permissions";

interface NavItem {
  title: string;
  url: string;
  icon: any;
  /** Permission required to see this item. If undefined, any authenticated user sees it. */
  permission?: Permission;
  moduleId: string;
}

const items: NavItem[] = [
  { title: "Dashboard", url: "/admin/dashboard", icon: LayoutDashboard, moduleId: "dashboard" },
  { title: "Inventory", url: "/admin/inventory", icon: Car, permission: "view_inventory", moduleId: "inventory" },
  { title: "Customers", url: "/admin/customers", icon: Users, permission: "manage_sales", moduleId: "customers" },
  { title: "Sales", url: "/admin/sales", icon: DollarSign, permission: "manage_sales", moduleId: "sales" },
  { title: "Tasks", url: "/admin/tasks", icon: CheckSquare, permission: "manage_tasks", moduleId: "tasks" },
  { title: "Installments", url: "/admin/installments", icon: CreditCard, permission: "manage_finance", moduleId: "installments" },
  { title: "Invoices", url: "/admin/invoices", icon: FileText, permission: "manage_finance", moduleId: "invoices" },
  { title: "Appointments", url: "/admin/appointments", icon: Calendar, permission: "manage_appointments", moduleId: "appointments" },
  { title: "Business Expenses", url: "/admin/business-expenses", icon: Building2, permission: "manage_finance", moduleId: "expenses" },
  { title: "Repairs", url: "/admin/repairs", icon: Wrench, permission: "manage_repairs", moduleId: "repairs" },
  { title: "Auctions", url: "/admin/auctions", icon: Truck, permission: "edit_inventory", moduleId: "auctions" },
  { title: "Suppliers", url: "/admin/suppliers", icon: Truck, permission: "edit_inventory", moduleId: "suppliers" },
  { title: "Marketing", url: "/admin/marketing", icon: Megaphone, permission: "manage_marketing", moduleId: "marketing" },
  { title: "Car Diagnostics", url: "/admin/diagnostics", icon: ShieldAlert, permission: "manage_repairs", moduleId: "diagnostics" },
  { title: "HR & Staff", url: "/admin/hr", icon: UserCog, permission: "manage_hr", moduleId: "hr" },
  { title: "Reports", url: "/admin/reports", icon: BarChart3, permission: "view_reports", moduleId: "reports" },
  { title: "Budgets", url: "/admin/budgets", icon: Wallet, permission: "manage_finance", moduleId: "budgets" },
  { title: "Documents", url: "/admin/documents", icon: FileText, permission: "manage_finance", moduleId: "documents" },
];

const adminItems: NavItem[] = [
  { title: "Users & Roles", url: "/admin/users", icon: ShieldCheck, permission: "manage_users", moduleId: "dashboard" },
  { title: "Business Settings", url: "/admin/settings", icon: SettingsIcon, permission: "manage_settings", moduleId: "dashboard" },
  { title: "Module Manager", url: "/admin/modules", icon: LayoutGrid, permission: "manage_users", moduleId: "dashboard" },
];

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const location = useLocation();
  const navigate = useNavigate();
  const { user, roles, isAdmin, hasPermission, profile } = useAuth();
  const { isEnabled } = useModule();

  const isActive = (path: string) =>
    path === "/admin/dashboard" ? location.pathname === "/admin/dashboard" : location.pathname.startsWith(path);

  // Filter nav items by permission and module enabled state
  const visible = items.filter((it) => {
    // Check module enabled
    if (!isEnabled(it.moduleId)) return false;
    // If no permission required, show to all authenticated users
    if (!it.permission) return true;
    // Check permission
    return hasPermission(it.permission);
  });

  // Filter admin items by permission
  const visibleAdminItems = adminItems.filter((it) => {
    if (!it.permission) return true;
    return hasPermission(it.permission);
  });

  // Determine display role label
  const roleLabel = roles.length > 0
    ? roles.map((r) => r.charAt(0).toUpperCase() + r.slice(1)).join(", ")
    : "No role";

  return (
    <Sidebar collapsible="icon" className="border-r border-white/5 bg-background/80 backdrop-blur-xl">
      <SidebarHeader className="p-4 border-b border-white/5">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-electric/10 border border-electric/30 flex items-center justify-center shadow-[0_0_15px_rgba(0,240,255,0.2)] animate-glow flex-shrink-0 relative overflow-hidden">
            <img src="/logo.png" alt="M42 Motors Logo" className="w-full h-full object-cover" onError={(e) => {
              e.currentTarget.style.display = 'none';
              const parent = e.currentTarget.parentElement;
              if (parent) {
                const icon = document.createElement('span');
                icon.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="text-electric"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>';
                parent.appendChild(icon.firstChild!);
              }
            }} />
          </div>
          {!collapsed && (
            <div className="overflow-hidden">
              <h2 className="font-display font-bold text-white text-lg leading-tight tracking-tight neon-glow">M42 Motors</h2>
              <p className="text-xs text-electric/70 font-medium tracking-widest uppercase">System OS</p>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Operations</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {visible.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <NavLink 
                      to={item.url} 
                      end={item.url === "/admin/dashboard"}
                      className={`flex items-center gap-2 w-full rounded-lg px-2 py-2 ${
                        isActive(item.url)
                          ? "text-electric bg-electric/10 border border-electric/20 shadow-[inset_0_0_10px_rgba(0,240,255,0.1)] translate-x-1"
                          : "text-muted-foreground hover:text-white hover:translate-x-1 hover:bg-white/5"
                      } transition-all duration-300`}
                    >
                      <item.icon className="w-[18px] h-[18px] transition-colors" />
                      {!collapsed && <span>{item.title}</span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {visibleAdminItems.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>Admin</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <Collapsible defaultOpen className="group/collapsible">
                  <SidebarMenuItem>
                    <CollapsibleTrigger asChild>
                      <SidebarMenuButton tooltip="Administration">
                        <Settings2 className="w-4 h-4" />
                        {!collapsed && <span>Administration</span>}
                        {!collapsed && <ChevronRight className="ml-auto w-4 h-4 transition-transform group-data-[state=open]/collapsible:rotate-90" />}
                      </SidebarMenuButton>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <SidebarMenuSub>
                        {visibleAdminItems.map((item) => (
                          <SidebarMenuSubItem key={item.title}>
                            <SidebarMenuSubButton asChild>
                              <NavLink 
                                to={item.url}
                                className={`flex items-center gap-2 w-full rounded-md px-2 py-1.5 ${
                                  isActive(item.url)
                                    ? "text-primary border-l-2 border-primary bg-primary/10 translate-x-0"
                                    : "text-muted-foreground hover:translate-x-1 hover:bg-muted/50"
                                } transition-all duration-200`}
                              >
                                <span>{item.title}</span>
                              </NavLink>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                        ))}
                      </SidebarMenuSub>
                    </CollapsibleContent>
                  </SidebarMenuItem>
                </Collapsible>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <NavLink to="/" target="_blank">
                    <Globe className="w-4 h-4" />
                    {!collapsed && <span>Public Showroom</span>}
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="p-3 border-t border-sidebar-border">
        {!collapsed && user && (
          <div className="flex items-center gap-3 px-2 py-2 mb-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-amber-600 flex items-center justify-center text-primary-foreground font-bold text-xs shadow-sm flex-shrink-0">
              {(profile?.full_name ?? user.email ?? "?").charAt(0).toUpperCase()}
            </div>
            <div className="overflow-hidden">
              <p className="text-xs font-semibold text-foreground truncate">{profile?.full_name ?? user.email}</p>
              <p className="text-[10px] uppercase tracking-wide text-primary">{roleLabel}</p>
            </div>
          </div>
        )}
        <Button
          variant="ghost"
          size={collapsed ? "icon" : "sm"}
          onClick={async () => {
            await supabase.auth.signOut();
            navigate("/", { replace: true });
          }}
          className="w-full justify-start"
        >
          <LogOut className="w-4 h-4" />
          {!collapsed && <span className="ml-2">Sign out</span>}
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}
