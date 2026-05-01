import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { signOut, deleteUser } from "firebase/auth";
import { doc, updateDoc, deleteDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import ConfirmModal from "@/components/ConfirmModal";
import { ArrowLeft, Bell, Lock, UserX, LogOut, Trash2, Shield, Eye, EyeOff, MessageSquare, Heart, Gamepad2 } from "lucide-react";
import { toast } from "sonner";

const SettingsPage = () => {
  const { userProfile, firebaseUser } = useAuth();
  const navigate = useNavigate();
  const [showDelete, setShowDelete] = useState(false);
  const [loading, setLoading] = useState(false);

  // Initialize preferences from userProfile or defaults
  const [prefs, setPrefs] = useState({
    notifications: {
      matches: userProfile?.preferences?.notifications?.matches ?? true,
      messages: userProfile?.preferences?.notifications?.messages ?? true,
      quests: userProfile?.preferences?.notifications?.quests ?? true,
    },
    privacy: {
      incognito: userProfile?.preferences?.privacy?.incognito ?? false,
      readReceipts: userProfile?.preferences?.privacy?.readReceipts ?? true,
    }
  });

  const updatePreference = async (category: 'notifications' | 'privacy', key: string, value: boolean) => {
    if (!firebaseUser) return;
    
    const newPrefs = {
      ...prefs,
      [category]: {
        ...prefs[category],
        [key]: value
      }
    };
    
    setPrefs(newPrefs);
    
    try {
      await updateDoc(doc(db, "users", firebaseUser.uid), {
        preferences: newPrefs
      });
    } catch (err) {
      toast.error("Failed to save preference");
      // Revert local state on error
      setPrefs(prefs);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      navigate("/auth", { replace: true });
    } catch {
      toast.error("Failed to log out");
    }
  };

  const handleDelete = async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      // 1. Delete Firestore document
      await deleteDoc(doc(db, "users", firebaseUser.uid));
      // 2. Delete Auth user
      await deleteUser(firebaseUser);
      toast.success("Account deleted");
      navigate("/auth", { replace: true });
    } catch (err: any) {
      if (err.code === 'auth/requires-recent-login') {
        toast.error("Please log out and log in again to delete your account for security reasons.");
      } else {
        toast.error("Failed to delete account: " + err.message);
      }
    } finally {
      setLoading(false);
      setShowDelete(false);
    }
  };

  const Toggle = ({ active, onClick, label, subtitle, icon: Icon }: any) => (
    <div className="flex items-center justify-between py-3">
      <div className="flex items-center gap-3">
        {Icon && <div className="w-10 h-10 rounded-xl bg-card border border-border flex items-center justify-center text-primary shadow-sm"><Icon size={20} /></div>}
        <div>
          <p className="text-sm font-bold tracking-tight">{label}</p>
          {subtitle && <p className="text-[10px] text-muted-foreground leading-tight max-w-[200px] mt-0.5">{subtitle}</p>}
        </div>
      </div>
      <button 
        onClick={onClick} 
        className={`w-12 h-6 rounded-full transition-all relative ${active ? "bg-primary shadow-[0_0_10px_rgba(232,130,106,0.3)]" : "bg-muted"}`}
      >
        <div className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${active ? "translate-x-6" : "translate-x-0"}`} />
      </button>
    </div>
  );

  return (
    <div className="app-container min-h-screen bg-warm-white pb-24">
      {/* Header */}
      <div className="px-4 pt-4 mb-6">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate("/profile")} className="p-2 -ml-2 text-muted-foreground hover:text-primary transition"><ArrowLeft size={20} /></button>
          <h1 className="text-xl font-black tracking-tighter uppercase italic">Settings</h1>
        </div>
      </div>

      <div className="px-6 space-y-8 animate-fade-in">
        {/* Notifications Section */}
        <section>
          <div className="flex items-center gap-2 mb-4">
            <Bell size={16} className="text-primary" />
            <h2 className="text-xs font-black uppercase tracking-[0.2em] text-muted-foreground">Notifications</h2>
          </div>
          <div className="bg-card border border-border rounded-3xl p-4 shadow-xl space-y-2">
            <Toggle 
              label="New Matches" 
              active={prefs.notifications.matches} 
              onClick={() => updatePreference('notifications', 'matches', !prefs.notifications.matches)} 
              icon={Heart}
            />
            <div className="h-px bg-border/50 mx-2" />
            <Toggle 
              label="New Messages" 
              active={prefs.notifications.messages} 
              onClick={() => updatePreference('notifications', 'messages', !prefs.notifications.messages)} 
              icon={MessageSquare}
            />
            <div className="h-px bg-border/50 mx-2" />
            <Toggle 
              label="Quest Invites" 
              active={prefs.notifications.quests} 
              onClick={() => updatePreference('notifications', 'quests', !prefs.notifications.quests)} 
              icon={Gamepad2}
            />
          </div>
        </section>

        {/* Privacy Section */}
        <section>
          <div className="flex items-center gap-2 mb-4">
            <Shield size={16} className="text-primary" />
            <h2 className="text-xs font-black uppercase tracking-[0.2em] text-muted-foreground">Privacy</h2>
          </div>
          <div className="bg-card border border-border rounded-3xl p-4 shadow-xl space-y-2">
            <Toggle 
              label="Incognito Mode" 
              subtitle="Hide my profile from daily matches. You won't be shown to new people."
              active={prefs.privacy.incognito} 
              onClick={() => updatePreference('privacy', 'incognito', !prefs.privacy.incognito)} 
              icon={prefs.privacy.incognito ? EyeOff : Eye}
            />
            <div className="h-px bg-border/50 mx-2" />
            <Toggle 
              label="Read Receipts" 
              subtitle="Let others know when you've read their messages."
              active={prefs.privacy.readReceipts} 
              onClick={() => updatePreference('privacy', 'readReceipts', !prefs.privacy.readReceipts)} 
              icon={MessageSquare}
            />
          </div>
        </section>

        {/* Account Section */}
        <section>
          <div className="flex items-center gap-2 mb-4">
            <Lock size={16} className="text-primary" />
            <h2 className="text-xs font-black uppercase tracking-[0.2em] text-muted-foreground">Account</h2>
          </div>
          <div className="space-y-3">
            <button 
              onClick={handleLogout}
              className="w-full flex items-center justify-between p-4 rounded-2xl bg-card border border-border text-sm font-bold hover:bg-muted transition group shadow-lg"
            >
              <div className="flex items-center gap-3">
                <LogOut size={18} className="text-muted-foreground group-hover:text-primary transition" />
                <span>Log Out</span>
              </div>
            </button>
            
            <button 
              onClick={() => setShowDelete(true)}
              className="w-full flex items-center justify-between p-4 rounded-2xl bg-red-500/10 border border-red-500/20 text-sm font-bold hover:bg-red-500/20 transition group shadow-lg text-red-500"
            >
              <div className="flex items-center gap-3">
                <Trash2 size={18} className="group-hover:scale-110 transition" />
                <span>Delete Account</span>
              </div>
            </button>
          </div>
        </section>

        <p className="text-center text-[10px] text-muted-foreground font-medium uppercase tracking-widest pb-8">
          Datify v1.0.4 • Comfort First
        </p>
      </div>

      <ConfirmModal 
        open={showDelete} 
        title="Delete Forever?" 
        message="This action is irreversible and will delete all your matches, messages, and quest history. Are you sure?" 
        confirmLabel={loading ? "Deleting..." : "Delete Forever"} 
        danger 
        onConfirm={handleDelete} 
        onCancel={() => setShowDelete(false)} 
      />
    </div>
  );
};

export default SettingsPage;
