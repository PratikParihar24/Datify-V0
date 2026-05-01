import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { collection, query, where, getDocs, doc, getDoc, orderBy, limit } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import Avatar from "@/components/Avatar";
import LoadingSpinner from "@/components/LoadingSpinner";

const ChatInbox = () => {
  const { userProfile } = useAuth();
  const [chats, setChats] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    if (!userProfile) return;
    const fetchChats = async () => {
      setLoading(true);
      try {
        const q = query(collection(db, "chats"), where("participants", "array-contains", userProfile.uid));
        const snap = await getDocs(q);
        const chatList = await Promise.all(snap.docs.map(async d => {
          const data = d.data();
          
          // Soft Unmatch Filter
          if (data.hiddenBy && data.hiddenBy.includes(userProfile.uid)) return null;

          const partnerId = data.participants.find((p: string) => p !== userProfile.uid);
          const uSnap = await getDoc(doc(db, "users", partnerId));
          const partner = uSnap.data();
          // Get last message
          const msgQ = query(collection(db, "chats", d.id, "messages"), orderBy("timestamp", "desc"), limit(1));
          const msgSnap = await getDocs(msgQ);
          const lastMsg = msgSnap.docs[0]?.data();
          const lastMessageDate = data.lastStreakDate || "";
          const today = new Date().toISOString().split("T")[0];
          const yesterday = new Date();
          yesterday.setDate(yesterday.getDate() - 1);
          const yesterdayStr = yesterday.toISOString().split("T")[0];
          
          let currentStreak = data.streak || 0;
          if (lastMessageDate !== today && lastMessageDate !== yesterdayStr) {
            currentStreak = 0;
          }

          return {
            id: d.id,
            partnerId,
            partnerName: partner?.name || "Unknown",
            partnerAvatarUrl: partner?.avatarUrl || null,
            lastMessage: lastMsg?.text || "",
            lastMessageAt: lastMsg?.timestamp?.toDate() || data.unlockedAt?.toDate(),
            streak: currentStreak
          };
        }));
        const filtered = chatList.filter(Boolean) as any[];
        filtered.sort((a, b) => (b.lastMessageAt?.getTime() || 0) - (a.lastMessageAt?.getTime() || 0));
        setChats(filtered);
      } catch { }
      setLoading(false);
    };
    fetchChats();
  }, [userProfile]);

  const timeAgo = (date: Date | null) => {
    if (!date) return "";
    const diff = Date.now() - date.getTime();
    if (diff < 60000) return "now";
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h`;
    return `${Math.floor(diff / 86400000)}d`;
  };

  return (
    <div className="app-container min-h-screen bg-[#0d0008] px-6 pt-8 pb-32 page-enter">
      <div className="flex justify-between items-center mb-10">
        <h1 className="text-3xl font-display italic text-white">Sanctuary</h1>
        <div className="w-10 h-1 bg-gradient-brand rounded-full opacity-40" />
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-24 bg-white/5 rounded-3xl animate-pulse" />
          ))}
        </div>
      ) : chats.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center py-24 opacity-40">
          <div className="w-24 h-24 rounded-full bg-white/5 flex items-center justify-center mb-6 border border-white/10">
            <span className="text-4xl">🔮</span>
          </div>
          <h3 className="text-xl font-display italic text-white mb-2">The Silence of Echoes</h3>
          <p className="text-[10px] uppercase tracking-widest leading-relaxed max-w-[200px]">Unlock a connection through a shared journey to speak.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {chats.map(c => (
            <button 
              key={c.id} 
              onClick={() => navigate(`/chat/room/${c.id}`)} 
              className="card-glass !bg-white/[0.03] !border-white/5 !p-4 w-full flex items-center gap-5 group hover:border-primary/30 transition-all duration-500 shadow-2xl animate-slide-up"
            >
              <div className="relative">
                <Avatar src={c.partnerAvatarUrl} name={c.partnerName} className="w-16 h-16 border border-white/10 group-hover:scale-105 transition-transform" />
                <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-primary rounded-full border-2 border-[#0d0008] shadow-lg" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-center mb-1">
                  <div className="flex items-center gap-2">
                    <span className="font-display italic text-white text-lg group-hover:text-primary transition-colors">{c.partnerName}</span>
                    {c.streak > 0 && (
                      <div className={`flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-orange-500/10 border border-orange-500/20 ${c.streak > 3 ? "glow-orange animate-pulse" : ""}`}>
                        <span className="text-[10px]">🔥</span>
                        <span className="text-[10px] font-black text-orange-500">{c.streak}</span>
                      </div>
                    )}
                  </div>
                  <span className="text-[9px] text-white/30 font-bold uppercase tracking-widest">{timeAgo(c.lastMessageAt)}</span>
                </div>
                <p className="text-xs text-white/50 truncate italic pr-4 font-medium">
                  {c.lastMessage ? `"${c.lastMessage}"` : "The silence awaits your voice..."}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default ChatInbox;
