import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface Branch {
  id: string;
  name: string;
  country: string;
  currency: string;
}

interface BranchContextValue {
  branches: Branch[];
  currentBranch: Branch | null;
  setCurrentBranch: (b: Branch) => void;
  loading: boolean;
}

const BranchContext = createContext<BranchContextValue | undefined>(undefined);

const STORAGE_KEY = "dealership.currentBranchId";

export function BranchProvider({ children }: { children: ReactNode }) {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [currentBranch, setCurrent] = useState<Branch | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("branches").select("*").order("name");
      const list = (data as Branch[]) ?? [];
      setBranches(list);
      const stored = localStorage.getItem(STORAGE_KEY);
      const found = list.find((b) => b.id === stored) || list.find((b) => b.country === "USA") || list[0] || null;
      setCurrent(found);
      setLoading(false);
    })();
  }, []);

  const setCurrentBranch = (b: Branch) => {
    setCurrent(b);
    localStorage.setItem(STORAGE_KEY, b.id);
  };

  return (
    <BranchContext.Provider value={{ branches, currentBranch, setCurrentBranch, loading }}>
      {children}
    </BranchContext.Provider>
  );
}

export function useBranch() {
  const ctx = useContext(BranchContext);
  if (!ctx) throw new Error("useBranch must be used within BranchProvider");
  return ctx;
}
