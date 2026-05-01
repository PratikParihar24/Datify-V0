import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { doc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2 } from "lucide-react";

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

const Setup = () => {
  const { userProfile, firebaseUser } = useAuth();
  const [gender, setGender] = useState(userProfile?.gender || "");
  const [interestedIn, setInterestedIn] = useState(userProfile?.interestedIn || "");
  const [avatarUrl, setAvatarUrl] = useState(userProfile?.avatarUrl || MALE_AVATARS[0]);
  const [name, setName] = useState(userProfile?.name || "");
  const [dob, setDob] = useState(userProfile?.dob || "");
  const [city, setCity] = useState(userProfile?.city || "");
  const [lookingFor, setLookingFor] = useState(userProfile?.lookingFor || "");
  const [bio, setBio] = useState(userProfile?.bio || "");
  const [interests, setInterests] = useState<string[]>(userProfile?.interests || []);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const presets = gender === "Female" ? [...FEMALE_AVATARS, ...MALE_AVATARS] : [...MALE_AVATARS, ...FEMALE_AVATARS];

  // Auto-select first preset if they just switched genders and haven't uploaded custom
  useEffect(() => {
    if (!userProfile?.avatarUrl && !avatarUrl.includes("firebasestorage")) {
      setAvatarUrl(presets[0]);
    }
  }, [gender]);

  const toggleInterest = (i: string) => {
    setInterests(prev => prev.includes(i) ? prev.filter(x => x !== i) : [...prev, i]);
  };

  const isUnder18 = () => {
    if (!dob) return true;
    const birth = new Date(dob);
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
    return age < 18;
  };

  const valid = gender && interestedIn && avatarUrl && lookingFor && name.trim() && dob && !isUnder18() && city.trim() && interests.length > 0;

  const handleSubmit = async () => {
    if (!valid || !firebaseUser) return;
    setError("");
    setLoading(true);
    try {
      await setDoc(doc(db, "users", firebaseUser.uid), {
        gender,
        interestedIn,
        lookingFor,
        bio: bio.trim(),
        avatarUrl,
        name: name.trim(),
        dob: dob,
        city: city.trim().toLowerCase(),
        interests: interests,
        setupComplete: false,
        vibeComplete: false,
      }, { merge: true });
      navigate("/setup/vibe-test");
    } catch (e: any) {
      setError(e.message);
    } finally { setLoading(false); }
  };

  return (
    <div className="app-container min-h-screen bg-[#0d0008] px-6 pt-8 pb-12 page-enter">
      <div className="mb-10 text-center">
        <h1 className="text-3xl font-display italic gradient-text mb-2">Create Your Muse</h1>
        <p className="text-[10px] text-muted-foreground uppercase tracking-[0.2em]">Personal Details • Step 1/3</p>
        <div className="flex gap-1 justify-center mt-4">
          <div className="h-1 w-8 bg-primary rounded-full shadow-[0_0_10px_rgba(255,26,102,0.4)]" />
          <div className="h-1 w-8 bg-white/10 rounded-full" />
          <div className="h-1 w-8 bg-white/10 rounded-full" />
        </div>
      </div>

      <div className="card-glass space-y-8 !bg-white/5 !border-white/5 shadow-2xl">
        <div className="space-y-6">
          <div>
            <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-3 block">I am</label>
            <div className="flex flex-wrap gap-2">
              {["Male", "Female", "Non-binary"].map(g => (
                <button 
                  key={g} 
                  onClick={() => setGender(g)} 
                  className={`px-5 py-2 rounded-full text-xs font-bold transition-all duration-300 ${gender === g ? "bg-primary text-white shadow-lg shadow-primary/20 scale-105" : "bg-white/5 text-muted-foreground border border-white/10 hover:bg-white/10"}`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-3 block">Show me</label>
            <div className="flex flex-wrap gap-2">
              {["Men", "Women", "Everyone"].map(option => (
                <button 
                  key={option} 
                  onClick={() => setInterestedIn(option)} 
                  className={`px-5 py-2 rounded-full text-xs font-bold transition-all duration-300 ${interestedIn === option ? "bg-primary text-white shadow-[0_0_15px_rgba(255,26,102,0.4)] border border-primary/50 scale-105" : "bg-white/5 text-muted-foreground border border-white/10 hover:bg-white/10"}`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          <div className="text-center py-4">
            <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-6 block text-left">Choose your avatar</label>
            <div className="relative inline-block mb-8">
              <div className="absolute inset-0 bg-gradient-brand rounded-full blur-xl opacity-20 animate-pulse" />
              <img src={avatarUrl} alt="Avatar" className="relative w-32 h-32 rounded-full object-cover border-4 border-white/10 shadow-2xl bg-card" />
            </div>
            <div className="grid grid-cols-3 gap-4">
              {presets.map(url => (
                <button 
                  key={url} 
                  onClick={() => setAvatarUrl(url)}
                  className={`relative flex justify-center items-center rounded-2xl p-1 transition-all duration-300 group ${avatarUrl === url ? "scale-110" : "opacity-40 hover:opacity-100"}`}
                >
                  {avatarUrl === url && <div className="absolute inset-0 bg-gradient-brand rounded-2xl blur-md opacity-30" />}
                  <img src={url} alt="preset" className="relative w-full aspect-square rounded-xl object-cover bg-white/5 border border-white/10" />
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-2 block">Full Name</label>
              <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Julianne Moore" className="w-full px-5 py-4 rounded-2xl bg-white/5 border border-white/10 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all shadow-inner" />
            </div>
            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-2 block">Date of Birth</label>
              <input type="date" value={dob} onChange={e => setDob(e.target.value)} className="w-full px-5 py-4 rounded-2xl bg-white/5 border border-white/10 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all shadow-inner" />
              {dob && isUnder18() && <p className="text-destructive text-[10px] font-bold mt-2 uppercase tracking-wider">You must be at least 18.</p>}
            </div>
            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-2 block">City</label>
              <input value={city} onChange={e => setCity(e.target.value)} placeholder="e.g. New York" className="w-full px-5 py-4 rounded-2xl bg-white/5 border border-white/10 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all shadow-inner" />
            </div>
            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-3 block">Looking for</label>
              <div className="flex flex-wrap gap-2">
                {["Friendship", "Dating", "Both"].map(l => (
                  <button key={l} onClick={() => setLookingFor(l)} className={`px-5 py-2 rounded-full text-xs font-bold transition-all duration-300 ${lookingFor === l ? "bg-primary text-white shadow-lg shadow-primary/20 scale-105" : "bg-white/5 text-muted-foreground border border-white/10 hover:bg-white/10"}`}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-2 flex justify-between">
                <span>Bio</span>
                <span className="opacity-50">{bio.length}/150</span>
              </label>
              <textarea 
                value={bio} 
                onChange={e => setBio(e.target.value.slice(0, 150))} 
                placeholder="Share your story..." 
                className="w-full px-5 py-4 rounded-2xl bg-white/5 border border-white/10 text-sm h-32 resize-none font-medium focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all shadow-inner" 
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-3 block">Interests</label>
              <div className="flex flex-wrap gap-2">
                {ALL_INTERESTS.map(i => (
                  <button 
                    key={i} 
                    onClick={() => toggleInterest(i)} 
                    className={`px-4 py-2 rounded-full text-[10px] font-bold transition-all duration-300 border ${interests.includes(i) ? "bg-white/20 text-white border-white/40 scale-105" : "bg-white/5 text-muted-foreground border-white/5 hover:bg-white/10"}`}
                  >
                    {i}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {error && <p className="text-destructive text-xs font-bold text-center uppercase tracking-wider">{error}</p>}

          <button onClick={handleSubmit} disabled={!valid || loading} className="btn-primary w-full flex items-center justify-center gap-2 mt-8 shadow-2xl">
            {loading && <Loader2 size={18} className="animate-spin" />}
            Continue
          </button>
        </div>
      </div>
    </div>
  );
};

export default Setup;
