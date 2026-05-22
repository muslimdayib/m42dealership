import React, { createContext, useContext, useEffect, useState, ReactNode } from "react";

export interface AppModule {
  id: string;
  title: string;
  description: string;
  permanent: boolean;
  enabled: boolean;
}

const defaultModules: AppModule[] = [
  { id: "dashboard", title: "Dashboard", description: "Main overview and stats", permanent: true, enabled: true },
  { id: "inventory", title: "Inventory", description: "Manage cars and vehicles", permanent: true, enabled: true },
  { id: "customers", title: "Customers", description: "Client CRM", permanent: true, enabled: true },
  { id: "sales", title: "Sales", description: "Sales records and transactions", permanent: true, enabled: true },
  { id: "appointments", title: "Appointments", description: "Schedule test drives and visits", permanent: true, enabled: true },
  { id: "installments", title: "Installments", description: "Payment plans and schedules", permanent: false, enabled: true },
  { id: "invoices", title: "Invoices", description: "Billing and receipts", permanent: false, enabled: true },
  { id: "expenses", title: "Business Expenses", description: "Track operational costs", permanent: false, enabled: true },
  { id: "repairs", title: "Repairs", description: "Car maintenance and fixes", permanent: false, enabled: true },
  { id: "auctions", title: "Auctions", description: "Auction records", permanent: false, enabled: true },
  { id: "hr", title: "HR & Staff", description: "Manage employees", permanent: false, enabled: true },
  { id: "reports", title: "Reports", description: "Analytics and reporting", permanent: false, enabled: true },
  { id: "budgets", title: "Budgets", description: "Financial planning", permanent: false, enabled: true },
  { id: "documents", title: "Documents", description: "File management", permanent: false, enabled: true },
  { id: "diagnostics", title: "Car Diagnostics", description: "Track hidden car problems", permanent: false, enabled: true },
  { id: "suppliers", title: "Suppliers", description: "Auction houses, dealers, importers", permanent: false, enabled: true },
  { id: "marketing", title: "Marketing", description: "Track listings and leads", permanent: false, enabled: true },
  { id: "tasks", title: "Tasks", description: "Task assignment & workflow", permanent: false, enabled: true },
];

interface ModuleContextValue {
  modules: AppModule[];
  toggleModule: (id: string) => void;
  isEnabled: (id: string) => boolean;
}

const ModuleContext = createContext<ModuleContextValue | undefined>(undefined);

const STORAGE_KEY = "dealership.modules_state";

export function ModuleProvider({ children }: { children: ReactNode }) {
  const [modules, setModules] = useState<AppModule[]>([]);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as Record<string, boolean>;
        const loadedModules = defaultModules.map((m) => ({
          ...m,
          enabled: m.permanent ? true : (parsed[m.id] ?? m.enabled),
        }));
        setModules(loadedModules);
      } catch (e) {
        console.error("Failed to parse stored modules", e);
        setModules(defaultModules);
      }
    } else {
      setModules(defaultModules);
    }
  }, []);

  const toggleModule = (id: string) => {
    setModules((prev) => {
      const updated = prev.map((m) => {
        if (m.id === id && !m.permanent) {
          return { ...m, enabled: !m.enabled };
        }
        return m;
      });

      // Save non-permanent enabled states
      const stateToSave: Record<string, boolean> = {};
      updated.forEach((m) => {
        if (!m.permanent) stateToSave[m.id] = m.enabled;
      });
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stateToSave));

      return updated;
    });
  };

  const isEnabled = (id: string) => {
    const mod = modules.find((m) => m.id === id);
    return mod ? mod.enabled : false;
  };

  return (
    <ModuleContext.Provider value={{ modules, toggleModule, isEnabled }}>
      {children}
    </ModuleContext.Provider>
  );
}

export function useModule() {
  const ctx = useContext(ModuleContext);
  if (!ctx) throw new Error("useModule must be used within ModuleProvider");
  return ctx;
}
