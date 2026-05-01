import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import VibeBadge from "@/components/VibeBadge";
import Avatar from "@/components/Avatar";
import { useNavigate } from "react-router-dom";
import { collection, query, where, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Settings, Edit, Sparkles, Search, Calendar, MapPin, Trophy, Share2 } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";

const MyProfile = () => {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const [questsCompleted, setQuestsCompleted] = useState(0);
  const [chatsCount, setChatsCount] = useState(0);

  useEffect(() => {
    if (!userProfile) return;
    const fetchStats = async () => {
      // Fetch quests
      const q1 = query(collection(db, "quests"), where("senderId", "==", userProfile.uid), where("status", "==", "completed"));
      const q2 = query(collection(db, "quests"), where("receiverId", "==", userProfile.uid), where("status", "==", "completed"));
      const [s1, s2] = await Promise.all([getDocs(q1), getDocs(q2)]);
      setQuestsCompleted(s1.docs.length + s2.docs.length);

      // Fetch chats
      const cq = query(collection(db, "chats"), where("participants", "array-contains", userProfile.uid));
      const cs = await getDocs(cq);
      setChatsCount(cs.docs.length);
    };
    fetchStats();
  }, [userProfile]);

  const handleShare = async () => {
    if (!userProfile) return;
    const shareUrl = `${window.location.origin}/profile/${userProfile.uid}`;
    const shareData = {
      title: `${userProfile.name}'s Profile on Datify`,
      text: `Check out my profile on Datify!`,
      url: shareUrl,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(shareUrl);
        toast.success("Profile link copied to clipboard!");
      }
    } catch (error) {
      console.error("Error sharing profile:", error);
    }
  };

  if (!userProfile) return null;

  const getAge = (dob: string) => {
    const birth = new Date(dob);
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
    return age;
  };

  const matchesCount = userProfile.dailyMatches?.length || 0;

  return (
    <div className="app-container min-h-screen bg-[#0d0008] text-white px-6 pt-8 pb-24 font-sans selection:bg-pink-500/30">
      <div className="flex justify-end gap-3 mb-4">
        <motion.button 
          whileTap={{ scale: 0.95 }}
          onClick={handleShare} 
          className="p-2 rounded-xl card-glass bg-white/5 border border-white/10 shadow-sm hover:shadow-[0_0_15px_rgba(255,105,180,0.3)] transition-all duration-300"
        >
          <Share2 size={18} className="text-pink-400 drop-shadow-[0_0_8px_rgba(255,105,180,0.6)]" />
        </motion.button>
        <button onClick={() => navigate("/profile/edit")} className="p-2 rounded-xl card-glass bg-white/5 border border-white/10 shadow-sm hover:bg-white/10 transition-colors"><Edit size={18} className="text-white/70" /></button>
        <button onClick={() => navigate("/settings")} className="p-2 rounded-xl card-glass bg-white/5 border border-white/10 shadow-sm hover:bg-white/10 transition-colors"><Settings size={18} className="text-white/70" /></button>
      </div>

      <div className="animate-fade-in">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="relative inline-block">
            <div className="absolute inset-0 bg-gradient-to-tr from-pink-500 to-yellow-500 rounded-full blur-xl opacity-20"></div>
            <Avatar src={userProfile.avatarUrl} name={userProfile.name} className="w-28 h-28 mx-auto mb-4 border-2 border-pink-500/30 shadow-[0_0_20px_rgba(255,105,180,0.2)] text-3xl relative z-10" />
          </div>
          <h1 className="text-3xl font-bold text-white tracking-wide" style={{ fontFamily: "'Playfair Display', serif" }}>{userProfile.name}</h1>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-3 gap-4 mb-8">
          <div className="card-glass bg-white/5 rounded-2xl border border-white/10 shadow-[0_4px_20px_rgba(0,0,0,0.3)] p-4 text-center backdrop-blur-md">
            <p className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-pink-400 to-yellow-400" style={{ fontFamily: "'Playfair Display', serif" }}>{matchesCount}</p>
            <p className="text-[10px] text-white/50 uppercase font-bold tracking-widest mt-1">Matches</p>
          </div>
          <div className="card-glass bg-white/5 rounded-2xl border border-white/10 shadow-[0_4px_20px_rgba(0,0,0,0.3)] p-4 text-center backdrop-blur-md">
            <p className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-pink-400 to-yellow-400" style={{ fontFamily: "'Playfair Display', serif" }}>{questsCompleted}</p>
            <p className="text-[10px] text-white/50 uppercase font-bold tracking-widest mt-1">Quests</p>
          </div>
          <div className="card-glass bg-white/5 rounded-2xl border border-white/10 shadow-[0_4px_20px_rgba(0,0,0,0.3)] p-4 text-center backdrop-blur-md">
            <p className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-pink-400 to-yellow-400" style={{ fontFamily: "'Playfair Display', serif" }}>{chatsCount}</p>
            <p className="text-[10px] text-white/50 uppercase font-bold tracking-widest mt-1">Chats</p>
          </div>
        </div>

        {/* Interests */}
        <div className="mb-8">
          <h3 className="text-xs font-bold text-white/40 uppercase tracking-widest mb-4" style={{ fontFamily: "'Playfair Display', serif" }}>Interests</h3>
          <div className="flex flex-wrap gap-2">
            {userProfile.interests.map(i => (
              <span key={i} className="px-4 py-1.5 rounded-full card-glass bg-white/5 border border-white/10 text-xs font-medium text-white/80 shadow-sm backdrop-blur-sm">{i}</span>
            ))}
          </div>
        </div>

        {/* About */}
        {userProfile.bio && (
          <div className="mb-8">
            <h3 className="text-xs font-bold text-white/40 uppercase tracking-widest mb-4" style={{ fontFamily: "'Playfair Display', serif" }}>About</h3>
            <div className="card-glass bg-white/5 rounded-2xl p-5 border border-white/10 shadow-[0_4px_20px_rgba(0,0,0,0.3)] backdrop-blur-md">
              <p className="text-sm leading-relaxed text-white/80">{userProfile.bio}</p>
            </div>
          </div>
        )}

        {/* Personality */}
        <div className="mb-8">
          <h3 className="text-xs font-bold text-white/40 uppercase tracking-widest mb-4" style={{ fontFamily: "'Playfair Display', serif" }}>Personality & Details</h3>
          <div className="card-glass bg-white/5 rounded-2xl border border-white/10 shadow-[0_4px_20px_rgba(0,0,0,0.3)] overflow-hidden backdrop-blur-md">
            <div className="flex items-center gap-4 p-4 border-b border-white/10">
              <Sparkles size={18} className="text-yellow-400 drop-shadow-[0_0_5px_rgba(250,204,21,0.5)]" />
              <div className="flex-1">
                <p className="text-xs text-white/50 mb-1">Vibe Type</p>
                <div><VibeBadge vibe={userProfile.vibeType} /></div>
              </div>
            </div>
            {userProfile.lookingFor && (
              <div className="flex items-center gap-4 p-4 border-b border-white/10">
                <Search size={18} className="text-pink-400 drop-shadow-[0_0_5px_rgba(244,114,182,0.5)]" />
                <div className="flex-1">
                  <p className="text-xs text-white/50 mb-0.5">Looking for</p>
                  <p className="text-sm font-medium text-white/90">{userProfile.lookingFor}</p>
                </div>
              </div>
            )}
            <div className="flex items-center gap-4 p-4 border-b border-white/10">
              <Calendar size={18} className="text-yellow-400 drop-shadow-[0_0_5px_rgba(250,204,21,0.5)]" />
              <div className="flex-1">
                <p className="text-xs text-white/50 mb-0.5">Age</p>
                <p className="text-sm font-medium text-white/90">{getAge(userProfile.dob)}</p>
              </div>
            </div>
            <div className="flex items-center gap-4 p-4">
              <MapPin size={18} className="text-pink-400 drop-shadow-[0_0_5px_rgba(244,114,182,0.5)]" />
              <div className="flex-1">
                <p className="text-xs text-white/50 mb-0.5">City</p>
                <p className="text-sm font-medium text-white/90">{userProfile.city}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Quest History */}
        {questsCompleted > 0 && (
          <div className="mb-8">
            <h3 className="text-xs font-bold text-white/40 uppercase tracking-widest mb-4" style={{ fontFamily: "'Playfair Display', serif" }}>Quest History</h3>
            <div className="card-glass bg-white/5 rounded-2xl border border-white/10 shadow-[0_4px_20px_rgba(0,0,0,0.3)] p-5 flex items-center gap-4 backdrop-blur-md">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-pink-500/20 to-yellow-500/20 border border-white/10 flex items-center justify-center shadow-[inset_0_0_10px_rgba(255,255,255,0.05)]">
                <Trophy size={24} className="text-yellow-400 drop-shadow-[0_0_5px_rgba(250,204,21,0.5)]" />
              </div>
              <div>
                <p className="font-bold text-xl text-white tracking-wide" style={{ fontFamily: "'Playfair Display', serif" }}>{questsCompleted}</p>
                <p className="text-xs text-white/50 uppercase tracking-wider mt-0.5">Quests completed</p>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default MyProfile;
