import { useLocation, useNavigate } from "react-router-dom";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { useState } from "react";
import { Loader2 } from "lucide-react";

const descriptions: Record<string, string> = {
  "The Gentle Soul": "You lead with empathy and calm. Your presence is a safe harbor for those around you.",
  "The Social Spark": "You light up every room. Your warmth and energy make everyone feel welcome.",
  "The Deep Thinker": "You seek meaning in everything. Your depth creates powerful, lasting bonds.",
  "The Free Spirit": "You live for spontaneity and joy. Your playfulness is contagious and inspiring.",
};

const VibeResult = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { firebaseUser, userProfile, setUserProfile } = useAuth();
  const [loading, setLoading] = useState(false);
  const vibe = (location.state as any)?.vibe || "The Gentle Soul";

  const handleEnter = async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      await updateDoc(doc(db, "users", firebaseUser.uid), {
        vibeType: vibe,
        vibeComplete: true,
        setupComplete: true,
      });
      if (userProfile) {
        setUserProfile({
          ...userProfile,
          vibeType: vibe,
          vibeComplete: true,
          setupComplete: true,
        });
      }
      navigate("/home", { replace: true });
    } catch {
      setLoading(false);
    }
  };

  return (
    <div className="app-container min-h-screen bg-warm-white px-6 pt-8 pb-8 flex flex-col">
      <div className="mb-6">
        <p className="text-xs text-muted-foreground font-medium mb-1">Step 3 of 3</p>
        <div className="w-full h-1.5 bg-muted rounded-full"><div className="w-full h-full bg-primary rounded-full" /></div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center text-center animate-fade-in">
        <p className="text-sm text-muted-foreground mb-2">Your vibe is</p>
        <h1 className="text-3xl font-extrabold text-foreground mb-3">{vibe}</h1>
        <span className="inline-block px-5 py-2 rounded-full bg-primary text-primary-foreground text-sm font-semibold mb-6 animate-pulse-glow">{vibe}</span>
        <p className="text-muted-foreground text-sm max-w-[280px]">{descriptions[vibe]}</p>
      </div>

      <button onClick={handleEnter} disabled={loading} className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm disabled:opacity-50 flex items-center justify-center gap-2">
        {loading && <Loader2 size={16} className="animate-spin" />}
        Enter Datify
      </button>
    </div>
  );
};

export default VibeResult;
