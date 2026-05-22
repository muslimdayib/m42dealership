import { useBranch } from "@/contexts/BranchContext";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MapPin } from "lucide-react";

export function BranchSwitcher() {
  const { branches, currentBranch, setCurrentBranch } = useBranch();
  if (!currentBranch) return null;

  return (
    <Select
      value={currentBranch.id}
      onValueChange={(id) => {
        const b = branches.find((br) => br.id === id);
        if (b) setCurrentBranch(b);
      }}
    >
      <SelectTrigger className="w-[200px] border-primary/20 bg-card">
        <MapPin className="w-4 h-4 text-primary mr-2" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {branches.map((b) => (
          <SelectItem key={b.id} value={b.id}>
            <div className="flex flex-col">
              <span className="font-medium">{b.name}</span>
              <span className="text-xs text-muted-foreground">{b.country} · {b.currency}</span>
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
