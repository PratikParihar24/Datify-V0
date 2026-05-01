import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2 } from "lucide-react";

const ALL_INTERESTS = ["Music", "Art", "Gaming", "Travel", "Fitness", "Food", "Books", "Movies"];

const Setup = () => {
  const { userProfile, firebaseUser } = useAuth();
  const [name, setName] = useState(userProfile?.name || "");
  const [dob, setDob] = useState(userProfile?.dob || "");
  const [city, setCity] = useState(userProfile?.city || "");
  const [interests, setInterests] = useState<string[]>(userProfile?.interests || []);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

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

  const valid = name.trim() && dob && !isUnder18() && city.trim() && interests.length > 0;

  const handleSubmit = async () => {
    if (!valid || !firebaseUser) return;
    setError("");
    setLoading(true);
    try {
      await updateDoc(doc(db, "users", firebaseUser.uid), {
        name: name.trim(),
        dob: dob,
        city: city.trim().toLowerCase(),
        interests: interests,
      });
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

      <div className="space-y-4">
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
          <label className="text-xs font-medium text-muted-foreground mb-1 block">Interests</label>
          <div className="flex flex-wrap gap-2">
            {ALL_INTERESTS.map(i => (
              <button key={i} onClick={() => toggleInterest(i)} className={`px-4 py-2 rounded-full text-xs font-medium transition ${interests.includes(i) ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                {i}
              </button>
            ))}
          </div>
        </div>

        {error && <p className="text-destructive text-xs">{error}</p>}

        <button onClick={handleSubmit} disabled={!valid || loading} className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm disabled:opacity-40 flex items-center justify-center gap-2 mt-4">
          {loading && <Loader2 size={16} className="animate-spin" />}
          Continue
        </button>
      </div>
    </div>
  );
};

export default Setup;
