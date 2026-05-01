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
    <div className="app-container min-h-screen bg-[#0d0008] px-6 pt-8 pb-12 flex flex-col page-enter">
      <div className="mb-10 text-center">
        <h1 className="text-3xl font-display italic gradient-text mb-2">The Revelation</h1>
        <p className="text-[10px] text-muted-foreground uppercase tracking-[0.2em]">Step 3/3 • Your Identity</p>
        <div className="flex gap-1 justify-center mt-4">
          <div className="h-1 w-8 bg-primary rounded-full opacity-50" />
          <div className="h-1 w-8 bg-primary rounded-full opacity-50" />
          <div className="h-1 w-8 bg-primary rounded-full shadow-[0_0_10px_rgba(255,26,102,0.4)]" />
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center relative">
        {/* Glow Effect Background */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-primary/20 rounded-full blur-[100px] animate-pulse" />
        
        <div className="card-glass !bg-white/5 !border-white/5 shadow-2xl p-12 text-center relative z-10 w-full animate-float">
          <p className="text-[10px] font-bold text-primary uppercase tracking-[0.3em] mb-4">You are</p>
          <h2 className="text-4xl font-display italic gradient-text mb-6 drop-shadow-lg">
            {vibe}
          </h2>
          <div className="w-12 h-1 bg-gradient-brand mx-auto mb-8 rounded-full opacity-40" />
          <p className="text-sm text-white/70 leading-relaxed font-medium italic">
            "{descriptions[vibe]}"
          </p>
        </div>
      </div>

      <div className="mt-12 space-y-4">
        <button 
          onClick={handleEnter} 
          disabled={loading} 
          className="btn-primary w-full flex items-center justify-center gap-3 py-5 text-sm uppercase tracking-[0.2em]"
        >
          {loading ? <Loader2 size={18} className="animate-spin" /> : <span>Enter The Sanctuary</span>}
        </button>
        <p className="text-[9px] text-muted-foreground text-center uppercase tracking-widest opacity-50">
          Your journey begins now
        </p>
      </div>
    </div>
  );
};

export default VibeResult;
