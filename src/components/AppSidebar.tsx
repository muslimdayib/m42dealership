import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { LayoutDashboard, Car, Users, DollarSign, Receipt, Wrench, LogOut, Calendar, ShieldCheck, Globe, FileText, Settings as SettingsIcon, Building2, BarChart3, Wallet, CreditCard, Truck, UserCog } from "lucide-react";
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
  useSidebar,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, AppRole } from "@/hooks/useAuth";

interface NavItem { title: string; url: string; icon: any; allow: AppRole[] }

const items: NavItem[] = [
  { title: "Dashboard", url: "/admin/dashboard", icon: LayoutDashboard, allow: ["admin", "manager", "staff"] },
  { title: "Inventory", url: "/admin/inventory", icon: Car, allow: ["admin", "manager", "staff"] },
  { title: "Customers", url: "/admin/customers", icon: Users, allow: ["admin", "manager", "staff"] },
  { title: "Sales", url: "/admin/sales", icon: DollarSign, allow: ["admin", "manager", "staff"] },
  { title: "Installments", url: "/admin/installments", icon: CreditCard, allow: ["admin", "manager"] },
  { title: "Invoices", url: "/admin/invoices", icon: FileText, allow: ["admin", "manager"] },
  { title: "Appointments", url: "/admin/appointments", icon: Calendar, allow: ["admin", "manager", "staff"] },
  { title: "Business Expenses", url: "/admin/business-expenses", icon: Building2, allow: ["admin", "manager"] },
  { title: "Repairs", url: "/admin/repairs", icon: Wrench, allow: ["admin", "manager"] },
  { title: "Auctions", url: "/admin/auctions", icon: Truck, allow: ["admin", "manager"] },
  { title: "HR & Staff", url: "/admin/hr", icon: UserCog, allow: ["admin", "manager"] },
  { title: "Reports", url: "/admin/reports", icon: BarChart3, allow: ["admin", "manager"] },
  { title: "Budgets", url: "/admin/budgets", icon: Wallet, allow: ["admin", "manager"] },
  { title: "Documents", url: "/admin/documents", icon: FileText, allow: ["admin", "manager"] },
];

const adminItems: NavItem[] = [
  { title: "Users & Roles", url: "/admin/users", icon: ShieldCheck, allow: ["admin"] },
  { title: "Business Settings", url: "/admin/settings", icon: SettingsIcon, allow: ["admin", "manager"] },
];

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const location = useLocation();
  const navigate = useNavigate();
  const { user, roles, isAdmin } = useAuth();

  const isActive = (path: string) =>
    path === "/admin/dashboard" ? location.pathname === "/admin/dashboard" : location.pathname.startsWith(path);

  const visible = items.filter((it) => roles.some((r) => it.allow.includes(r)));

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border">
      <SidebarHeader className="p-4 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-gradient-gold flex items-center justify-center shadow-gold flex-shrink-0">
            <Car className="w-5 h-5 text-primary-foreground" strokeWidth={2.5} />
          </div>
          {!collapsed && (
            <div className="overflow-hidden">
              <h2 className="font-display font-bold text-gold text-lg leading-tight">M42 Motors</h2>
              <p className="text-xs text-muted-foreground">Dealership OS</p>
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
                  <SidebarMenuButton asChild isActive={isActive(item.url)}>
                    <NavLink to={item.url} end={item.url === "/admin/dashboard"}>
                      <item.icon className="w-4 h-4" />
                      {!collapsed && <span>{item.title}</span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {isAdmin && (
          <SidebarGroup>
            <SidebarGroupLabel>Admin</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {adminItems.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild isActive={isActive(item.url)}>
                      <NavLink to={item.url}>
                        <item.icon className="w-4 h-4" />
                        {!collapsed && <span>{item.title}</span>}
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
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
          <div className="px-2 py-1.5 mb-2">
            <p className="text-xs text-muted-foreground truncate">{user.email}</p>
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground/70">
              Admin
            </p>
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
