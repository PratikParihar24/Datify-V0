import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { signOut, deleteUser } from "firebase/auth";
import { doc, updateDoc, deleteDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import ConfirmModal from "@/components/ConfirmModal";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";

const SettingsPage = () => {
  const { userProfile, firebaseUser } = useAuth();
  const [notifications, setNotifications] = useState(userProfile?.notifications ?? true);
  const [showDelete, setShowDelete] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await signOut(auth);
    navigate("/auth", { replace: true });
  };

  const handleDelete = async () => {
    if (!firebaseUser) return;
    try {
      await deleteDoc(doc(db, "users", firebaseUser.uid));
      await deleteUser(firebaseUser);
      navigate("/auth", { replace: true });
    } catch {
      toast.error("Failed to delete account. You may need to re-login first.");
    }
  };

  const toggleNotifications = async () => {
    if (!firebaseUser) return;
    const next = !notifications;
    setNotifications(next);
    await updateDoc(doc(db, "users", firebaseUser.uid), { notifications: next });
  };

  return (
    <div className="app-container min-h-screen bg-warm-white px-6 pt-4 pb-24">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => navigate("/profile")} className="p-2 -ml-2 text-muted-foreground"><ArrowLeft size={20} /></button>
        <h2 className="font-semibold">Settings</h2>
      </div>

      <div className="space-y-4">
        <div className="bg-card rounded-xl p-4 shadow-sm flex items-center justify-between">
          <span className="text-sm font-medium">Notifications</span>
          <button onClick={toggleNotifications} className={`w-11 h-6 rounded-full transition-colors ${notifications ? "bg-primary" : "bg-muted"}`}>
            <div className={`w-5 h-5 rounded-full bg-card shadow transition-transform ${notifications ? "translate-x-5" : "translate-x-0.5"}`} />
          </button>
        </div>

        <button onClick={handleLogout} className="w-full bg-card rounded-xl p-4 shadow-sm text-left text-sm font-medium">
          Log Out
        </button>

        <button onClick={() => setShowDelete(true)} className="w-full bg-card rounded-xl p-4 shadow-sm text-left text-sm font-medium text-destructive">
          Delete Account
        </button>
      </div>

      <ConfirmModal open={showDelete} title="Delete Account?" message="This action is permanent and cannot be undone." confirmLabel="Delete" danger onConfirm={handleDelete} onCancel={() => setShowDelete(false)} />
    </div>
  );
};

export default SettingsPage;
