import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import ConfirmModal from "@/components/ConfirmModal";
import { ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";

const ALL_INTERESTS = ["Music", "Art", "Gaming", "Travel", "Fitness", "Food", "Books", "Movies"];

const EditProfile = () => {
  const { userProfile, firebaseUser } = useAuth();
  const [bio, setBio] = useState(userProfile?.bio || "");
  const [interests, setInterests] = useState<string[]>(userProfile?.interests || []);
  const [loading, setLoading] = useState(false);
  const [showDiscard, setShowDiscard] = useState(false);
  const navigate = useNavigate();

  const hasChanges = bio !== (userProfile?.bio || "") || JSON.stringify(interests) !== JSON.stringify(userProfile?.interests || []);

  const toggleInterest = (i: string) => {
    setInterests(prev => prev.includes(i) ? prev.filter(x => x !== i) : [...prev, i]);
  };

  const handleSave = async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      await updateDoc(doc(db, "users", firebaseUser.uid), { bio, interests });
      toast("Profile updated!");
      navigate("/profile");
    } catch { toast.error("Failed to save"); }
    setLoading(false);
  };

  const handleBack = () => {
    if (hasChanges) setShowDiscard(true);
    else navigate("/profile");
  };

  return (
    <div className="app-container min-h-screen bg-warm-white px-6 pt-4 pb-24">
      <div className="flex items-center justify-between mb-6">
        <button onClick={handleBack} className="p-2 -ml-2 text-muted-foreground"><ArrowLeft size={20} /></button>
        <h2 className="font-semibold">Edit Profile</h2>
        {hasChanges && <span className="w-2 h-2 rounded-full bg-primary" />}
        {!hasChanges && <span className="w-6" />}
      </div>

      <div className="space-y-5">
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1 block">Bio</label>
          <textarea value={bio} onChange={e => setBio(e.target.value)} placeholder="Tell people about yourself..." className="w-full px-4 py-3 rounded-xl border border-border bg-card text-sm h-28 resize-none focus:outline-none focus:ring-2 focus:ring-primary/30" />
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-2 block">Interests</label>
          <div className="flex flex-wrap gap-2">
            {ALL_INTERESTS.map(i => (
              <button key={i} onClick={() => toggleInterest(i)} className={`px-4 py-2 rounded-full text-xs font-medium transition ${interests.includes(i) ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                {i}
              </button>
            ))}
          </div>
        </div>
        <button onClick={handleSave} disabled={loading || !hasChanges} className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm disabled:opacity-40 flex items-center justify-center gap-2">
          {loading && <Loader2 size={16} className="animate-spin" />}
          Save Changes
        </button>
      </div>

      <ConfirmModal open={showDiscard} title="Discard changes?" message="You have unsaved changes." confirmLabel="Discard" danger onConfirm={() => navigate("/profile")} onCancel={() => setShowDiscard(false)} />
    </div>
  );
};

export default EditProfile;
