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
import { ArrowLeft, Music, Gamepad2 } from "lucide-react";

const ProfileDetail = () => {
  const { id } = useParams<{ id: string }>();
  const { userProfile } = useAuth();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [questStatus, setQuestStatus] = useState<{ status: string; questId?: string; chatId?: string; isSender?: boolean; chatUnlocked?: boolean } | null>(null);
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
    if (!userProfile || !id) return;
    setSendingQuest(true);
    try {
      await addDoc(collection(db, "quests"), {
        senderId: userProfile.uid,
        receiverId: id,
        type,
        status: "pending",
        senderDone: false,
        receiverDone: false,
        senderSong: "",
        receiverSong: "",
        chatUnlocked: false,
        expiresAt: Timestamp.fromDate(new Date(Date.now() + 48 * 60 * 60 * 1000)),
        createdAt: serverTimestamp(),
      });
      toast("Quest sent!");
      setShowPanel(false);
      setQuestStatus({ status: "pending", isSender: true });
    } catch { toast.error("Failed to send quest"); }
    setSendingQuest(false);
  };

  if (loading) return <div className="app-container min-h-screen bg-warm-white"><LoadingSpinner /></div>;
  if (!user) return <div className="app-container min-h-screen bg-warm-white flex items-center justify-center text-muted-foreground">User not found</div>;

  return (
    <div className="app-container min-h-screen bg-warm-white pb-24">
      <div className="px-4 pt-4">
        <button onClick={() => navigate(-1)} className="p-2 -ml-2 text-muted-foreground"><ArrowLeft size={20} /></button>
      </div>
      <div className="px-6 text-center animate-fade-in">
        <Avatar src={user.avatarUrl} name={user.name} className="w-24 h-24 mx-auto mb-4 shadow-md text-3xl" />
        <h1 className="text-xl font-bold">{user.name}, {getAge(user.dob)}</h1>
        <p className="text-sm text-muted-foreground mb-2">{user.city}</p>
        <VibeBadge vibe={user.vibeType} />
        {user.bio && <p className="text-sm text-muted-foreground mt-4">{user.bio}</p>}
        <div className="flex flex-wrap justify-center gap-2 mt-4">
          {user.interests.map(i => (
            <span key={i} className="px-3 py-1 rounded-full bg-muted text-xs font-medium text-muted-foreground">{i}</span>
          ))}
        </div>

        <div className="mt-8">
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
