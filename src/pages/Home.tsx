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
import { Send, Lock } from "lucide-react";
import { setDoc, serverTimestamp } from "firebase/firestore";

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
  const [dailyPrompt, setDailyPrompt] = useState<{ q: string; id: string } | null>(null);
  const [userAnswer, setUserAnswer] = useState<string>("");
  const [hasAnswered, setHasAnswered] = useState(false);
  const [matchAnswers, setMatchAnswers] = useState<Record<string, string>>({});
  const navigate = useNavigate();

  const PROMPTS = [
    "What's your go-to comfort song when it rains?",
    "If you could have dinner with any musician, dead or alive, who would it be?",
    "What's the most unusual place you've ever listened to a podcast?",
    "Which album changed your life?",
    "If your vibe was a movie genre, what would it be?"
  ];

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
      let q = query(
        collection(db, "users"),
        where("city", "==", userProfile.city.toLowerCase()),
        where("setupComplete", "==", true)
      );

      if (userProfile.interestedIn === "Men") {
        q = query(q, where("gender", "==", "Male"));
      } else if (userProfile.interestedIn === "Women") {
        q = query(q, where("gender", "==", "Female"));
      }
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

  const fetchDailyPrompt = async () => {
    if (!userProfile) return;
    const todayStr = new Date().toISOString().split("T")[0];
    const promptIndex = new Date().getDate() % PROMPTS.length;
    setDailyPrompt({ q: PROMPTS[promptIndex], id: todayStr });

    // Check if user answered
    const aSnap = await getDoc(doc(db, "users", userProfile.uid, "dailyPrompts", todayStr));
    if (aSnap.exists()) {
      setHasAnswered(true);
      setUserAnswer(aSnap.data().answer);
      
      // Fetch match answers
      if (userProfile.dailyMatches) {
        const answers: Record<string, string> = {};
        await Promise.all(userProfile.dailyMatches.map(async mid => {
          const mSnap = await getDoc(doc(db, "users", mid, "dailyPrompts", todayStr));
          if (mSnap.exists()) answers[mid] = mSnap.data().answer;
        }));
        setMatchAnswers(answers);
      }
    }
  };

  const submitDailyAnswer = async () => {
    if (!userAnswer.trim() || !userProfile || !dailyPrompt) return;
    try {
      await setDoc(doc(db, "users", userProfile.uid, "dailyPrompts", dailyPrompt.id), {
        answer: userAnswer.trim(),
        timestamp: serverTimestamp()
      });
      setHasAnswered(true);
      toast.success("Vibe shared! Matches' answers unlocked.");
      fetchDailyPrompt();
    } catch {
      toast.error("Failed to share vibe.");
    }
  };

  useEffect(() => {
    fetchMatches();
    fetchDailyPrompt();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userProfile?.uid]);

  const handleRefresh = () => {
    toast("Finding your best matches...");
    fetchMatches(true);
  };

  const handleDismiss = (uid: string) => {
    setMatches(prev => prev.filter(m => m.uid !== uid));
    toast.info("Muse dismissed. New ones coming tomorrow!");
  };

  const handleConnect = (uid: string) => {
    if (!uid) {
      toast.error("Profile unavailable at the moment.");
      return;
    }
    navigate(`/profile/${uid}`);
  };

  return (
    <div className="app-container min-h-screen bg-[#0d0008] px-6 pt-4 pb-32 page-enter relative">
      {/* Brand Header */}
      <header className="flex flex-col items-center mb-12 mt-6">
        <h1 className="text-5xl font-display gradient-text italic tracking-tighter glow-pink-text drop-shadow-[0_0_20px_rgba(255,26,102,0.5)]">
          Datify
        </h1>
        <div className="h-1 w-12 bg-gradient-brand rounded-full mt-2 opacity-60 animate-pulse" />
      </header>

      {/* Daily Vibe Check */}
      <div className="mb-12">
        <div className="card-glass !bg-white/[0.03] !border-white/5 !p-8 shadow-2xl relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-20 transition-opacity">
            <Send size={80} />
          </div>
          
          <div className="flex items-center gap-3 mb-6">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            <p className="text-[10px] text-white/40 uppercase tracking-[0.4em] font-black">Daily Vibe Check</p>
          </div>

          <h2 className="text-2xl font-display italic text-white mb-8 gradient-text">
            {dailyPrompt?.q || "Loading today's vibe..."}
          </h2>

          {!hasAnswered ? (
            <div className="flex gap-3">
              <input 
                value={userAnswer}
                onChange={e => setUserAnswer(e.target.value)}
                placeholder="Your answer..."
                className="flex-1 px-6 py-4 rounded-2xl bg-white/5 border border-white/10 text-white text-sm focus:outline-none focus:border-primary/50 transition-all placeholder:text-white/20"
              />
              <button 
                onClick={submitDailyAnswer}
                disabled={!userAnswer.trim()}
                className="w-14 h-14 rounded-2xl bg-primary flex items-center justify-center text-white shadow-xl hover:scale-105 active:scale-95 disabled:opacity-20 transition-all"
              >
                <Send size={20} />
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-5 rounded-2xl bg-primary/10 border border-primary/20">
                <p className="text-[8px] font-bold text-primary uppercase tracking-widest mb-1">Your Vibe</p>
                <p className="text-sm italic text-white/90">"{userAnswer}"</p>
              </div>
              
              <div className="pt-4 border-t border-white/5">
                <div className="flex items-center justify-between mb-4">
                  <p className="text-[9px] font-bold text-white/20 uppercase tracking-widest">Matches' Resonance</p>
                  <span className="text-[8px] bg-white/5 px-2 py-0.5 rounded text-white/40">UNLOCKED</span>
                </div>
                
                {Object.keys(matchAnswers).length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(matchAnswers).map(([mid, ans]) => {
                      const m = matches.find(x => x.uid === mid);
                      return (
                        <div key={mid} className="px-4 py-2 rounded-full bg-white/5 border border-white/5 text-[10px] text-white/60 italic">
                          <span className="font-bold text-white/40 mr-2">{m?.name || "Muse"}:</span> "{ans}"
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-white/20">
                    <Lock size={12} />
                    <p className="text-[10px] italic">Matches haven't shared their vibes yet...</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Main Feed Container */}
      <div className="card-glass !bg-white/[0.02] !border-white/5 !p-8 shadow-[0_32px_64px_rgba(0,0,0,0.5)]">
        <div className="flex justify-between items-end mb-10">
          <div>
            <h2 className="text-3xl font-display italic text-white/90">The Sanctuary</h2>
            <p className="text-[10px] text-primary font-bold uppercase tracking-[0.3em] mt-2">Your Daily Muses</p>
          </div>
          <button 
            onClick={handleRefresh} 
            className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-primary hover:bg-primary hover:text-white transition-all duration-500 shadow-2xl active:scale-95 group"
          >
            <RefreshCw size={20} className="group-hover:rotate-180 transition-transform duration-700" />
          </button>
        </div>

        {loading ? (
          <div className="space-y-8">
            {[1, 2, 3].map(i => (
              <div key={i} className="swipe-card h-[520px] animate-pulse bg-white/5" />
            ))}
          </div>
        ) : matches.length === 0 ? (
          <div className="text-center py-32 opacity-60">
            <p className="text-sm font-medium italic">No muses found in your sanctuary yet.</p>
            <p className="text-[9px] uppercase tracking-[0.3em] mt-3">Try expanding your horizon</p>
          </div>
        ) : (
          <div className="space-y-12">
            {matches.map((u, i) => (
              <div 
                key={u.uid} 
                className="swipe-card w-full h-[580px] group flex flex-col justify-end text-left shadow-[0_20px_50px_rgba(0,0,0,0.8)] overflow-hidden relative cursor-pointer"
                onClick={() => handleConnect(u.uid)}
              >
                {/* Immersive Photo Background */}
                <div 
                  className="absolute inset-0 bg-cover bg-center transition-transform duration-1000 group-hover:scale-110"
                  style={{ backgroundImage: `url(${u.avatarUrl || "https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=600&auto=format&fit=crop"})` }}
                >
                  <div className="absolute inset-0 gradient-card opacity-90" />
                </div>

                {/* Card Content Overlay */}
                <div className="relative p-10 w-full z-10 transition-transform duration-500 group-hover:-translate-y-2">
                  <div className="flex justify-between items-end mb-6">
                    <div>
                      <h3 className="text-4xl font-display italic text-white drop-shadow-2xl">
                        {u.name}, <span className="font-body not-italic text-3xl opacity-80">{getAge(u.dob)}</span>
                      </h3>
                      <p className="text-xs text-white/60 font-medium tracking-widest flex items-center gap-2 mt-2 uppercase">
                        <span className="w-2 h-2 rounded-full bg-primary animate-pulse" /> {u.city}
                      </p>
                    </div>
                    <div className="tag-pill !bg-primary !text-white !border-none !px-4 !py-2 shadow-[0_10px_20px_rgba(255,26,102,0.3)] text-xs">
                      {u.matchPercentage}%
                    </div>
                  </div>

                  <div className="flex gap-3 flex-wrap mb-8">
                    <VibeBadge vibe={u.vibeType} className="!bg-white/10 !backdrop-blur-xl !border-white/20 !text-white !text-[10px] !px-4 !py-1.5" />
                    {sharedInterests(u).slice(0, 3).map(si => (
                      <span key={si} className="tag-pill text-[10px]">
                        {si}
                      </span>
                    ))}
                  </div>

                  {/* Card Actions */}
                  <div className="flex gap-4 items-center">
                    <button 
                      onClick={(e) => { e.stopPropagation(); handleConnect(u.uid); }}
                      className="btn-primary flex-1 !py-4 shadow-xl"
                    >
                      Connect
                    </button>
                    <button 
                      onClick={(e) => { e.stopPropagation(); handleDismiss(u.uid); }}
                      className="btn-ghost"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
                
                {/* Subtle Hover Glow */}
                <div className="absolute inset-0 border-2 border-primary/0 group-hover:border-primary/20 transition-all duration-500 rounded-[2rem]" />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Home;
