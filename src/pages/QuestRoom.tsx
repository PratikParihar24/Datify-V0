import { useEffect, useState, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { doc, onSnapshot, updateDoc, addDoc, collection, serverTimestamp, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import LoadingSpinner from "@/components/LoadingSpinner";
import ConfirmModal from "@/components/ConfirmModal";
import Avatar from "@/components/Avatar";
import { ArrowLeft, Send } from "lucide-react";

const QuestRoom = () => {
  const { id } = useParams<{ id: string }>();
  const { userProfile } = useAuth();
  const [quest, setQuest] = useState<any>(null);
  const [partnerName, setPartnerName] = useState("");
  const [partnerAvatarUrl, setPartnerAvatarUrl] = useState<string | null>(null);
  const [songInput, setSongInput] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [celebration, setCelebration] = useState(false);
  const [chatId, setChatId] = useState("");
  const [showQuit, setShowQuit] = useState(false);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const isSender = quest?.senderId === userProfile?.uid;

  useEffect(() => {
    if (!id) return;
    const unsub = onSnapshot(doc(db, "quests", id), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setQuest({ id: snap.id, ...data });
        // Check if I already submitted
        if (userProfile) {
          if (data.senderId === userProfile.uid && data.senderDone) setSubmitted(true);
          if (data.receiverId === userProfile.uid && data.receiverDone) setSubmitted(true);
        }
        // Check celebration
        if (data.senderDone && data.receiverDone && data.status === "completed") {
          setCelebration(true);
        }
        if (data.status === "completed" && data.chatUnlocked && data.chatId) {
          setTimeout(() => {
            navigate(`/chat/room/${data.chatId}`, { replace: true });
          }, 3500);
        }
      }
      setLoading(false);
    });
    return unsub;
  }, [id, userProfile]);

  useEffect(() => {
    if (!quest || !userProfile) return;
    const partnerId = quest.senderId === userProfile.uid ? quest.receiverId : quest.senderId;
    getDoc(doc(db, "users", partnerId)).then(snap => {
      if (snap.exists()) {
        setPartnerName(snap.data().name);
        setPartnerAvatarUrl(snap.data().avatarUrl || null);
      }
    });
  }, [quest, userProfile]);

  const handleSubmit = async () => {
    if (!songInput.trim() || !id || !userProfile) return;
    const update: any = {};
    if (isSender) {
      update.senderDone = true;
      update.senderSong = songInput.trim();
    } else {
      update.receiverDone = true;
      update.receiverSong = songInput.trim();
    }
    await updateDoc(doc(db, "quests", id), update);
    setSubmitted(true);

    // Check if both done → complete quest
    const snap = await getDoc(doc(db, "quests", id));
    const data = snap.data();
    if (data?.senderDone && data?.receiverDone) {
      // Create chat first
      const chatRef = await addDoc(collection(db, "chats"), {
        participants: [data.senderId, data.receiverId],
        questId: id,
        unlockedAt: serverTimestamp(),
        lastMessage: "",
        lastMessageAt: serverTimestamp(),
      });
      // Store chatId in quest document
      await updateDoc(doc(db, "quests", id), { status: "completed", chatUnlocked: true, chatId: chatRef.id });
      
      setChatId(chatRef.id);
      setCelebration(true);
    }
  };

  const handleQuit = async () => {
    if (!id) return;
    await updateDoc(doc(db, "quests", id), { status: "abandoned" });
    navigate("/quests", { replace: true });
  };

  // Check for chatId when celebration triggers from onSnapshot
  useEffect(() => {
    if (celebration && !chatId && id) {
      // Find chat by questId
      const findChat = async () => {
        const { getDocs, query, where } = await import("firebase/firestore");
        const q = query(collection(db, "chats"), where("questId", "==", id));
        const snap = await getDocs(q);
        if (!snap.empty) setChatId(snap.docs[0].id);
      };
      findChat();
    }
  }, [celebration, chatId, id]);

  const confettiPieces = useMemo(() =>
    Array.from({ length: 30 }, (_, i) => ({
      left: `${Math.random() * 100}%`,
      delay: `${Math.random() * 2}s`,
      bg: ["bg-primary", "bg-secondary", "bg-rose", "bg-peach"][i % 4],
      size: Math.random() * 8 + 6,
    })), []);

  if (loading) return <div className="app-container min-h-screen bg-warm-white"><LoadingSpinner /></div>;
  if (!quest) return <div className="app-container min-h-screen bg-warm-white flex items-center justify-center text-muted-foreground">Quest not found</div>;

  if (celebration) {
    return (
      <div className="app-container min-h-screen bg-warm-white flex flex-col items-center justify-center px-6 relative overflow-hidden">
        {confettiPieces.map((p, i) => (
          <div key={i} className={`confetti-piece ${p.bg} rounded-sm`} style={{ left: p.left, animationDelay: p.delay, width: p.size, height: p.size }} />
        ))}
        <div className="text-center animate-fade-in z-10">
          <h1 className="text-2xl font-bold mb-2">🎉 Quest Complete!</h1>
          <p className="text-muted-foreground text-sm mb-6">You both completed the quest!</p>
          {quest?.senderSong && (
            <div className="bg-card rounded-xl p-4 mb-3 shadow-sm text-left">
              <p className="text-xs text-muted-foreground">Their song</p>
              <p className="font-semibold text-sm">{isSender ? quest.receiverSong : quest.senderSong}</p>
            </div>
          )}
          {(isSender ? quest?.senderSong : quest?.receiverSong) && (
            <div className="bg-card rounded-xl p-4 mb-6 shadow-sm text-left">
              <p className="text-xs text-muted-foreground">Your song</p>
              <p className="font-semibold text-sm">{isSender ? quest.senderSong : quest.receiverSong}</p>
            </div>
          )}
          <p className="text-primary font-bold text-lg mb-4">💬 Chat Unlocked!</p>
          <button onClick={() => chatId && navigate(`/chat/room/${chatId}`)} disabled={!chatId} className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm disabled:opacity-50">
            Go to Chat
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app-container min-h-screen bg-warm-white px-6 pt-4 pb-8">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => navigate("/quests")} className="p-2 -ml-2 text-muted-foreground"><ArrowLeft size={20} /></button>
        <Avatar src={partnerAvatarUrl} name={partnerName} className="w-8 h-8 text-sm" />
        <h2 className="font-semibold">{partnerName}</h2>
      </div>

      <div className="bg-card rounded-xl p-6 shadow-sm animate-fade-in">
        <p className="text-xs text-primary font-semibold mb-2 uppercase tracking-wide">Music Share Quest</p>
        <h3 className="text-lg font-bold mb-4">Share a song that describes your mood right now</h3>

        {!submitted ? (
          <div className="space-y-3">
            <input
              value={songInput}
              onChange={e => setSongInput(e.target.value)}
              placeholder="Song name — Artist"
              className="w-full px-4 py-3 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
            <button onClick={handleSubmit} disabled={!songInput.trim()} className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm disabled:opacity-40 flex items-center justify-center gap-2">
              <Send size={16} /> Submit
            </button>
          </div>
        ) : (
          <div className="text-center py-8 animate-fade-in">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-3">
              <span className="text-2xl">⏳</span>
            </div>
            <p className="text-sm text-muted-foreground">Waiting for {partnerName}...</p>
          </div>
        )}
      </div>

      <button onClick={() => setShowQuit(true)} className="w-full text-center text-xs text-muted-foreground mt-6 underline">Quit quest</button>

      <ConfirmModal open={showQuit} title="Quit Quest?" message="You'll lose progress on this quest." confirmLabel="Quit" danger onConfirm={handleQuit} onCancel={() => setShowQuit(false)} />
    </div>
  );
};

export default QuestRoom;
