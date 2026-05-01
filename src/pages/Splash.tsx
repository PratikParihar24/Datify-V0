import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

const Splash = () => {
  const navigate = useNavigate();
  const { isLoggedIn, isSetupComplete, loading } = useAuth();

  useEffect(() => {
    const timer = setTimeout(() => {
      if (loading) return;
      if (!isLoggedIn) navigate("/auth", { replace: true });
      else if (!isSetupComplete) navigate("/setup", { replace: true });
      else navigate("/home", { replace: true });
    }, 2000);
    return () => clearTimeout(timer);
  }, [loading, isLoggedIn, isSetupComplete, navigate]);

  // If still loading after 2s, wait for auth
  useEffect(() => {
    if (!loading) return;
    const id = setTimeout(() => {
      if (!isLoggedIn) navigate("/auth", { replace: true });
      else if (!isSetupComplete) navigate("/setup", { replace: true });
      else navigate("/home", { replace: true });
    }, 4000);
    return () => clearTimeout(id);
  }, [loading, isLoggedIn, isSetupComplete, navigate]);

  return (
    <div className="app-container flex flex-col items-center justify-center min-h-screen bg-warm-white">
      <div className="animate-fade-in text-center">
        <h1 className="text-5xl font-extrabold text-primary tracking-tight mb-3">Datify</h1>
        <p className="text-muted-foreground text-base">Comfort first. Connection always.</p>
      </div>
    </div>
  );
};

export default Splash;
