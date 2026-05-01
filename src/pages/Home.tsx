import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { collection, query, where, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth, UserProfile } from "@/contexts/AuthContext";
import VibeBadge from "@/components/VibeBadge";
import SkeletonCard from "@/components/SkeletonCard";

const compatMap: Record<string, string[]> = {
  "The Gentle Soul": ["The Deep Thinker", "The Gentle Soul"],
  "The Deep Thinker": ["The Gentle Soul", "The Deep Thinker"],
  "The Social Spark": ["The Free Spirit", "The Social Spark"],
  "The Free Spirit": ["The Social Spark", "The Free Spirit"],
};

const Home = () => {
  const { userProfile } = useAuth();
  const [matches, setMatches] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    if (!userProfile) return;
    const fetchMatches = async () => {
      setLoading(true);
      try {
        const q = query(
          collection(db, "users"),
          where("city", "==", userProfile.city.toLowerCase()),
          where("setupComplete", "==", true),
        );
        const snap = await getDocs(q);
        const compatible = compatMap[userProfile.vibeType] || [];
        const results = snap.docs
          .map(d => d.data() as UserProfile)
          .filter(u =>
            u.uid !== userProfile.uid &&
            compatible.includes(u.vibeType) &&
            !(userProfile.blockedUsers || []).includes(u.uid)
          );
        setMatches(results);
      } catch { }
      setLoading(false);
    };
    fetchMatches();
  }, [userProfile]);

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

  return (
    <div className="app-container min-h-screen bg-warm-white px-4 pt-6 pb-24">
      <h1 className="text-2xl font-bold mb-5">Discover</h1>

      {loading ? (
        <div className="space-y-3">{[1, 2, 3].map(i => <SkeletonCard key={i} />)}</div>
      ) : matches.length === 0 ? (
        <div className="text-center py-20">
          <p className="text-muted-foreground text-sm">No matches in your area yet. Try updating your city in profile.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {matches.map((u, i) => (
            <button key={u.uid} onClick={() => navigate(`/profile/${u.uid}`)} className="w-full bg-card rounded-xl p-4 shadow-sm flex gap-3 text-left hover:shadow-md transition">
              <img src={`https://i.pravatar.cc/150?img=${(i % 70) + 1}`} alt={u.name} className="w-14 h-14 rounded-full object-cover" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="font-semibold text-sm truncate">{u.name}</span>
                  <span className="text-xs text-muted-foreground">{getAge(u.dob)}</span>
                </div>
                <p className="text-xs text-muted-foreground mb-1.5">{u.city}</p>
                <div className="flex items-center gap-2 flex-wrap">
                  <VibeBadge vibe={u.vibeType} />
                  {sharedInterests(u).slice(0, 3).map(si => (
                    <span key={si} className="text-[10px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground">{si}</span>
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
