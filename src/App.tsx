import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate, useLocation } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import BottomNav from "@/components/BottomNav";
import LoadingSpinner from "@/components/LoadingSpinner";

import Splash from "@/pages/Splash";
import Auth from "@/pages/Auth";
import Setup from "@/pages/Setup";
import VibeTest from "@/pages/VibeTest";
import VibeResult from "@/pages/VibeResult";
import Home from "@/pages/Home";
import ProfileDetail from "@/pages/ProfileDetail";
import Quests from "@/pages/Quests";
import QuestRoom from "@/pages/QuestRoom";
import ChatInbox from "@/pages/ChatInbox";
import ChatRoom from "@/pages/ChatRoom";
import MyProfile from "@/pages/MyProfile";
import EditProfile from "@/pages/EditProfile";
import SettingsPage from "@/pages/Settings";
import NotFound from "@/pages/NotFound";

const queryClient = new QueryClient();

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { isLoggedIn, loading } = useAuth();
  if (loading) return <div className="app-container min-h-screen bg-warm-white"><LoadingSpinner /></div>;
  if (!isLoggedIn) return <Navigate to="/auth" replace />;
  return <>{children}</>;
};

const SetupGuard = ({ children }: { children: React.ReactNode }) => {
  const { isLoggedIn, isSetupComplete, loading } = useAuth();
  if (loading) return <div className="app-container min-h-screen bg-warm-white"><LoadingSpinner /></div>;
  if (!isLoggedIn) return <Navigate to="/auth" replace />;
  if (isSetupComplete) return <Navigate to="/home" replace />;
  return <>{children}</>;
};

const AuthenticatedGuard = ({ children }: { children: React.ReactNode }) => {
  const { isLoggedIn, isSetupComplete, loading } = useAuth();
  if (loading) return <div className="app-container min-h-screen bg-warm-white"><LoadingSpinner /></div>;
  if (!isLoggedIn) return <Navigate to="/auth" replace />;
  if (!isSetupComplete) return <Navigate to="/setup" replace />;
  return <>{children}</>;
};

import NotificationManager from "@/components/NotificationManager";

const AppRoutes = () => {
  return (
    <>
      <NotificationManager />
      <Routes>
        <Route path="/" element={<Splash />} />
        <Route path="/auth" element={<Auth />} />
        <Route path="/setup" element={<SetupGuard><Setup /></SetupGuard>} />
        <Route path="/setup/vibe-test" element={<SetupGuard><VibeTest /></SetupGuard>} />
        <Route path="/setup/vibe-result" element={<SetupGuard><VibeResult /></SetupGuard>} />
        <Route path="/home" element={<AuthenticatedGuard><Home /></AuthenticatedGuard>} />
        <Route path="/profile/:id" element={<AuthenticatedGuard><ProfileDetail /></AuthenticatedGuard>} />
        <Route path="/quests" element={<AuthenticatedGuard><Quests /></AuthenticatedGuard>} />
        <Route path="/quests/active/:id" element={<AuthenticatedGuard><QuestRoom /></AuthenticatedGuard>} />
        <Route path="/chat" element={<AuthenticatedGuard><ChatInbox /></AuthenticatedGuard>} />
        <Route path="/chat/room/:id" element={<AuthenticatedGuard><ChatRoom /></AuthenticatedGuard>} />
        <Route path="/profile" element={<AuthenticatedGuard><MyProfile /></AuthenticatedGuard>} />
        <Route path="/profile/edit" element={<AuthenticatedGuard><EditProfile /></AuthenticatedGuard>} />
        <Route path="/settings" element={<AuthenticatedGuard><SettingsPage /></AuthenticatedGuard>} />
        <Route path="/404" element={<NotFound />} />
        <Route path="*" element={<Navigate to="/404" replace />} />
      </Routes>
      <BottomNav />
    </>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
