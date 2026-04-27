import { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: ReactNode;
  icon: ReactNode;
  trend?: string;
  variant?: "default" | "success" | "warning" | "destructive";
}

export function StatCard({ label, value, icon, trend, variant = "default" }: StatCardProps) {
  const variantClass = {
    default: "text-primary",
    success: "text-success",
    warning: "text-warning",
    destructive: "text-destructive",
  }[variant];

  return (
    <Card className="p-6 bg-gradient-surface border-border shadow-card hover:shadow-elegant transition-all">
      <div className="flex items-start justify-between mb-4">
        <p className="text-sm text-muted-foreground font-medium">{label}</p>
        <div className={cn("w-10 h-10 rounded-lg bg-secondary flex items-center justify-center", variantClass)}>
          {icon}
        </div>
      </div>
      <div className="space-y-1">
        <p className="font-display text-3xl font-bold tracking-tight">{value}</p>
        {trend && <p className="text-xs text-muted-foreground">{trend}</p>}
      </div>
    </Card>
  );
}
