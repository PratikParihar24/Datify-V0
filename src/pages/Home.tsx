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
    <div className="app-container min-h-screen bg-warm-white px-4 pt-6 pb-24">
      <div className="flex justify-between items-center mb-5">
        <div>
          <h1 className="text-xl font-bold">Your top matches today</h1>
          <p className="text-xs text-muted-foreground mt-0.5">Refreshes daily</p>
        </div>
        <button onClick={handleRefresh} className="p-2 bg-card border border-border rounded-full shadow-sm text-primary transition active:scale-95">
          <RefreshCw size={16} />
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">{[1, 2, 3].map(i => <SkeletonCard key={i} />)}</div>
      ) : matches.length === 0 ? (
        <div className="text-center py-20">
          <p className="text-muted-foreground text-sm">No matches in your area yet. Try updating your city in profile.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {matches.map((u, i) => (
            <button key={u.uid} onClick={() => navigate(`/profile/${u.uid}`)} className="w-full bg-card rounded-xl p-4 shadow-sm flex gap-3 text-left hover:shadow-md transition border border-border">
              <Avatar src={u.avatarUrl} name={u.name} className="w-14 h-14 min-w-[56px] text-xl" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="font-semibold text-sm truncate">{u.name}</span>
                  <span className="text-xs text-muted-foreground">{getAge(u.dob)}</span>
                </div>
                <p className="text-xs text-muted-foreground mb-1.5">{u.city}</p>
                <div className="flex items-center gap-2 flex-wrap mb-1.5">
                  <VibeBadge vibe={u.vibeType} />
                  {sharedInterests(u).slice(0, 3).map(si => (
                    <span key={si} className="text-[10px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground">{si}</span>
                  ))}
                </div>
                <p className="text-[11px] font-semibold text-primary">{u.matchPercentage}% compatible</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default Home;
