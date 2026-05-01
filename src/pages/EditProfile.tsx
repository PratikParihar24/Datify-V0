import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { doc, updateDoc } from "firebase/firestore";
import app, { db } from "@/lib/firebase";
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { useAuth } from "@/contexts/AuthContext";
import ConfirmModal from "@/components/ConfirmModal";
import Avatar from "@/components/Avatar";
import { ArrowLeft, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";

const ALL_INTERESTS = ["Music", "Art", "Gaming", "Travel", "Fitness", "Food", "Books", "Movies"];
const MALE_AVATARS = [
  "https://api.dicebear.com/7.x/adventurer/svg?seed=male1",
  "https://api.dicebear.com/7.x/adventurer/svg?seed=male2",
  "https://api.dicebear.com/7.x/adventurer/svg?seed=male3",
];
const FEMALE_AVATARS = [
  "https://api.dicebear.com/7.x/adventurer/svg?seed=female1",
  "https://api.dicebear.com/7.x/adventurer/svg?seed=female2",
  "https://api.dicebear.com/7.x/adventurer/svg?seed=female3",
];

const EditProfile = () => {
  const { userProfile, firebaseUser } = useAuth();
  const [bio, setBio] = useState(userProfile?.bio || "");
  const [interests, setInterests] = useState<string[]>(userProfile?.interests || []);
  const [avatarUrl, setAvatarUrl] = useState(userProfile?.avatarUrl || "");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showDiscard, setShowDiscard] = useState(false);
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const presets = userProfile?.gender === "Female" ? [...FEMALE_AVATARS, ...MALE_AVATARS] : [...MALE_AVATARS, ...FEMALE_AVATARS];

  const hasChanges = bio !== (userProfile?.bio || "") || JSON.stringify(interests) !== JSON.stringify(userProfile?.interests || []) || avatarUrl !== (userProfile?.avatarUrl || "");

  const toggleInterest = (i: string) => {
    setInterests(prev => prev.includes(i) ? prev.filter(x => x !== i) : [...prev, i]);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error("File must be less than 2MB");
      return;
    }
    setUploading(true);
    try {
      const storage = getStorage(app);
      const storageRef = ref(storage, `avatars/${firebaseUser?.uid}/${Date.now()}_${file.name}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      setAvatarUrl(url);
    } catch (err: any) {
      toast.error("Upload failed: " + err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      await updateDoc(doc(db, "users", firebaseUser.uid), { bio, interests, avatarUrl });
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

      <div className="space-y-6">
        
        {/* AVATAR EDITOR */}
        <div className="text-center">
          <Avatar src={avatarUrl} name={userProfile?.name} className="w-24 h-24 mx-auto mb-3 shadow-[0_0_15px_rgba(232,130,106,0.2)] border-2 border-primary" />
          {!showAvatarPicker ? (
            <button onClick={() => setShowAvatarPicker(true)} className="text-xs text-primary font-medium underline">
              Change avatar
            </button>
          ) : (
            <div className="mt-4 animate-fade-in text-left">
              <label className="text-xs font-medium text-muted-foreground mb-3 block">Choose your avatar</label>
              <div className="grid grid-cols-3 gap-3 mb-3">
                {presets.map(url => (
                  <button 
                    key={url} 
                    onClick={() => setAvatarUrl(url)}
                    className={`flex justify-center items-center rounded-xl p-2 transition ${avatarUrl === url ? "border-2 border-primary shadow-[0_0_15px_rgba(232,130,106,0.3)]" : "border-2 border-transparent opacity-60 hover:opacity-100"}`}
                  >
                    <img src={url} alt="preset" className="w-[72px] h-[72px] rounded-full object-cover bg-card" />
                  </button>
                ))}
              </div>
              <div className="text-center">
                <input type="file" accept="image/*" ref={fileInputRef} onChange={handleUpload} className="hidden" />
                <button onClick={() => fileInputRef.current?.click()} disabled={uploading} className="text-xs text-muted-foreground hover:text-primary transition flex items-center justify-center gap-1 mx-auto">
                  {uploading ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
                  or upload your own
                </button>
              </div>
            </div>
          )}
        </div>

        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1 block">Bio</label>
          <textarea value={bio} onChange={e => setBio(e.target.value)} placeholder="Tell people about yourself..." className="w-full px-4 py-3 rounded-xl border border-border bg-card text-sm h-28 resize-none focus:outline-none focus:ring-2 focus:ring-primary/30" />
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-2 block">Interests</label>
          <div className="flex flex-wrap gap-2">
            {ALL_INTERESTS.map(i => (
              <button key={i} onClick={() => toggleInterest(i)} className={`px-4 py-2 rounded-full text-xs font-medium transition ${interests.includes(i) ? "bg-primary text-primary-foreground border border-primary" : "bg-muted text-muted-foreground border border-border"}`}>
                {i}
              </button>
            ))}
          </div>
        </div>
        <button onClick={handleSave} disabled={loading || uploading || !hasChanges} className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm disabled:opacity-40 flex items-center justify-center gap-2">
          {loading && <Loader2 size={16} className="animate-spin" />}
          Save Changes
        </button>
      </div>

      <ConfirmModal open={showDiscard} title="Discard changes?" message="You have unsaved changes." confirmLabel="Discard" danger onConfirm={() => navigate("/profile")} onCancel={() => setShowDiscard(false)} />
    </div>
  );
};

export default EditProfile;
