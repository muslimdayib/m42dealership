import { AppLayout } from "@/components/AppLayout";
import { useModule } from "@/contexts/ModuleContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { LayoutGrid, Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function ModuleManager() {
  const { modules, toggleModule } = useModule();

  return (
    <AppLayout title="Module Manager">
      <div className="max-w-4xl space-y-6">
        <div>
          <h2 className="text-3xl tracking-tight font-bold">Module Manager</h2>
          <p className="text-muted-foreground">
            Enable or disable optional features and modules for your dealership.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map((mod) => (
            <Card key={mod.id} className={!mod.enabled ? "opacity-75 bg-muted/50" : ""}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <LayoutGrid className="w-5 h-5 text-primary" />
                    <CardTitle className="text-lg">{mod.title}</CardTitle>
                  </div>
                  {mod.permanent ? (
                    <Badge variant="secondary" className="gap-1 px-2 font-normal">
                      <Lock className="w-3 h-3" /> Always On
                    </Badge>
                  ) : (
                    <Switch
                      checked={mod.enabled}
                      onCheckedChange={() => toggleModule(mod.id)}
                    />
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <CardDescription>{mod.description}</CardDescription>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}
