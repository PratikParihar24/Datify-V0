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
          const partnerId = data.participants.find((p: string) => p !== userProfile.uid);
          const uSnap = await getDoc(doc(db, "users", partnerId));
          const partner = uSnap.data();
          // Get last message
          const msgQ = query(collection(db, "chats", d.id, "messages"), orderBy("timestamp", "desc"), limit(1));
          const msgSnap = await getDocs(msgQ);
          const lastMsg = msgSnap.docs[0]?.data();
          return {
            id: d.id,
            partnerId,
            partnerName: partner?.name || "Unknown",
            partnerAvatarUrl: partner?.avatarUrl || null,
            lastMessage: lastMsg?.text || "",
            lastMessageAt: lastMsg?.timestamp?.toDate() || data.unlockedAt?.toDate(),
          };
        }));
        chatList.sort((a, b) => (b.lastMessageAt?.getTime() || 0) - (a.lastMessageAt?.getTime() || 0));
        setChats(chatList);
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
    <div className="app-container min-h-screen bg-warm-white px-4 pt-6 pb-24">
      <h1 className="text-2xl font-bold mb-5">Messages</h1>

      {loading ? <LoadingSpinner /> : chats.length === 0 ? (
        <div className="text-center py-20">
          <p className="text-3xl mb-3">💬</p>
          <p className="text-muted-foreground text-sm">Complete a Comfort Quest to unlock chat!</p>
        </div>
      ) : (
        <div className="space-y-2">
          {chats.map(c => (
            <button key={c.id} onClick={() => navigate(`/chat/room/${c.id}`)} className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-card transition text-left">
              <Avatar src={c.partnerAvatarUrl} name={c.partnerName} className="w-12 h-12 text-lg" />
              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-center mb-0.5">
                  <span className="font-semibold text-sm">{c.partnerName}</span>
                  <span className="text-[10px] text-muted-foreground">{timeAgo(c.lastMessageAt)}</span>
                </div>
                <p className="text-xs text-muted-foreground truncate">{c.lastMessage || "Say hi! 👋"}</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default ChatInbox;
