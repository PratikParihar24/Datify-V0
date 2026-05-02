import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { doc, getDoc, collection, query, orderBy, onSnapshot, addDoc, serverTimestamp, updateDoc, deleteDoc, where, getDocs, Timestamp, arrayUnion } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth, UserProfile } from "@/contexts/AuthContext";
import Avatar from "@/components/Avatar";
import LoadingSpinner from "@/components/LoadingSpinner";
import SlideUpPanel from "@/components/SlideUpPanel";
import ConfirmModal from "@/components/ConfirmModal";
import { toast } from "sonner";
import { ArrowLeft, SendHorizontal, MoreVertical, ThumbsUp, ThumbsDown, Music, Gamepad2, Eye, X, Copy, Edit2, Trash2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface MessageBubbleProps {
  m: any;
  mine: boolean;
  isSystem: boolean;
  onLongPress: (m: any) => void;
  formatTime: (ts: any) => string;
}

const MessageBubble = ({ m, mine, isSystem, onLongPress, formatTime }: MessageBubbleProps) => {
  const pressTimer = useRef<NodeJS.Timeout | null>(null);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (isSystem) return;
    pressTimer.current = setTimeout(() => {
      onLongPress(m);
    }, 2000);
  };

  const handlePointerUp = () => {
    if (pressTimer.current) clearTimeout(pressTimer.current);
  };

  if (isSystem) {
    return (
      <div className="flex justify-center my-4 animate-fade-in">
        <div className="px-6 py-2 rounded-full bg-white/5 border border-white/5 backdrop-blur-md">
          <p className="text-[10px] text-primary font-bold uppercase tracking-[0.2em]">{m.text}</p>
        </div>
      </div>
    );
  }

  return (
    <motion.div 
      layout
      initial={{ opacity: 0, y: 10, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
      className={`flex flex-col ${mine ? "items-end" : "items-start"} group relative`}
    >
      <div 
        className={`flex items-end gap-2 max-w-[85%] ${mine ? "flex-row-reverse" : "flex-row"}`}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onContextMenu={(e) => { e.preventDefault(); onLongPress(m); }}
      >
        <div className={`relative px-5 py-4 rounded-3xl text-sm font-medium leading-relaxed transition-all duration-300 shadow-xl select-none cursor-pointer ${mine ? "bg-gradient-brand text-white rounded-tr-none" : "bg-white/10 text-white/90 backdrop-blur-md border border-white/5 rounded-tl-none"}`}>
          <p>{m.text}</p>
        </div>
      </div>
      <p className="text-[9px] text-white/30 mt-2 px-2 font-bold uppercase tracking-widest flex items-center gap-1">
        {formatTime(m.timestamp)}
        {m.isEdited && <span className="lowercase text-white/20">(edited)</span>}
      </p>
    </motion.div>
  );
};

const ChatRoom = () => {
  const { id } = useParams<{ id: string }>();
  const { userProfile, firebaseUser } = useAuth();
  const [messages, setMessages] = useState<any[]>([]);
  const [partnerName, setPartnerName] = useState("");
  const [partnerId, setPartnerId] = useState("");
  const [partnerAvatarUrl, setPartnerAvatarUrl] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [streak, setStreak] = useState(0);
  const [showMenu, setShowMenu] = useState(false);
  const [showUnmatch, setShowUnmatch] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportDetail, setReportDetail] = useState("");
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedbackGiven, setFeedbackGiven] = useState(false);
  const [isInitiatingQuest, setIsInitiatingQuest] = useState(false);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [actionMenuMessage, setActionMenuMessage] = useState<any | null>(null);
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
        
        // Streak calculation
        const lastDate = data.lastStreakDate || "";
        const today = new Date().toISOString().split("T")[0];
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStr = yesterday.toISOString().split("T")[0];
        if (lastDate === today || lastDate === yesterdayStr) {
          setStreak(data.streak || 0);
        }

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
    
    if (editingMessageId) {
      await updateDoc(doc(db, "chats", id, "messages", editingMessageId), {
        text,
        isEdited: true
      });
      setEditingMessageId(null);
      return;
    }

    await addDoc(collection(db, "chats", id, "messages"), {
      senderId: firebaseUser.uid,
      text,
      timestamp: serverTimestamp(),
    });
    const chatRef = doc(db, "chats", id);
    const chatSnap = await getDoc(chatRef);
    const chatData = chatSnap.data();
    const today = new Date().toISOString().split("T")[0];
    const lastDate = chatData?.lastStreakDate || "";
    
    let newStreak = chatData?.streak || 0;
    if (lastDate !== today) {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toISOString().split("T")[0];
      
      if (lastDate === yesterdayStr) {
        newStreak += 1;
      } else {
        newStreak = 1;
      }
    }

    await updateDoc(chatRef, {
      lastMessage: text,
      lastMessageAt: serverTimestamp(),
      lastMessageSenderId: firebaseUser.uid,
      streak: newStreak,
      lastStreakDate: today
    });
  };

  const handleQuestInitiate = async (type: "music" | "game" | "reveal") => {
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
          revealData: type === "reveal" ? { statements: [], lieIndex: null, chosenIndex: null } : null,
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
      // 1. Set all related quests to archived
      const q1 = query(collection(db, "quests"), where("senderId", "==", userProfile.uid), where("receiverId", "==", partnerId));
      const q2 = query(collection(db, "quests"), where("receiverId", "==", userProfile.uid), where("senderId", "==", partnerId));
      const [s1, s2] = await Promise.all([getDocs(q1), getDocs(q2)]);
      const batchPromises = [...s1.docs, ...s2.docs].map(d => updateDoc(doc(db, "quests", d.id), { status: "archived" }));
      await Promise.all(batchPromises);

      // 2. Soft Unmatch: Add current user to hiddenBy
      await updateDoc(doc(db, "chats", id), {
        hiddenBy: arrayUnion(userProfile.uid)
      });
      
      toast("Connection dissolved");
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

  const isMessageEditable = (timestamp: any) => {
    if (!timestamp?.toDate) return false;
    const messageTime = timestamp.toDate().getTime();
    const now = Date.now();
    const diffInMinutes = (now - messageTime) / (1000 * 60);
    return diffInMinutes <= 10;
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard");
    setActionMenuMessage(null);
  };

  const startEditing = (msg: any) => {
    setEditingMessageId(msg.id);
    setInput(msg.text);
    setActionMenuMessage(null);
    setTimeout(() => {
      textareaRef.current?.focus();
    }, 100);
  };

  const handleDeleteMenu = async (msgId: string) => {
    setActionMenuMessage(null);
    await deleteMessage(msgId);
  };

  if (loading) return <div className="app-container min-h-screen bg-[#0d0008]"><LoadingSpinner /></div>;

  return (
    <div className="app-container min-h-screen bg-[#0d0008] flex flex-col page-enter">
      {/* Header */}
      <div className="flex items-center gap-3 px-6 py-4 border-b border-white/5 bg-white/[0.02] backdrop-blur-xl z-20 sticky top-0 shadow-2xl">
        <button onClick={() => navigate("/chat")} className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white/60 hover:text-white transition-all"><ArrowLeft size={20} /></button>
        <Avatar src={partnerAvatarUrl} name={partnerName} className="w-10 h-10 border border-white/10 shadow-lg text-sm" />
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <span className="font-display italic text-white text-lg tracking-tight">{partnerName}</span>
            {streak > 0 && (
              <div className={`flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-orange-500/10 border border-orange-500/20 ${streak > 3 ? "glow-orange animate-pulse" : ""}`}>
                <span className="text-[10px]">🔥</span>
                <span className="text-[10px] font-black text-orange-500">{streak}</span>
              </div>
            )}
          </div>
          <p className="text-[9px] text-primary font-bold uppercase tracking-widest mt-0.5">Sanctuary Connected</p>
        </div>
        <button onClick={() => setShowMenu(true)} className="w-10 h-10 rounded-full hover:bg-white/5 flex items-center justify-center text-white/40 transition-colors"><MoreVertical size={20} /></button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-6 py-8 flex flex-col gap-6 custom-scrollbar">
        {messages.length === 0 && (
          <div className="flex-1 flex flex-col items-center justify-center text-center opacity-40 animate-fade-in py-20">
            <div className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center mb-6 border border-primary/20 shadow-[0_0_30px_rgba(255,26,102,0.1)]">
              <span className="text-4xl">✨</span>
            </div>
            <h3 className="text-xl font-display italic text-white mb-2">The Silence of the Muse</h3>
            <p className="text-xs max-w-[200px] leading-relaxed">Break the silence with a song or a challenge.</p>
          </div>
        )}
        
        <AnimatePresence initial={false}>
          {messages.map((m: any) => {
            const mine = m.senderId === userProfile?.uid;
            const isSystem = m.senderId === "system";
            
            return (
              <MessageBubble 
                key={m.id} 
                m={m} 
                mine={mine} 
                isSystem={isSystem} 
                onLongPress={setActionMenuMessage}
                formatTime={formatTime}
              />
            );
          })}
        </AnimatePresence>
        <div ref={messagesEndRef} />
      </div>

      {/* Input Bar */}
      <div className="sticky bottom-0 z-30 p-6 bg-[#0d0008]/90 backdrop-blur-md border-t border-white/5 shadow-[0_-20px_40px_rgba(0,0,0,0.5)]">
        {/* Quest Toolbar */}
        <div className="flex items-center gap-3 mb-6">
          <button 
            onClick={() => handleQuestInitiate("music")} 
            disabled={isInitiatingQuest} 
            className="flex-1 flex items-center justify-center gap-3 py-3 rounded-2xl bg-white/[0.03] border border-white/5 text-[10px] font-bold uppercase tracking-widest text-white/60 hover:text-primary hover:border-primary/40 hover:bg-primary/5 transition-all duration-300 shadow-inner group active:scale-95"
          >
            <Music size={16} className="text-primary group-hover:scale-110 transition-transform" /> Music Quest
          </button>
          <button 
            onClick={() => handleQuestInitiate("game")} 
            disabled={isInitiatingQuest} 
            className="flex-1 flex items-center justify-center gap-3 py-3 rounded-2xl bg-white/[0.03] border border-white/5 text-[10px] font-bold uppercase tracking-widest text-white/60 hover:text-primary hover:border-primary/40 hover:bg-primary/5 transition-all duration-300 shadow-inner group active:scale-95"
          >
            <Gamepad2 size={16} className="text-primary group-hover:scale-110 transition-transform" /> Game
          </button>
          <button 
            onClick={() => handleQuestInitiate("reveal")} 
            disabled={isInitiatingQuest} 
            className="flex-1 flex items-center justify-center gap-3 py-3 rounded-2xl bg-white/[0.03] border border-white/5 text-[10px] font-bold uppercase tracking-widest text-white/60 hover:text-primary hover:border-primary/40 hover:bg-primary/5 transition-all duration-300 shadow-inner group active:scale-95"
          >
            <Eye size={16} className="text-primary group-hover:scale-110 transition-transform" /> Reveal
          </button>
        </div>
        
        <AnimatePresence>
          {editingMessageId && (
            <motion.div 
              initial={{ opacity: 0, height: 0, marginBottom: 0 }}
              animate={{ opacity: 1, height: "auto", marginBottom: 12 }}
              exit={{ opacity: 0, height: 0, marginBottom: 0 }}
              className="flex items-center justify-between px-4 py-3 rounded-2xl bg-pink-500/10 border border-pink-500/20 text-pink-500 text-xs font-bold uppercase tracking-widest overflow-hidden shadow-lg backdrop-blur-md"
            >
              <div className="flex items-center gap-2">
                <Edit2 size={14} className="text-pink-400" /> <span className="mt-0.5">Editing Message...</span>
              </div>
              <button 
                onClick={() => { setEditingMessageId(null); setInput(""); }} 
                className="p-1.5 hover:bg-pink-500/20 rounded-full transition-colors text-pink-400"
              >
                <X size={14} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <div className={`flex items-end gap-3 rounded-[2rem] p-3 transition-all duration-500 group ${
          !input.trim() 
            ? "bg-[#120409] border border-white/[0.02] shadow-[inset_0_4px_15px_rgba(0,0,0,0.8)] backdrop-blur-3xl" 
            : "card-glass bg-white/[0.04] border border-pink-500/30 backdrop-blur-xl shadow-[inset_0_0_15px_rgba(236,72,153,0.1)]"
        }`}>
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
            placeholder="Whisper something..."
            rows={1}
            className="flex-1 px-4 py-2 bg-transparent border-none ring-0 focus:ring-0 text-sm font-medium resize-none max-h-[120px] outline-none shadow-none text-white placeholder:text-white/20 transition-all custom-scrollbar"
          />
          <motion.button 
            whileTap={{ scale: 0.9 }}
            onClick={sendMessage} 
            disabled={!input.trim()} 
            className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 transition-all duration-300 mb-[1px] ${
              input.trim() 
                ? "bg-pink-500 text-white shadow-[0_0_15px_rgba(236,72,153,0.6)] hover:bg-pink-400" 
                : "bg-white/[0.02] border border-white/5 text-white/30 opacity-60 cursor-not-allowed shadow-[inset_0_2px_10px_rgba(0,0,0,0.5)]"
            }`}
          >
            <SendHorizontal size={20} className={input.trim() ? "translate-x-[2px]" : ""} />
          </motion.button>
        </div>
      </div>

      {/* Action Menu (Floating) */}
      <AnimatePresence>
        {actionMenuMessage && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setActionMenuMessage(null)}>
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="card-glass border border-pink-500/30 p-2 min-w-[220px] flex flex-col gap-1 shadow-[0_0_30px_rgba(236,72,153,0.15)]"
              onClick={e => e.stopPropagation()}
            >
              <button onClick={() => handleCopy(actionMenuMessage.text)} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-white/5 text-sm font-medium text-white transition-colors group">
                <Copy size={16} className="text-white/40 group-hover:text-white transition-colors" /> Copy Text
              </button>
              
              {actionMenuMessage.senderId === userProfile?.uid && isMessageEditable(actionMenuMessage.timestamp) && (
                <button onClick={() => startEditing(actionMenuMessage)} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-white/5 text-sm font-medium text-white transition-colors group">
                  <Edit2 size={16} className="text-white/40 group-hover:text-white transition-colors" /> Edit Message
                </button>
              )}
              
              {actionMenuMessage.senderId === userProfile?.uid && (
                <button onClick={() => handleDeleteMenu(actionMenuMessage.id)} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-red-500/10 text-sm font-medium text-red-500 transition-colors group mt-1 border-t border-white/5">
                  <Trash2 size={16} className="text-red-500/60 group-hover:text-red-500 transition-colors" /> Delete
                </button>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Menus & Modals */}
      <SlideUpPanel open={showMenu} onClose={() => setShowMenu(false)}>
        <div className="p-4 space-y-3">
          <div className="text-center mb-6">
            <h3 className="text-xl font-display italic text-white mb-1">Sanctuary Settings</h3>
            <p className="text-[10px] text-muted-foreground uppercase tracking-widest">Manage your connection</p>
          </div>
          <button onClick={() => { setShowMenu(false); setShowUnmatch(true); }} className="w-full text-left px-6 py-5 rounded-2xl bg-red-500/5 border border-red-500/10 hover:bg-red-500/10 text-sm font-bold text-red-500 flex items-center justify-between group transition-all">
            Unmatch User <ArrowLeft size={16} className="rotate-180 group-hover:translate-x-1 transition-transform" />
          </button>
          <button onClick={() => { setShowMenu(false); setShowReport(true); }} className="w-full text-left px-6 py-5 rounded-2xl bg-white/5 border border-white/5 hover:bg-white/10 text-sm font-bold text-white/80 flex items-center justify-between group transition-all">
            Report Profile <ArrowLeft size={16} className="rotate-180 group-hover:translate-x-1 transition-transform" />
          </button>
        </div>
      </SlideUpPanel>

      <ConfirmModal 
        open={showUnmatch} 
        title="Unmatch Connection?" 
        message="This will dissolve the sanctuary between you and erase all shared echoes." 
        confirmLabel="Dissolve" 
        danger 
        onConfirm={handleUnmatch} 
        onCancel={() => setShowUnmatch(false)} 
      />

      {/* Report Modal */}
      {showReport && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-6" onClick={() => setShowReport(false)}>
          <div className="card-glass !p-8 w-full max-w-sm shadow-2xl animate-fade-in" onClick={e => e.stopPropagation()}>
            <h3 className="text-2xl font-display italic mb-2 tracking-tight text-white">Report Muse</h3>
            <p className="text-[10px] text-white/40 uppercase tracking-widest font-bold mb-6">Preserving the sanctuary safety</p>
            
            <select value={reportReason} onChange={e => setReportReason(e.target.value)} className="w-full px-5 py-4 rounded-2xl border border-white/10 bg-white/5 text-sm mb-4 font-bold text-white focus:outline-none focus:border-primary/50 transition-colors">
              <option value="" className="bg-[#0d0008]">Select reason</option>
              <option value="harassment" className="bg-[#0d0008]">Harassment</option>
              <option value="spam" className="bg-[#0d0008]">Spam</option>
              <option value="inappropriate" className="bg-[#0d0008]">Inappropriate Content</option>
              <option value="fake" className="bg-[#0d0008]">Fake Profile</option>
              <option value="other" className="bg-[#0d0008]">Other</option>
            </select>
            
            <textarea value={reportDetail} onChange={e => setReportDetail(e.target.value)} placeholder="Additional details (optional)" className="w-full px-5 py-4 rounded-2xl border border-white/10 bg-white/5 text-sm mb-8 h-32 resize-none font-medium text-white focus:outline-none focus:border-primary/50 transition-colors" />
            
            <div className="flex gap-4">
              <button onClick={() => setShowReport(false)} className="flex-1 py-4 rounded-2xl border border-white/10 text-xs font-bold uppercase tracking-widest hover:bg-white/5 transition-all">Cancel</button>
              <button onClick={handleReport} disabled={!reportReason} className="btn-primary flex-1 !py-4 shadow-xl disabled:opacity-20">Submit</button>
            </div>
          </div>
        </div>
      )}

      {/* Feedback */}
      <SlideUpPanel open={showFeedback} onClose={() => setShowFeedback(false)}>
        <div className="text-center mb-8">
          <h3 className="text-2xl font-display italic text-white mb-2">The Vibe Check</h3>
          <p className="text-[10px] text-white/40 uppercase tracking-[0.2em] font-bold">Harmony verification in progress</p>
        </div>
        
        <div className="flex justify-center gap-12 mt-4 pb-8">
          <button onClick={() => handleFeedback(true)} className="flex flex-col items-center gap-4 group transition-all">
            <div className="w-20 h-20 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center group-hover:scale-110 group-hover:bg-primary group-active:scale-95 transition-all duration-500 shadow-lg">
              <ThumbsUp size={36} className="text-primary group-hover:text-white transition-colors" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-[0.3em] text-white/60 group-hover:text-primary transition-colors">Resonating</span>
          </button>
          <button onClick={() => handleFeedback(false)} className="flex flex-col items-center gap-4 group transition-all">
            <div className="w-20 h-20 rounded-full bg-white/5 border border-white/10 flex items-center justify-center group-hover:scale-110 group-hover:bg-white group-hover:text-black group-active:scale-95 transition-all duration-500 shadow-lg">
              <ThumbsDown size={36} className="text-white/40 group-hover:text-black transition-colors" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-[0.3em] text-white/40 group-hover:text-white transition-colors">Dissonant</span>
          </button>
        </div>
      </SlideUpPanel>
    </div>
  );
};

export default ChatRoom;
