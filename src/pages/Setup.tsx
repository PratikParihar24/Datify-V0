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

  const valid = gender && avatarUrl && lookingFor && name.trim() && dob && !isUnder18() && city.trim() && interests.length > 0;

  const handleSubmit = async () => {
    if (!valid || !firebaseUser) return;
    setError("");
    setLoading(true);
    try {
      await setDoc(doc(db, "users", firebaseUser.uid), {
        gender,
        lookingFor,
        bio: bio.trim(),
        avatarUrl,
        name: name.trim(),
        dob: dob,
        city: city.trim().toLowerCase(),
        interests: interests,
        setupComplete: true,
        vibeComplete: true,
      }, { merge: true });
      navigate("/setup/vibe-test");
    } catch (e: any) {
      setError(e.message);
    } finally { setLoading(false); }
  };

  return (
    <div className="app-container min-h-screen bg-warm-white px-6 pt-8 pb-8">
      <div className="mb-6">
        <p className="text-xs text-muted-foreground font-medium mb-1">Step 1 of 3</p>
        <div className="w-full h-1.5 bg-muted rounded-full"><div className="w-1/3 h-full bg-primary rounded-full" /></div>
      </div>
      <h2 className="text-2xl font-bold mb-6">Tell us about you</h2>

      <div className="space-y-6">
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-2 block">I am</label>
          <div className="flex flex-wrap gap-2">
            {["Male", "Female", "Non-binary"].map(g => (
              <button key={g} onClick={() => setGender(g)} className={`px-4 py-2 rounded-full text-xs font-medium transition ${gender === g ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground border border-border"}`}>
                {g}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-muted-foreground mb-3 block">Choose your avatar</label>
          {avatarUrl && avatarUrl.includes("firebasestorage") && (
            <div className="flex justify-center mb-4">
              <img src={avatarUrl} alt="Custom Avatar" className="w-20 h-20 rounded-full object-cover border-2 border-primary shadow-[0_0_15px_rgba(232,130,106,0.3)]" />
            </div>
          )}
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
        </div>

        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1 block">Full Name</label>
          <input value={name} onChange={e => setName(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1 block">Date of Birth</label>
          <input type="date" value={dob} onChange={e => setDob(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
          {dob && isUnder18() && <p className="text-destructive text-xs mt-1">You must be at least 18.</p>}
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1 block">City</label>
          <input value={city} onChange={e => setCity(e.target.value)} placeholder="e.g. New York" className="w-full px-4 py-3 rounded-xl border border-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-2 block">Looking for</label>
          <div className="flex flex-wrap gap-2">
            {["Friendship", "Dating", "Both"].map(l => (
              <button key={l} onClick={() => setLookingFor(l)} className={`px-4 py-2 rounded-full text-xs font-medium transition ${lookingFor === l ? "bg-primary text-primary-foreground border border-primary" : "bg-card text-muted-foreground border border-border"}`}>
                {l}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1 flex justify-between">
            <span>Bio (Optional)</span>
            <span>{bio.length}/150</span>
          </label>
          <textarea 
            value={bio} 
            onChange={e => setBio(e.target.value.slice(0, 150))} 
            placeholder="Tell others a little about yourself..." 
            className="w-full px-4 py-3 rounded-xl border border-border bg-card text-sm h-24 resize-none focus:outline-none focus:ring-2 focus:ring-primary/30" 
          />
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1 block">Interests</label>
          <div className="flex flex-wrap gap-2">
            {ALL_INTERESTS.map(i => (
              <button key={i} onClick={() => toggleInterest(i)} className={`px-4 py-2 rounded-full text-xs font-medium transition ${interests.includes(i) ? "bg-primary text-primary-foreground border border-primary" : "bg-muted text-muted-foreground border border-border"}`}>
                {i}
              </button>
            ))}
          </div>
        </div>

        {error && <p className="text-destructive text-xs text-center">{error}</p>}

        <button onClick={handleSubmit} disabled={!valid || loading} className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm disabled:opacity-40 flex items-center justify-center gap-2 mt-4">
          {loading && <Loader2 size={16} className="animate-spin" />}
          Continue
        </button>
      </div>
    </div>
  );
};

export default Setup;
