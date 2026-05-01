import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { collection, query, where, getDocs, doc, getDoc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth, UserProfile } from "@/contexts/AuthContext";
import Avatar from "@/components/Avatar";
import VibeBadge from "@/components/VibeBadge";
import SkeletonCard from "@/components/SkeletonCard";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";

const compatMap: Record<string, string[]> = {
  "The Gentle Soul": ["The Deep Thinker", "The Gentle Soul"],
  "The Deep Thinker": ["The Gentle Soul", "The Deep Thinker"],
  "The Social Spark": ["The Free Spirit", "The Social Spark"],
  "The Free Spirit": ["The Social Spark", "The Free Spirit"],
};

type ScoredMatch = UserProfile & { matchPercentage: number };

const Home = () => {
  const { userProfile } = useAuth();
  const [matches, setMatches] = useState<ScoredMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const getAge = (dob: string) => {
    const birth = new Date(dob);
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
    return age;
  };

  const sharedInterests = (u: UserProfile) =>
    u.interests.filter(i => (userProfile?.interests || []).includes(i));

  const calculateScore = (u: UserProfile) => {
    let score = 0;
    
    // Interests
    const shared = sharedInterests(u).length;
    score += shared * 20;

    // Vibe
    if (userProfile?.vibeType === u.vibeType) {
      score += 20;
    } else if (compatMap[userProfile?.vibeType || ""]?.includes(u.vibeType)) {
      score += 40;
    }

    // Age
    const myAge = getAge(userProfile?.dob || "");
    const theirAge = getAge(u.dob);
    const diff = Math.abs(myAge - theirAge);
    if (diff <= 2) score += 20;
    else if (diff <= 5) score += 10;

    const maxScore = ((userProfile?.interests?.length || 0) * 20) + 40 + 20;
    return {
      score,
      percentage: maxScore > 0 ? Math.min(100, Math.round((score / maxScore) * 100)) : 0
    };
  };

  const fetchMatches = async (forceRefresh = false) => {
    if (!userProfile) return;
    setLoading(true);
    try {
      const todayStr = new Date().toISOString().split("T")[0];
      
      if (!forceRefresh && userProfile.dailyMatchesDate === todayStr && userProfile.dailyMatches && userProfile.dailyMatches.length > 0) {
        // Fetch the 5 users
        const snaps = await Promise.all(userProfile.dailyMatches.map(uid => getDoc(doc(db, "users", uid))));
        const loaded = snaps.map(s => s.data() as UserProfile).filter(Boolean);
        // Calculate scores for UI display
        const scored = loaded.map(u => ({ ...u, matchPercentage: calculateScore(u).percentage }));
        setMatches(scored);
        setLoading(false);
        return;
      }

      // Run algorithm
      const q = query(
        collection(db, "users"),
        where("city", "==", userProfile.city.toLowerCase()),
        where("setupComplete", "==", true)
      );
      const snap = await getDocs(q);
      const results = snap.docs
        .map(d => d.data() as UserProfile)
        .filter(u =>
          u.uid !== userProfile.uid &&
          !(userProfile.blockedUsers || []).includes(u.uid)
        );

      // Sort by score
      const scored = results.map(u => ({ ...u, matchData: calculateScore(u) }));
      scored.sort((a, b) => b.matchData.score - a.matchData.score);
      const top5 = scored.slice(0, 5);

      const finalMatches = top5.map(u => ({ ...u, matchPercentage: u.matchData.percentage }));
      setMatches(finalMatches);

      // Save to dailyMatches
      await updateDoc(doc(db, "users", userProfile.uid), {
        dailyMatchesDate: todayStr,
        dailyMatches: top5.map(u => u.uid)
      });
    } catch { }
    setLoading(false);
  };

  useEffect(() => {
    fetchMatches();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userProfile?.uid]); // Only depend on uid so it doesn't loop when dailyMatches updates

  const handleRefresh = () => {
    toast("Finding your best matches...");
    fetchMatches(true);
  };

  return (
    <div className="app-container min-h-screen bg-[#0d0008] px-6 pt-4 pb-28 page-enter">
      {/* Brand Header */}
      <header className="flex flex-col items-center mb-10 mt-4">
        <h1 className="text-4xl font-display gradient-text italic tracking-tighter drop-shadow-[0_0_15px_rgba(255,26,102,0.4)]">
          Datify
        </h1>
        <div className="h-1 w-8 bg-gradient-brand rounded-full mt-1 opacity-50" />
      </header>

      <div className="flex justify-between items-end mb-6">
        <div>
          <h2 className="text-2xl font-display italic">Daily Muse</h2>
          <p className="text-[10px] text-muted-foreground uppercase tracking-[0.2em] mt-1">Curated for you</p>
        </div>
        <button 
          onClick={handleRefresh} 
          className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-primary hover:scale-110 active:scale-95 transition-all shadow-lg glow-pink"
        >
          <RefreshCw size={18} />
        </button>
      </div>

      {loading ? (
        <div className="space-y-6">
          {[1, 2, 3].map(i => (
            <div key={i} className="swipe-card h-[420px] animate-pulse bg-white/5" />
          ))}
        </div>
      ) : matches.length === 0 ? (
        <div className="card-glass text-center py-24">
          <p className="text-muted-foreground text-sm font-medium">No muses found in your area yet.</p>
          <p className="text-[10px] text-muted-foreground/60 uppercase tracking-widest mt-2">Try expanding your horizon</p>
        </div>
      ) : (
        <div className="card-glass !p-4 bg-transparent border-none shadow-none space-y-8">
          {matches.map((u, i) => (
            <button 
              key={u.uid} 
              onClick={() => navigate(`/profile/${u.uid}`)} 
              className="swipe-card w-full h-[480px] group flex flex-col justify-end text-left shadow-2xl overflow-hidden"
            >
              {/* Immersive Photo Background */}
              <div 
                className="absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-110"
                style={{ backgroundImage: `url(${u.avatarUrl || "https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=600&auto=format&fit=crop"})` }}
              >
                <div className="absolute inset-0 gradient-card" />
              </div>

              {/* Card Content Overlay */}
              <div className="relative p-8 w-full">
                <div className="flex justify-between items-end mb-4">
                  <div>
                    <h3 className="text-3xl font-display italic text-white drop-shadow-md">
                      {u.name}, <span className="font-body not-italic text-2xl opacity-80">{getAge(u.dob)}</span>
                    </h3>
                    <p className="text-xs text-white/60 font-medium tracking-wide flex items-center gap-2 mt-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary" /> {u.city}
                    </p>
                  </div>
                  <div className="tag-pill !bg-primary !text-white !border-none !px-3 !py-1.5 shadow-xl">
                    {u.matchPercentage}%
                  </div>
                </div>

                <div className="flex gap-2 flex-wrap mt-4">
                  <VibeBadge vibe={u.vibeType} className="!bg-white/10 !backdrop-blur-md !border-white/20 !text-white !text-[9px]" />
                  {sharedInterests(u).slice(0, 3).map(si => (
                    <span key={si} className="tag-pill">
                      {si}
                    </span>
                  ))}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default Home;
