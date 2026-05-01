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

  if (loading) return <div className="app-container min-h-screen bg-warm-white"><LoadingSpinner /></div>;
  if (!user) return <div className="app-container min-h-screen bg-warm-white flex items-center justify-center text-muted-foreground">User not found</div>;

  return (
    <div className="app-container min-h-screen bg-warm-white pb-24">
      <div className="px-4 pt-4">
        <button onClick={() => navigate(-1)} className="p-2 -ml-2 text-muted-foreground"><ArrowLeft size={20} /></button>
      </div>
      
      <div className="px-6 animate-fade-in">
        {/* Header */}
        <div className="text-center mb-6">
          <Avatar src={user.avatarUrl} name={user.name} className="w-24 h-24 mx-auto mb-4 shadow-md text-3xl" />
          <h1 className="text-2xl font-bold">{user.name}</h1>
        </div>

        {/* Action Button */}
        <div className="mb-8">
          {!questStatus && (
            <button onClick={() => setShowPanel(true)} className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm animate-pulse-glow">
              Initiate Quest
            </button>
          )}
          {questStatus?.status === "pending" && questStatus.isSender && (
            <button disabled className="w-full py-3 rounded-xl bg-muted text-muted-foreground font-semibold text-sm">
              Quest Sent — Awaiting Response
            </button>
          )}
          {questStatus?.status === "pending" && !questStatus.isSender && (
            <button onClick={() => navigate("/quests")} className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm">
              Respond to Quest
            </button>
          )}
          {questStatus?.status === "active" && (
            <button onClick={() => navigate(`/quests/active/${questStatus.questId}`)} className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm">
              Quest Active
            </button>
          )}
          {questStatus?.status === "completed" && questStatus.chatUnlocked && questStatus.chatId && (
            <button onClick={() => navigate(`/chat/room/${questStatus.chatId}`)} className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm">
              Open Chat
            </button>
          )}
        </div>

        {/* Interests */}
        <div className="mb-8">
          <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">Interests</h3>
          <div className="flex flex-wrap gap-2">
            {user.interests.map(i => (
              <span key={i} className="px-3 py-1 rounded-full bg-card border border-border text-xs font-medium">{i}</span>
            ))}
          </div>
        </div>

        {/* About */}
        {user.bio && (
          <div className="mb-8">
            <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">About</h3>
            <div className="bg-card rounded-xl p-4 border border-border shadow-sm">
              <p className="text-sm leading-relaxed">{user.bio}</p>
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
                <div className="mt-1"><VibeBadge vibe={user.vibeType} /></div>
              </div>
            </div>
            {user.lookingFor && (
              <div className="flex items-center gap-3 p-4 border-b border-border">
                <Search size={18} className="text-primary" />
                <div className="flex-1">
                  <p className="text-xs text-muted-foreground">Looking for</p>
                  <p className="text-sm font-medium">{user.lookingFor}</p>
                </div>
              </div>
            )}
            <div className="flex items-center gap-3 p-4 border-b border-border">
              <Calendar size={18} className="text-primary" />
              <div className="flex-1">
                <p className="text-xs text-muted-foreground">Age</p>
                <p className="text-sm font-medium">{getAge(user.dob)}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-4">
              <MapPin size={18} className="text-primary" />
              <div className="flex-1">
                <p className="text-xs text-muted-foreground">City</p>
                <p className="text-sm font-medium">{user.city}</p>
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

      <SlideUpPanel open={showPanel} onClose={() => setShowPanel(false)}>
        <h3 className="text-lg font-bold mb-4">Choose a Quest</h3>
        <div className="space-y-3">
          <button onClick={() => sendQuest("music")} disabled={sendingQuest} className="w-full flex items-center gap-3 p-4 rounded-xl border-2 border-border bg-card hover:border-primary transition">
            <Music size={24} className="text-primary" />
            <div className="text-left">
              <p className="font-semibold text-sm">Music Share</p>
              <p className="text-xs text-muted-foreground">Share a song that describes your mood</p>
            </div>
          </button>
          <button onClick={() => sendQuest("game")} disabled={sendingQuest} className="w-full flex items-center gap-3 p-4 rounded-xl border-2 border-border bg-card hover:border-primary transition">
            <Gamepad2 size={24} className="text-primary" />
            <div className="text-left">
              <p className="font-semibold text-sm">Mini Game</p>
              <p className="text-xs text-muted-foreground">Play a quick game together</p>
            </div>
          </button>
        </div>
      </SlideUpPanel>
    </div>
  );
};

export default ProfileDetail;
