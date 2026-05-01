import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import VibeBadge from "@/components/VibeBadge";
import Avatar from "@/components/Avatar";
import { useNavigate } from "react-router-dom";
import { collection, query, where, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Settings, Edit, Sparkles, Search, Calendar, MapPin, Trophy } from "lucide-react";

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
    <div className="app-container min-h-screen bg-warm-white px-6 pt-8 pb-24">
      <div className="flex justify-end gap-2 mb-4">
        <button onClick={() => navigate("/profile/edit")} className="p-2 rounded-lg bg-card shadow-sm"><Edit size={18} className="text-muted-foreground" /></button>
        <button onClick={() => navigate("/settings")} className="p-2 rounded-lg bg-card shadow-sm"><Settings size={18} className="text-muted-foreground" /></button>
      </div>

      <div className="animate-fade-in">
        {/* Header */}
        <div className="text-center mb-6">
          <Avatar src={userProfile.avatarUrl} name={userProfile.name} className="w-24 h-24 mx-auto mb-4 shadow-md text-3xl" />
          <h1 className="text-2xl font-bold">{userProfile.name}</h1>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-3 gap-3 mb-8">
          <div className="bg-card rounded-xl border border-border shadow-sm p-3 text-center">
            <p className="text-xl font-bold text-primary">{matchesCount}</p>
            <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider mt-1">Matches</p>
          </div>
          <div className="bg-card rounded-xl border border-border shadow-sm p-3 text-center">
            <p className="text-xl font-bold text-primary">{questsCompleted}</p>
            <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider mt-1">Quests</p>
          </div>
          <div className="bg-card rounded-xl border border-border shadow-sm p-3 text-center">
            <p className="text-xl font-bold text-primary">{chatsCount}</p>
            <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider mt-1">Chats</p>
          </div>
        </div>

        {/* Interests */}
        <div className="mb-8">
          <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">Interests</h3>
          <div className="flex flex-wrap gap-2">
            {userProfile.interests.map(i => (
              <span key={i} className="px-3 py-1 rounded-full bg-card border border-border text-xs font-medium">{i}</span>
            ))}
          </div>
        </div>

        {/* About */}
        {userProfile.bio && (
          <div className="mb-8">
            <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">About</h3>
            <div className="bg-card rounded-xl p-4 border border-border shadow-sm">
              <p className="text-sm leading-relaxed">{userProfile.bio}</p>
            </div>
          </div>
        )}

        {/* Personality */}
        <div className="mb-8">
          <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">Personality & Details</h3>
          <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
            <div className="flex items-center gap-3 p-4 border-b border-border">
              <Sparkles size={18} className="text-primary" />
              <div className="flex-1">
                <p className="text-xs text-muted-foreground">Vibe Type</p>
                <div className="mt-1"><VibeBadge vibe={userProfile.vibeType} /></div>
              </div>
            </div>
            {userProfile.lookingFor && (
              <div className="flex items-center gap-3 p-4 border-b border-border">
                <Search size={18} className="text-primary" />
                <div className="flex-1">
                  <p className="text-xs text-muted-foreground">Looking for</p>
                  <p className="text-sm font-medium">{userProfile.lookingFor}</p>
                </div>
              </div>
            )}
            <div className="flex items-center gap-3 p-4 border-b border-border">
              <Calendar size={18} className="text-primary" />
              <div className="flex-1">
                <p className="text-xs text-muted-foreground">Age</p>
                <p className="text-sm font-medium">{getAge(userProfile.dob)}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-4">
              <MapPin size={18} className="text-primary" />
              <div className="flex-1">
                <p className="text-xs text-muted-foreground">City</p>
                <p className="text-sm font-medium">{userProfile.city}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Quest History */}
        {questsCompleted > 0 && (
          <div className="mb-8">
            <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">Quest History</h3>
            <div className="bg-card rounded-xl border border-border shadow-sm p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                <Trophy size={20} className="text-primary" />
              </div>
              <div>
                <p className="font-bold text-lg">{questsCompleted}</p>
                <p className="text-xs text-muted-foreground">Quests completed</p>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default MyProfile;
