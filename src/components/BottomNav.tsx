import { useLocation, useNavigate } from "react-router-dom";
import { Home, Compass, MessageCircle, User } from "lucide-react";
import { useEffect, useState } from "react";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";

const navItems = [
  { path: "/home", icon: Home, label: "Home" },
  { path: "/quests", icon: Compass, label: "Quests" },
  { path: "/chat", icon: MessageCircle, label: "Chat" },
  { path: "/profile", icon: User, label: "Profile" },
];

const HIDDEN_ROUTES = ["/", "/auth", "/setup", "/setup/vibe-test", "/setup/vibe-result"];

const BottomNav = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { userProfile } = useAuth();
  const [pendingCount, setPendingCount] = useState(0);
  const path = location.pathname;

  useEffect(() => {
    if (!userProfile) return;
    const q = query(
      collection(db, "quests"), 
      where("receiverId", "==", userProfile.uid), 
      where("status", "==", "pending")
    );
    const unsub = onSnapshot(q, (snap) => {
      setPendingCount(snap.size);
    });
    return unsub;
  }, [userProfile]);

  if (HIDDEN_ROUTES.includes(path) || path.startsWith("/quests/active/") || path.startsWith("/chat/room/")) {
    return null;
  }

  return (
    <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] bg-[#0d0008]/80 backdrop-blur-2xl border-t border-white/5 z-50">
      <div className="flex justify-around py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        {navItems.map((item) => {
          const active = path === item.path || (item.path === "/profile" && path === "/profile/edit");
          const isQuests = item.path === "/quests";
          
          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={`flex flex-col items-center gap-1.5 px-4 transition-all duration-300 relative ${
                active ? "text-primary scale-110" : "text-white/30 hover:text-white/50"
              }`}
            >
              <div className="relative">
                <item.icon size={20} strokeWidth={active ? 2.5 : 2} />
                {isQuests && pendingCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-primary rounded-full border-2 border-[#0d0008] shadow-[0_0_10px_rgba(255,26,102,0.6)] animate-pulse" />
                )}
              </div>
              <span className={`text-[9px] font-bold uppercase tracking-widest ${active ? "opacity-100" : "opacity-40"}`}>{item.label}</span>
              {active && (
                <div className="absolute -bottom-1 w-1 h-1 bg-primary rounded-full shadow-[0_0_8px_rgba(255,26,102,0.8)]" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default BottomNav;
