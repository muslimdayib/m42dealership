import { Navigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

/**
 * Root route. Authenticated staff/admin users go to the internal dashboard.
 * Everyone else lands on the public showroom.
 */
const Index = () => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }
  return <Navigate to={user ? "/dashboard" : "/showroom"} replace />;
};

export default Index;
