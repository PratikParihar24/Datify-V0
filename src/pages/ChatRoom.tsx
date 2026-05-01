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
  const textareaRef = useRef<HTMLTextAreaElement>(null);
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
      if (msgs.length >= 20 && !feedbackGiven) {
        const myMsgs = msgs.filter((m: any) => m.senderId === userProfile?.uid);
        if (myMsgs.length >= 10) setShowFeedback(true);
      }
    });
    return unsub;
  }, [id, userProfile, feedbackGiven]);

  // Auto-expand textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  }, [input]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = async () => {
    if (!input.trim() || !id || !firebaseUser) return;
    const text = input.trim();
    setInput("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
    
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
          status: "active", 
          senderDone: false,
          receiverDone: false,
          senderSong: "",
          receiverSong: "",
          chatUnlocked: true,
          expiresAt: Timestamp.fromDate(new Date(Date.now() + 48 * 60 * 60 * 1000)),
          createdAt: serverTimestamp(),
          currentRound: type === "game" ? 1 : null,
          gameAnswers: type === "game" ? {} : null,
          isReplay: true,
          chatId: id
        });
        toast("Quest started with " + partnerName);
        navigate(`/quests/active/${docRef.id}`);
      }
    } catch { toast.error("Failed to start quest"); }
    setIsInitiatingQuest(false);
  };

  const handleUnmatch = async () => {
    if (!id || !userProfile || !partnerId) return;
    try {
      // 1. Set all related quests to abandoned
      const q1 = query(collection(db, "quests"), where("senderId", "==", userProfile.uid), where("receiverId", "==", partnerId));
      const q2 = query(collection(db, "quests"), where("receiverId", "==", userProfile.uid), where("senderId", "==", partnerId));
      const [s1, s2] = await Promise.all([getDocs(q1), getDocs(q2)]);
      const batchPromises = [...s1.docs, ...s2.docs].map(d => updateDoc(doc(db, "quests", d.id), { status: "abandoned" }));
      await Promise.all(batchPromises);

      // 2. Delete all messages in the subcollection
      const msgsQuery = query(collection(db, "chats", id, "messages"));
      const msgsSnap = await getDocs(msgsQuery);
      const deleteMsgsPromises = msgsSnap.docs.map(d => deleteDoc(d.ref));
      await Promise.all(deleteMsgsPromises);

      // 3. Delete the chat document
      await deleteDoc(doc(db, "chats", id));
      
      toast("Unmatched successfully");
      navigate("/chat", { replace: true });
    } catch (e) {
      console.error("Unmatch error:", e);
      toast.error("Failed to unmatch");
    }
  };

  const deleteMessage = async (msgId: string) => {
    if (!id) return;
    try {
      await deleteDoc(doc(db, "chats", id, "messages", msgId));
      toast("Message deleted");
    } catch (e) {
      toast.error("Failed to delete message");
    }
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
    <div className="chat-container">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-border bg-card z-10 shadow-sm">
        <button onClick={() => navigate("/chat")} className="p-2 -ml-2 text-muted-foreground"><ArrowLeft size={20} /></button>
        <Avatar src={partnerAvatarUrl} name={partnerName} className="w-8 h-8 text-sm" />
        <span className="font-bold text-sm flex-1 tracking-tight">{partnerName}</span>
        <button onClick={() => setShowMenu(true)} className="p-1 text-muted-foreground"><MoreVertical size={20} /></button>
      </div>

      {/* Messages */}
      <div className="messages-area flex flex-col">
        {messages.length === 0 && (
          <div className="text-center py-24 animate-fade-in opacity-50">
            <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4 border border-primary/20">
              <span className="text-4xl">👋</span>
            </div>
            <p className="text-sm font-medium tracking-tight">You've unlocked the connection.</p>
            <p className="text-xs">Start a conversation or a quest!</p>
          </div>
        )}
        {messages.map((m: any) => {
          const mine = m.senderId === userProfile?.uid;
          return (
            <div key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"} mb-4 group`}>
              <div className="flex items-center gap-2 max-w-[85%]">
                {mine && (
                  <button 
                    onClick={() => deleteMessage(m.id)} 
                    className="opacity-0 group-hover:opacity-100 p-1.5 text-muted-foreground hover:text-destructive transition-opacity"
                    title="Delete message"
                  >
                    <MoreVertical size={14} className="rotate-90" />
                  </button>
                )}
                <div className={`message-bubble ${mine ? "message-sent shadow-md" : "message-received shadow-sm"}`}>
                  <p>{m.text}</p>
                </div>
              </div>
              <p className="text-[10px] text-muted-foreground mt-1 px-1 font-medium">
                {formatTime(m.timestamp)}
              </p>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Fixed Input Bar */}
      <div className="input-bar">
        {/* Quest Toolbar */}
        <div className="flex items-center gap-2 mb-3 px-1">
          <button 
            onClick={() => handleQuestInitiate("music")} 
            disabled={isInitiatingQuest} 
            className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#16213E] border border-primary/30 text-[10px] font-black uppercase tracking-wider text-muted-foreground hover:text-primary hover:border-primary transition shadow-sm active:scale-95"
          >
            <Music size={14} className="text-primary" /> Music Quest
          </button>
          <button 
            onClick={() => handleQuestInitiate("game")} 
            disabled={isInitiatingQuest} 
            className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#16213E] border border-primary/30 text-[10px] font-black uppercase tracking-wider text-muted-foreground hover:text-primary hover:border-primary transition shadow-sm active:scale-95"
          >
            <Gamepad2 size={14} className="text-primary" /> Game Quest
          </button>
        </div>
        
        <div 
          className="flex items-end gap-2 px-3 py-2 transition-all duration-200"
          style={{ 
            backgroundColor: "#0F3460", 
            borderRadius: "24px",
            border: "1px solid rgba(232, 130, 106, 0.3)"
          }}
        >
          <textarea
            ref={textareaRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            placeholder="Type a message..."
            rows={1}
            className="flex-1 px-2 py-1 bg-transparent border-none focus:ring-0 text-sm font-medium resize-none max-h-[120px] outline-none shadow-none"
            style={{ border: "none", boxShadow: "none", backgroundColor: "transparent" }}
          />
          <button 
            onClick={sendMessage} 
            disabled={!input.trim()} 
            className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center disabled:opacity-40 shadow-lg shadow-primary/20 transition-transform active:scale-90 mb-[1px] shrink-0"
          >
            <Send size={18} />
          </button>
        </div>
      </div>

      {/* Menus & Modals */}
      <SlideUpPanel open={showMenu} onClose={() => setShowMenu(false)}>
        <div className="space-y-2 p-2">
          <button onClick={() => { setShowMenu(false); setShowUnmatch(true); }} className="w-full text-left px-4 py-4 rounded-2xl hover:bg-red-500/10 text-sm font-bold text-red-500 flex items-center gap-3 transition">
            Unmatch User
          </button>
          <button onClick={() => { setShowMenu(false); setShowReport(true); }} className="w-full text-left px-4 py-4 rounded-2xl hover:bg-muted text-sm font-bold flex items-center gap-3 transition">
            Report Profile
          </button>
        </div>
      </SlideUpPanel>

      <ConfirmModal open={showUnmatch} title="Unmatch Connection?" message="All messages and quest history will be permanently deleted." confirmLabel="Unmatch" danger onConfirm={handleUnmatch} onCancel={() => setShowUnmatch(false)} />

      {/* Report Modal */}
      {showReport && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={() => setShowReport(false)}>
          <div className="bg-card rounded-3xl p-6 w-full max-w-[340px] shadow-2xl animate-fade-in" onClick={e => e.stopPropagation()}>
            <h3 className="text-xl font-black mb-1 tracking-tight italic uppercase">Report User</h3>
            <p className="text-xs text-muted-foreground mb-4">Your report is anonymous and helps us stay safe.</p>
            <select value={reportReason} onChange={e => setReportReason(e.target.value)} className="w-full px-4 py-3 rounded-2xl border border-border bg-background text-sm mb-3 font-medium">
              <option value="">Select reason</option>
              <option value="harassment">Harassment</option>
              <option value="spam">Spam</option>
              <option value="inappropriate">Inappropriate Content</option>
              <option value="fake">Fake Profile</option>
              <option value="other">Other</option>
            </select>
            <textarea value={reportDetail} onChange={e => setReportDetail(e.target.value)} placeholder="Additional details (optional)" className="w-full px-4 py-3 rounded-2xl border border-border bg-background text-sm mb-6 h-24 resize-none font-medium" />
            <div className="flex gap-3">
              <button onClick={() => setShowReport(false)} className="flex-1 py-3 rounded-xl border border-border text-sm font-bold">Cancel</button>
              <button onClick={handleReport} disabled={!reportReason} className="flex-1 py-3 rounded-xl bg-destructive text-primary-foreground text-sm font-bold disabled:opacity-40">Submit</button>
            </div>
          </div>
        </div>
      )}

      {/* Feedback */}
      <SlideUpPanel open={showFeedback} onClose={() => setShowFeedback(false)}>
        <h3 className="text-xl font-black mb-2 text-center tracking-tighter uppercase italic">How's the vibe?</h3>
        <p className="text-xs text-muted-foreground text-center mb-6">Your feedback helps us match you better.</p>
        <div className="flex justify-center gap-8 mt-4 pb-4">
          <button onClick={() => handleFeedback(true)} className="flex flex-col items-center gap-3 p-5 rounded-3xl hover:bg-primary/10 transition group">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center group-hover:scale-110 transition">
              <ThumbsUp size={32} className="text-primary" />
            </div>
            <span className="text-xs font-black uppercase tracking-widest">Great!</span>
          </button>
          <button onClick={() => handleFeedback(false)} className="flex flex-col items-center gap-3 p-5 rounded-3xl hover:bg-muted transition group">
            <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center group-hover:scale-110 transition text-muted-foreground">
              <ThumbsDown size={32} />
            </div>
            <span className="text-xs font-black uppercase tracking-widest">Not great</span>
          </button>
        </div>
      </SlideUpPanel>
    </div>
  );
};

export default ChatRoom;
