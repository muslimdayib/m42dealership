import { Navigate } from "react-router-dom";

// Public landing page → public showroom for non-staff visitors.
const Index = () => <Navigate to="/showroom" replace />;
export default Index;
