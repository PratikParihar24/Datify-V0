import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { doc, getDoc, collection, query, where, getDocs, addDoc, serverTimestamp, Timestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth, UserProfile } from "@/contexts/AuthContext";
import VibeBadge from "@/components/VibeBadge";
import LoadingSpinner from "@/components/LoadingSpinner";
import SlideUpPanel from "@/components/SlideUpPanel";
import Avatar from "@/components/Avatar";
import { toast } from "sonner";
import { ArrowLeft, Music, Gamepad2, Sparkles, Search, Calendar, MapPin, Trophy } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const ProfileDetail = () => {
  const { id } = useParams<{ id: string }>();
  const { userProfile } = useAuth();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [questStatus, setQuestStatus] = useState<{ status: string; questId?: string; chatId?: string; isSender?: boolean; chatUnlocked?: boolean } | null>(null);
  const [questsCompleted, setQuestsCompleted] = useState(0);
  const [showPanel, setShowPanel] = useState(false);
  const [sendingQuest, setSendingQuest] = useState(false);
  const navigate = useNavigate();

  const getAge = (dob: string) => {
    const birth = new Date(dob);
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
    return age;
  };

  useEffect(() => {
    if (!id) return;
    const fetch = async () => {
      const snap = await getDoc(doc(db, "users", id));
      if (snap.exists()) setUser(snap.data() as UserProfile);
      setLoading(false);
    };
    fetch();
  }, [id]);

  useEffect(() => {
    if (!id) return;
    const fetchQuestsCompleted = async () => {
      const q1 = query(collection(db, "quests"), where("senderId", "==", id), where("status", "==", "completed"));
      const q2 = query(collection(db, "quests"), where("receiverId", "==", id), where("status", "==", "completed"));
      const [s1, s2] = await Promise.all([getDocs(q1), getDocs(q2)]);
      setQuestsCompleted(s1.docs.length + s2.docs.length);
    };
    fetchQuestsCompleted();
  }, [id]);

  useEffect(() => {
    if (!id || !userProfile) return;
    const checkQuest = async () => {
      const q1 = query(collection(db, "quests"), where("senderId", "==", userProfile.uid), where("receiverId", "==", id));
      const q2 = query(collection(db, "quests"), where("senderId", "==", id), where("receiverId", "==", userProfile.uid));
      const [s1, s2] = await Promise.all([getDocs(q1), getDocs(q2)]);
      const allQuests = [...s1.docs, ...s2.docs].map(d => ({ id: d.id, ...d.data() })) as any[];
      // Find active or pending or completed
      const active = allQuests.find(q => q.status === "active");
      if (active) { setQuestStatus({ status: "active", questId: active.id, isSender: active.senderId === userProfile.uid }); return; }
      const pending = allQuests.find(q => q.status === "pending");
      if (pending) { setQuestStatus({ status: "pending", questId: pending.id, isSender: pending.senderId === userProfile.uid }); return; }
      const completed = allQuests.find(q => q.status === "completed");
      if (completed) {
        // find chat
        const cq = query(collection(db, "chats"), where("questId", "==", completed.id));
        const cs = await getDocs(cq);
        const chatId = cs.docs[0]?.id;
        setQuestStatus({ status: "completed", questId: completed.id, chatId, chatUnlocked: completed.chatUnlocked }); return;
      }
      setQuestStatus(null);
    };
    checkQuest();
  }, [id, userProfile]);

  const sendQuest = async (type: "music" | "game") => {
    if (!userProfile || !id) {
      console.error("Quest Creation Error: Missing senderId or receiverId");
      toast.error("Failed to initiate quest: Missing user data");
      return;
    }
    
    setSendingQuest(true);
    try {
      const questPayload = {
        senderId: userProfile.uid,
        receiverId: id,
        type: type,
        status: "pending",
        senderDone: false,
        receiverDone: false,
        senderSong: "",
        receiverSong: "",
        chatUnlocked: false,
        currentRound: type === "game" ? 1 : null,
        gameAnswers: type === "game" ? {} : null,
        expiresAt: Timestamp.fromDate(new Date(Date.now() + 48 * 60 * 60 * 1000)),
        createdAt: serverTimestamp(),
      };

      await addDoc(collection(db, "quests"), questPayload);
      
      toast("Quest sent!");
      setShowPanel(false);
      setQuestStatus({ status: "pending", isSender: true });
    } catch (error) {
      console.error("Quest Creation Error:", error);
      toast.error("Failed to send quest");
    } finally {
      setSendingQuest(false);
    }
  };

  if (loading) return <div className="app-container min-h-screen bg-[#0d0008]"><LoadingSpinner /></div>;
  if (!user) return <div className="app-container min-h-screen bg-[#0d0008] flex items-center justify-center text-muted-foreground font-display italic">Muse not found</div>;

  return (
    <div className="app-container min-h-screen bg-[#0d0008] pb-32 page-enter">
      <div className="px-6 pt-6 flex justify-between items-center">
        <button 
          onClick={() => navigate(-1)} 
          className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white/60 hover:text-white transition-all"
        >
          <ArrowLeft size={20} />
        </button>
        <div className="text-[10px] text-muted-foreground uppercase tracking-[0.3em] font-bold">Profile Muse</div>
        <div className="w-10" /> {/* Spacer */}
      </div>
      
      <div className="px-8 mt-8 animate-fade-in">
        {/* Profile Hero */}
        <div className="text-center mb-10">
          <div className="relative inline-block mb-6">
            <div className="absolute inset-0 bg-primary/20 rounded-full blur-2xl animate-pulse" />
            <Avatar src={user.avatarUrl} name={user.name} className="relative w-32 h-32 mx-auto border-4 border-white/10 shadow-2xl text-4xl" />
          </div>
          <h1 className="text-4xl font-display italic text-white drop-shadow-lg mb-2">
            {user.name}, <span className="font-body not-italic text-3xl opacity-60">{getAge(user.dob)}</span>
          </h1>
          <p className="text-xs text-primary font-bold uppercase tracking-widest flex items-center justify-center gap-2">
             <MapPin size={12} /> {user.city}
          </p>
        </div>

        {/* Dynamic Action Area */}
        <div className="mb-12">
          {!questStatus && (
            <button 
              onClick={() => setShowPanel(true)} 
              className="btn-primary w-full shadow-2xl animate-pulse-heart flex items-center justify-center gap-2 py-4"
            >
              <Sparkles size={18} /> Initiate Quest
            </button>
          )}
          {questStatus?.status === "pending" && questStatus.isSender && (
            <div className="card-glass !bg-white/5 !border-white/10 text-center py-4">
              <p className="text-xs text-white/60 font-bold uppercase tracking-widest">Quest Sent</p>
              <p className="text-[10px] text-muted-foreground mt-1 uppercase tracking-widest">Awaiting response</p>
            </div>
          )}
          {questStatus?.status === "pending" && !questStatus.isSender && (
            <button 
              onClick={() => navigate("/quests")} 
              className="btn-primary w-full shadow-2xl py-4"
            >
              Respond to Quest
            </button>
          )}
          {questStatus?.status === "active" && (
            <button 
              onClick={() => navigate(`/quests/active/${questStatus.questId}`)} 
              className="btn-primary w-full shadow-2xl py-4"
            >
              Continue Quest
            </button>
          )}
          {questStatus?.status === "completed" && questStatus.chatUnlocked && questStatus.chatId && (
            <button 
              onClick={() => navigate(`/chat/room/${questStatus.chatId}`)} 
              className="btn-primary w-full shadow-2xl py-4"
            >
              Open Sanctuary Chat
            </button>
          )}
        </div>

        {/* Details Grid */}
        <div className="space-y-8">
          {/* Interests Section */}
          <section>
            <h3 className="text-[10px] font-bold text-primary uppercase tracking-[0.3em] mb-4">Aura & Interests</h3>
            <div className="flex flex-wrap gap-2">
              <VibeBadge vibe={user.vibeType} className="!bg-primary/20 !border-primary/30 !text-white !text-[11px] !px-4 !py-1.5" />
              {user.interests.map(i => (
                <span key={i} className="tag-pill !px-4 !py-1.5 text-[11px] !bg-white/5 !text-white/80">
                  {i}
                </span>
              ))}
            </div>
          </section>

          {/* About Section */}
          {user.bio && (
            <section>
              <h3 className="text-[10px] font-bold text-primary uppercase tracking-[0.3em] mb-4">Her Story</h3>
              <div className="card-glass !bg-white/[0.03] !border-white/5 !p-6 leading-relaxed italic text-white/80 text-sm">
                "{user.bio}"
              </div>
            </section>
          )}

          {/* Details Section */}
          <section>
            <h3 className="text-[10px] font-bold text-primary uppercase tracking-[0.3em] mb-4">The Muse Profile</h3>
            <div className="card-glass !bg-white/[0.02] !border-white/5 !p-0 overflow-hidden divide-y divide-white/5">
              {user.lookingFor && (
                <div className="flex items-center gap-4 p-5 hover:bg-white/[0.02] transition-colors">
                  <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center text-primary shadow-inner"><Search size={18} /></div>
                  <div>
                    <p className="text-[9px] text-muted-foreground uppercase tracking-widest font-bold">Seeking</p>
                    <p className="text-sm font-medium text-white">{user.lookingFor}</p>
                  </div>
                </div>
              )}
              <div className="flex items-center gap-4 p-5 hover:bg-white/[0.02] transition-colors">
                <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center text-primary shadow-inner"><Calendar size={18} /></div>
                <div>
                  <p className="text-[9px] text-muted-foreground uppercase tracking-widest font-bold">Sun & Stars</p>
                  <p className="text-sm font-medium text-white">{getAge(user.dob)} cycles</p>
                </div>
              </div>
              <div className="flex items-center gap-4 p-5 hover:bg-white/[0.02] transition-colors">
                <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center text-primary shadow-inner"><MapPin size={18} /></div>
                <div>
                  <p className="text-[9px] text-muted-foreground uppercase tracking-widest font-bold">Resides</p>
                  <p className="text-sm font-medium text-white capitalize">{user.city}</p>
                </div>
              </div>
            </div>
          </section>

          {/* Achievements */}
          {questsCompleted > 0 && (
            <section className="pb-10">
              <h3 className="text-[10px] font-bold text-primary uppercase tracking-[0.3em] mb-4">Sanctuary Milestones</h3>
              <div className="card-glass !bg-gradient-dark !border-primary/20 p-6 flex items-center gap-5 group hover:border-primary/40">
                <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center shadow-[0_0_20px_rgba(255,26,102,0.2)] group-hover:scale-110 transition-transform">
                  <Trophy size={28} className="text-primary" />
                </div>
                <div>
                  <p className="text-3xl font-display italic text-white drop-shadow-md">{questsCompleted}</p>
                  <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest mt-1">Shared Quests Overcome</p>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Cinematic Quest Overlay (Premium Modal) */}
      <AnimatePresence>
        {showPanel && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            {/* Dark Backdrop */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-md"
              onClick={() => setShowPanel(false)}
            />

            {/* Modal Content */}
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="relative w-full max-w-sm card-glass bg-[#0d0008]/90 border border-white/10 shadow-[0_0_50px_-12px_rgba(219,39,119,0.3)] rounded-3xl p-8 text-center flex flex-col items-center"
            >
              {/* Subtle Pink Glow behind the border */}
              <div className="absolute inset-0 rounded-3xl shadow-[0_0_15px_rgba(236,72,153,0.1)] pointer-events-none" />

              <Avatar src={user.avatarUrl} name={user.name} className="w-16 h-16 border-2 border-pink-500/30 shadow-[0_0_15px_rgba(236,72,153,0.2)] mb-6" />
              
              <h3 className="text-3xl font-bold text-white mb-2 tracking-wide" style={{ fontFamily: "'Playfair Display', serif" }}>
                Initiate Quest
              </h3>
              
              <p className="text-xs text-white/50 mb-8 leading-relaxed px-4">
                Enter the Sanctuary with {user.name}. Select the type of shared experience to begin.
              </p>

              {/* Quest Type Selection (Hidden visually but keeps logic intact, we'll default to 'music' or let them toggle) */}
              <div className="flex gap-3 w-full mb-8">
                <button 
                  onClick={() => sendQuest("music")} 
                  disabled={sendingQuest} 
                  className="flex-1 flex flex-col items-center gap-2 p-4 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-pink-500/30 transition-all group"
                >
                  <Music size={20} className="text-white/60 group-hover:text-pink-400 transition-colors" />
                  <span className="text-[10px] font-bold uppercase tracking-widest text-white/60 group-hover:text-white">Music</span>
                </button>
                <button 
                  onClick={() => sendQuest("game")} 
                  disabled={sendingQuest} 
                  className="flex-1 flex flex-col items-center gap-2 p-4 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-pink-500/30 transition-all group"
                >
                  <Gamepad2 size={20} className="text-white/60 group-hover:text-pink-400 transition-colors" />
                  <span className="text-[10px] font-bold uppercase tracking-widest text-white/60 group-hover:text-white">Game</span>
                </button>
              </div>

              {/* Minimalist Cancel Button */}
              <button 
                onClick={() => setShowPanel(false)}
                className="text-xs font-bold text-white/40 hover:text-white uppercase tracking-widest transition-colors mt-2"
              >
                Cancel Invitation
              </button>

            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ProfileDetail;
