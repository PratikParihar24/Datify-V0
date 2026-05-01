import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { doc, getDoc, collection, query, orderBy, onSnapshot, addDoc, serverTimestamp, updateDoc, deleteDoc, where, getDocs, Timestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth, UserProfile } from "@/contexts/AuthContext";
import Avatar from "@/components/Avatar";
import LoadingSpinner from "@/components/LoadingSpinner";
import SlideUpPanel from "@/components/SlideUpPanel";
import ConfirmModal from "@/components/ConfirmModal";
import { toast } from "sonner";
import { ArrowLeft, Send, MoreVertical, ThumbsUp, ThumbsDown, Music, Gamepad2 } from "lucide-react";

const ChatRoom = () => {
  const { id } = useParams<{ id: string }>();
  const { userProfile, firebaseUser } = useAuth();
  const [messages, setMessages] = useState<any[]>([]);
  const [partnerName, setPartnerName] = useState("");
  const [partnerId, setPartnerId] = useState("");
  const [partnerAvatarUrl, setPartnerAvatarUrl] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [showMenu, setShowMenu] = useState(false);
  const [showUnmatch, setShowUnmatch] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportDetail, setReportDetail] = useState("");
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedbackGiven, setFeedbackGiven] = useState(false);
  const [isInitiatingQuest, setIsInitiatingQuest] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!id || !userProfile) return;
    const fetchChat = async () => {
      const snap = await getDoc(doc(db, "chats", id));
      if (snap.exists()) {
        const data = snap.data();
        const pid = data.participants.find((p: string) => p !== userProfile.uid);
        setPartnerId(pid);
        const uSnap = await getDoc(doc(db, "users", pid));
        if (uSnap.exists()) {
          setPartnerName(uSnap.data().name);
          setPartnerAvatarUrl(uSnap.data().avatarUrl || null);
        }
      }
      setLoading(false);
    };
    fetchChat();
  }, [id, userProfile]);

  useEffect(() => {
    if (!id) return;
    const q = query(collection(db, "chats", id, "messages"), orderBy("timestamp", "asc"));
    const unsub = onSnapshot(q, (snap) => {
      const msgs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setMessages(msgs);
      setLoading(false);
      // Check feedback trigger
      if (msgs.length >= 20 && !feedbackGiven) {
        const myMsgs = msgs.filter((m: any) => m.senderId === userProfile?.uid);
        if (myMsgs.length >= 10) setShowFeedback(true);
      }
    });
    return unsub;
  }, [id, userProfile, feedbackGiven]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = async () => {
    if (!input.trim() || !id || !firebaseUser) return;
    const text = input.trim();
    setInput("");
    await addDoc(collection(db, "chats", id, "messages"), {
      senderId: firebaseUser.uid,
      text,
      timestamp: serverTimestamp(),
    });
    await updateDoc(doc(db, "chats", id), {
      lastMessage: text,
      lastMessageAt: serverTimestamp(),
    });
  };

  const handleQuestInitiate = async (type: "music" | "game") => {
    if (!userProfile || !partnerId || isInitiatingQuest) return;
    setIsInitiatingQuest(true);
    try {
      // Check for active quest
      const q1 = query(collection(db, "quests"), where("senderId", "==", userProfile.uid), where("receiverId", "==", partnerId), where("status", "==", "active"));
      const q2 = query(collection(db, "quests"), where("receiverId", "==", userProfile.uid), where("senderId", "==", partnerId), where("status", "==", "active"));
      const [s1, s2] = await Promise.all([getDocs(q1), getDocs(q2)]);
      const active = [...s1.docs, ...s2.docs][0];

      if (active) {
        navigate(`/quests/active/${active.id}`);
      } else {
        const docRef = await addDoc(collection(db, "quests"), {
          senderId: userProfile.uid,
          receiverId: partnerId,
          type,
          status: "pending",
          senderDone: false,
          receiverDone: false,
          senderSong: "",
          receiverSong: "",
          chatUnlocked: true, // Already unlocked if we are in chat
          expiresAt: Timestamp.fromDate(new Date(Date.now() + 48 * 60 * 60 * 1000)),
          createdAt: serverTimestamp(),
          currentRound: type === "game" ? 1 : null,
          gameAnswers: type === "game" ? {} : null
        });
        toast("Quest sent to " + partnerName);
        // If it's a new quest, wait for them to accept, but for "active" status skip
        // Actually, in ChatRoom, we might want it to be auto-accepted or just pending.
        // The prompt says "navigate to active/:id", which implies it should be accepted.
        // Let's stick to ProfileDetail logic: creates "pending" quest.
        // But the user said: "Check if there's already an active quest... if yes: navigate... if no: create... navigate"
        // If I create a "pending" quest, I should probably navigate to a "waiting" state or just stay in chat.
        // But the prompt says "Navigate to /quests/active/:newQuestId".
        // Let's make it "active" immediately since they are already connected via chat.
        await updateDoc(docRef, { status: "active" });
        navigate(`/quests/active/${docRef.id}`);
      }
    } catch { toast.error("Failed to start quest"); }
    setIsInitiatingQuest(false);
  };

  const handleUnmatch = async () => {
    if (!id) return;
    const snap = await getDoc(doc(db, "chats", id));
    if (snap.exists()) {
      const questId = snap.data().questId;
      if (questId) await updateDoc(doc(db, "quests", questId), { status: "unmatched" });
    }
    await deleteDoc(doc(db, "chats", id));
    toast("Unmatched successfully");
    navigate("/chat", { replace: true });
  };

  const handleReport = async () => {
    if (!reportReason || !userProfile) return;
    await addDoc(collection(db, "reports"), {
      reporterId: userProfile.uid,
      reportedId: partnerId,
      reason: reportReason,
      detail: reportDetail,
      createdAt: serverTimestamp(),
    });
    toast("Report submitted");
    setShowReport(false);
    navigate("/chat", { replace: true });
  };

  const handleFeedback = async (positive: boolean) => {
    setShowFeedback(false);
    setFeedbackGiven(true);
  };

  const formatTime = (ts: any) => {
    if (!ts?.toDate) return "";
    const d = ts.toDate();
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  if (loading) return <div className="app-container min-h-screen bg-warm-white"><LoadingSpinner /></div>;

  return (
    <div className="chat-container bg-warm-white">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-border bg-card z-10">
        <button onClick={() => navigate("/chat")} className="p-2 -ml-2 text-muted-foreground"><ArrowLeft size={20} /></button>
        <Avatar src={partnerAvatarUrl} name={partnerName} className="w-8 h-8 text-sm" />
        <span className="font-semibold text-sm flex-1">{partnerName}</span>
        <button onClick={() => setShowMenu(true)} className="p-1 text-muted-foreground"><MoreVertical size={20} /></button>
      </div>

      {/* Messages */}
      <div className="messages-area px-4 py-4 space-y-2">
        {messages.length === 0 && (
          <div className="text-center py-12 animate-fade-in">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <span className="text-3xl">👋</span>
            </div>
            <p className="text-muted-foreground text-sm">You both survived the quest. Say hi!</p>
          </div>
        )}
        {messages.map((m: any) => {
          const mine = m.senderId === userProfile?.uid;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[75%] px-4 py-2.5 rounded-2xl text-sm ${mine ? "bg-primary text-primary-foreground rounded-br-md" : "bg-card border border-border rounded-bl-md"}`}>
                <p>{m.text}</p>
                <p className={`text-[10px] mt-1 ${mine ? "text-primary-foreground/70" : "text-muted-foreground"}`}>{formatTime(m.timestamp)}</p>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Input & Toolbar */}
      <div className="input-bar">
        {/* Quest Toolbar */}
        <div className="flex gap-2 mb-3 px-1">
          <button onClick={() => handleQuestInitiate("music")} disabled={isInitiatingQuest} className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-card border border-border text-[10px] font-black uppercase tracking-wider text-muted-foreground hover:text-primary hover:border-primary transition shadow-sm">
            <Music size={14} className="text-primary" /> Music Quest
          </button>
          <button onClick={() => handleQuestInitiate("game")} disabled={isInitiatingQuest} className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-card border border-border text-[10px] font-black uppercase tracking-wider text-muted-foreground hover:text-primary hover:border-primary transition shadow-sm">
            <Gamepad2 size={14} className="text-primary" /> Game Quest
          </button>
        </div>
        
        <div className="flex gap-2">
          <input
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === "Enter" && sendMessage()}
            placeholder="Type a message..."
            className="flex-1 px-4 py-3 rounded-2xl border border-border bg-background text-sm font-medium focus:outline-none focus:ring-4 focus:ring-primary/20 focus:border-primary transition"
          />
          <button onClick={sendMessage} disabled={!input.trim()} className="w-12 h-12 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center disabled:opacity-40 shadow-lg shadow-primary/20 transition-transform active:scale-90">
            <Send size={20} />
          </button>
        </div>
      </div>

      {/* Menu */}
      <SlideUpPanel open={showMenu} onClose={() => setShowMenu(false)}>
        <div className="space-y-2">
          <button onClick={() => { setShowMenu(false); setShowUnmatch(true); }} className="w-full text-left px-4 py-3 rounded-xl hover:bg-muted text-sm font-medium text-destructive">Unmatch</button>
          <button onClick={() => { setShowMenu(false); setShowReport(true); }} className="w-full text-left px-4 py-3 rounded-xl hover:bg-muted text-sm font-medium">Report User</button>
        </div>
      </SlideUpPanel>

      <ConfirmModal open={showUnmatch} title="Unmatch?" message="This will delete the conversation permanently." confirmLabel="Unmatch" danger onConfirm={handleUnmatch} onCancel={() => setShowUnmatch(false)} />

      {/* Report Modal */}
      {showReport && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-charcoal/40 p-4" onClick={() => setShowReport(false)}>
          <div className="bg-card rounded-xl p-6 w-full max-w-[340px] shadow-xl animate-fade-in" onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-semibold mb-4">Report User</h3>
            <select value={reportReason} onChange={e => setReportReason(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-border bg-background text-sm mb-3">
              <option value="">Select reason</option>
              <option value="harassment">Harassment</option>
              <option value="spam">Spam</option>
              <option value="inappropriate">Inappropriate Content</option>
              <option value="fake">Fake Profile</option>
              <option value="other">Other</option>
            </select>
            <textarea value={reportDetail} onChange={e => setReportDetail(e.target.value)} placeholder="Additional details (optional)" className="w-full px-4 py-3 rounded-xl border border-border bg-background text-sm mb-4 h-20 resize-none" />
            <div className="flex gap-3">
              <button onClick={() => setShowReport(false)} className="flex-1 py-2.5 rounded-lg border border-border text-sm font-medium">Cancel</button>
              <button onClick={handleReport} disabled={!reportReason} className="flex-1 py-2.5 rounded-lg bg-destructive text-primary-foreground text-sm font-medium disabled:opacity-40">Submit</button>
            </div>
          </div>
        </div>
      )}

      {/* Feedback */}
      <SlideUpPanel open={showFeedback} onClose={() => setShowFeedback(false)}>
        <h3 className="text-lg font-bold mb-2 text-center">How comfortable did you feel?</h3>
        <div className="flex justify-center gap-6 mt-4">
          <button onClick={() => handleFeedback(true)} className="flex flex-col items-center gap-2 p-4 rounded-xl hover:bg-muted transition">
            <ThumbsUp size={32} className="text-primary" />
            <span className="text-xs font-medium">Great!</span>
          </button>
          <button onClick={() => handleFeedback(false)} className="flex flex-col items-center gap-2 p-4 rounded-xl hover:bg-muted transition">
            <ThumbsDown size={32} className="text-muted-foreground" />
            <span className="text-xs font-medium">Not great</span>
          </button>
        </div>
      </SlideUpPanel>
    </div>
  );
};

export default ChatRoom;
