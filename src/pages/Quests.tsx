import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { collection, query, where, getDocs, doc, updateDoc, getDoc, orderBy, deleteDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import LoadingSpinner from "@/components/LoadingSpinner";
import QuestHistorySkeleton from "@/components/QuestHistorySkeleton";
import ConfirmModal from "@/components/ConfirmModal";
import Avatar from "@/components/Avatar";
import { Music, Gamepad2, ExternalLink, ChevronRight, Trash2, X, Ghost, History } from "lucide-react";
import { toast } from "sonner";

const Quests = () => {
  const { userProfile } = useAuth();
  const [tab, setTab] = useState<"pending" | "active" | "completed">("pending");
  const [pendingQuests, setPendingQuests] = useState<any[]>([]);
  const [activeQuests, setActiveQuests] = useState<any[]>([]);
  const [completedQuests, setCompletedQuests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [declineId, setDeclineId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelConfirmId, setCancelConfirmId] = useState<string | null>(null);
  const navigate = useNavigate();

  const fetchQuests = async () => {
    if (!userProfile) return;
    setLoading(true);
    try {
      // No-Index approach: Fetch all sender and receiver quests
      const q1 = query(collection(db, "quests"), where("senderId", "==", userProfile.uid));
      const q2 = query(collection(db, "quests"), where("receiverId", "==", userProfile.uid));
      
      const [snap1, snap2] = await Promise.all([getDocs(q1), getDocs(q2)]);
      
      // Deduplicate using Map
      const allDocsMap = new Map();
      snap1.docs.forEach(d => allDocsMap.set(d.id, d));
      snap2.docs.forEach(d => allDocsMap.set(d.id, d));
      
      const allDocs = Array.from(allDocsMap.values());
      
      const processedQuests = await Promise.all(allDocs.map(async (d) => {
        const data = d.data();
        const isReceiver = data.receiverId === userProfile.uid;
        const partnerId = isReceiver ? data.senderId : data.receiverId;
        const uSnap = await getDoc(doc(db, "users", partnerId));
        const expired = data.expiresAt?.toDate() < new Date();
        
        return { 
          id: d.id, 
          ...data, 
          partnerName: uSnap.data()?.name || "Unknown", 
          partnerAvatarUrl: uSnap.data()?.avatarUrl, 
          isReceiver,
          expired
        };
      }));

      const pendingReceived = processedQuests.filter(q => q.status === "pending" && q.isReceiver);
      const pendingSent = processedQuests.filter(q => q.status === "pending" && !q.isReceiver);
      setPendingQuests([...pendingReceived, ...pendingSent]);

      setActiveQuests(processedQuests.filter(q => q.status === "active"));
      
      const history = processedQuests.filter(q => q.status !== "pending" && q.status !== "active");
      setCompletedQuests(history.sort((a, b) => b.createdAt?.toDate() - a.createdAt?.toDate()));

    } catch (error) {
      console.error("Error fetching quests:", error);
    }
    setLoading(false);
  };

  useEffect(() => { fetchQuests(); }, [userProfile]);

  const accept = async (questId: string) => {
    await updateDoc(doc(db, "quests", questId), { status: "active" });
    navigate(`/quests/active/${questId}`);
  };

  const decline = async () => {
    if (!declineId) return;
    try {
      await deleteDoc(doc(db, "quests", declineId));
      toast("Quest declined");
      setDeclineId(null);
      fetchQuests();
    } catch {
      toast.error("Failed to decline quest");
    }
  };

  const handleCancelQuest = async () => {
    if (!cancelConfirmId) return;
    
    setCancellingId(cancelConfirmId);
    try {
      await deleteDoc(doc(db, "quests", cancelConfirmId));
      setPendingQuests(prev => prev.filter(q => q.id !== cancelConfirmId));
      toast.success("Quest invitation withdrawn");
    } catch (e) {
      toast.error("Failed to cancel quest");
    } finally {
      setCancellingId(null);
      setCancelConfirmId(null);
    }
  };

  const getTimeLeft = (expiresAt: any) => {
    if (!expiresAt) return "";
    const diff = expiresAt.toDate().getTime() - Date.now();
    if (diff <= 0) return "Expired";
    const h = Math.floor(diff / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    return `${h}h ${m}m left`;
  };

  const formatRelativeTime = (ts: any) => {
    if (!ts?.toDate) return "";
    const date = ts.toDate();
    const diffDays = Math.floor((Date.now() - date.getTime()) / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays} days ago`;
    return date.toLocaleDateString([], { month: "short", day: "numeric" });
  };
  
  const getOutcomeText = (status: string, expired: boolean) => {
    if (status === "completed") return "Quest Completed";
    if (status === "abandoned") return "Journey Abandoned";
    if (status === "rejected") return "Quest Rejected";
    if (status === "cancelled") return "Invitation Withdrawn";
    if (status === "archived") return "Archived";
    if (expired) return "Expired";
    return status;
  };

  if (loading) return <QuestHistorySkeleton />;

  return (
    <div className="app-container min-h-screen bg-[#0d0008] px-6 pt-8 pb-32 page-enter">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-display italic text-white">Quests</h1>
        <div className="w-10 h-1 bg-gradient-brand rounded-full opacity-40" />
      </div>

      {/* Premium Tabs */}
      <div className="flex bg-white/[0.03] border border-white/5 rounded-2xl p-1.5 mb-8 shadow-inner">
        <button 
          onClick={() => setTab("pending")} 
          className={`flex-1 py-3 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all duration-300 relative ${tab === "pending" ? "bg-gradient-brand text-white shadow-lg" : "text-white/40 hover:text-white/60"}`}
        >
          Pending {pendingQuests.length > 0 && <span className="ml-1 opacity-60">({pendingQuests.length})</span>}
        </button>
        <button 
          onClick={() => setTab("active")} 
          className={`flex-1 py-3 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all duration-300 relative ${tab === "active" ? "bg-gradient-brand text-white shadow-lg" : "text-white/40 hover:text-white/60"}`}
        >
          Active {activeQuests.length > 0 && <span className="ml-1 opacity-60">({activeQuests.length})</span>}
        </button>
        <button 
          onClick={() => setTab("completed")} 
          className={`flex-1 py-3 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all duration-300 relative ${tab === "completed" ? "bg-gradient-brand text-white shadow-lg" : "text-white/40 hover:text-white/60"}`}
        >
          History {completedQuests.length > 0 && <span className="ml-1 opacity-60">({completedQuests.length})</span>}
        </button>
      </div>

      <div className="space-y-6">
        {tab === "pending" && (
          pendingQuests.length === 0 ? (
            <div className="text-center py-24 opacity-40">
              <p className="text-sm font-display italic">The heralds are silent.</p>
              <p className="text-[10px] uppercase tracking-widest mt-2">No pending invitations</p>
            </div>
          ) : (
            <div className="space-y-4">
              {pendingQuests.map(q => (
                <div key={q.id} className="card-glass !bg-white/[0.03] !border-white/5 !p-6 shadow-2xl animate-slide-up">
                  <div className="flex items-center gap-4 mb-6">
                    <Avatar src={q.partnerAvatarUrl} name={q.partnerName} className="w-12 h-12 border border-white/10" />
                    <div className="flex-1">
                      <p className="font-display italic text-white text-lg">{q.partnerName}</p>
                      <span className="flex items-center gap-2 text-[10px] text-primary font-bold uppercase tracking-widest mt-1">
                        {q.type === "music" ? <Music size={12} /> : <Gamepad2 size={12} />} {q.type === "music" ? "Music Share" : "Mini Game"}
                      </span>
                    </div>
                    {!q.isReceiver && <span className="text-[9px] font-black uppercase text-white/20 border border-white/10 px-2 py-1 rounded-md tracking-widest">Sent</span>}
                  </div>
                  <div className="flex items-center gap-3">
                    {q.isReceiver ? (
                      <>
                        <button onClick={() => setDeclineId(q.id)} className="flex-1 py-3 rounded-xl border border-white/5 bg-white/5 text-[10px] font-bold uppercase tracking-widest text-white/40 hover:bg-red-500/10 hover:text-red-500 transition-all">Decline</button>
                        <button onClick={() => accept(q.id)} className="btn-primary flex-1 !py-3 text-[10px] tracking-widest">Accept</button>
                      </>
                    ) : (
                      <div className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-white/[0.02] border border-white/5">
                        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/20">Waiting for Resonance</span>
                        <button 
                          onClick={() => setCancelConfirmId(q.id)} 
                          disabled={cancellingId === q.id}
                          className="p-2 rounded-lg text-white/20 hover:text-red-500 hover:bg-red-500/10 transition-all group"
                          title="Cancel Invitation"
                        >
                          {cancellingId === q.id ? (
                            <span className="text-[10px] uppercase font-bold text-red-500 tracking-widest animate-pulse">Cancelling...</span>
                          ) : (
                            <Trash2 size={16} className="group-hover:scale-110 transition-transform" />
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {tab === "active" && (
          activeQuests.length === 0 ? (
            <div className="text-center py-24 opacity-40">
              <p className="text-sm font-display italic">No active journeys.</p>
              <p className="text-[10px] uppercase tracking-widest mt-2">Start a quest from a profile</p>
            </div>
          ) : (
            <div className="space-y-4">
              {activeQuests.map(q => (
                <button 
                  key={q.id} 
                  onClick={() => !q.expired && navigate(`/quests/active/${q.id}`)} 
                  className="card-glass !bg-white/[0.03] !border-white/5 !p-6 w-full text-left group hover:border-primary/30 transition-all duration-500 shadow-2xl animate-slide-up"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <Avatar src={q.partnerAvatarUrl} name={q.partnerName} className="w-12 h-12 border border-white/10 group-hover:scale-105 transition-transform" />
                      <div>
                        <p className="font-display italic text-white text-lg group-hover:text-primary transition-colors">{q.partnerName}</p>
                        <span className="flex items-center gap-2 text-[10px] text-white/40 font-bold uppercase tracking-widest mt-1">
                          {q.type === "music" ? <Music size={12} /> : <Gamepad2 size={12} />} {q.type === "music" ? "Music Share" : "Mini Game"}
                        </span>
                      </div>
                    </div>
                    <div className={`px-3 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest ${q.expired ? "bg-red-500/10 text-red-500" : "bg-primary/10 text-primary shadow-[0_0_15px_rgba(255,26,102,0.1)] animate-pulse"}`}>
                      {q.expired ? "Expired" : getTimeLeft(q.expiresAt)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )
        )}

        {tab === "completed" && (
          completedQuests.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-32 opacity-40 animate-fade-in">
              <Ghost size={48} className="mb-4 text-white/20" strokeWidth={1} />
              <p className="text-xl font-display italic text-white/60">No echoes of the past.</p>
              <p className="text-[10px] uppercase tracking-[0.2em] mt-3 text-white/30">Complete a quest to see it here</p>
            </div>
          ) : (
            <div className="space-y-4">
              {completedQuests.map(q => (
                <div key={q.id} className="card-glass !bg-white/[0.015] !border-white/[0.03] !p-6 shadow-none animate-slide-up opacity-60 hover:opacity-100 transition-opacity duration-500">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-4">
                      <Avatar src={q.partnerAvatarUrl} name={q.partnerName} className="w-10 h-10 border border-white/5 grayscale" />
                      <div>
                        <p className="font-display italic text-white/80 text-lg">{q.partnerName}</p>
                        <span className="flex items-center gap-1.5 text-[9px] text-white/30 font-bold uppercase tracking-widest mt-0.5">
                          {q.type === "music" ? <Music size={10} /> : <Gamepad2 size={10} />} {q.type === "music" ? "Music Share" : "Mini Game"}
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className={`inline-block px-2.5 py-1 rounded-md text-[8px] font-black uppercase tracking-widest mb-1 ${q.status === 'completed' ? 'bg-green-500/10 text-green-500/70' : 'bg-white/5 text-white/30'}`}>
                        {getOutcomeText(q.status, q.expired)}
                      </span>
                      <p className="text-[9px] text-white/20 font-bold uppercase tracking-tighter block">{formatRelativeTime(q.createdAt)}</p>
                    </div>
                  </div>
                  {q.chatId && q.status === "completed" && (
                    <button 
                      onClick={() => navigate(`/chat/room/${q.chatId}`)} 
                      className="w-full py-3.5 rounded-xl bg-white/[0.02] border border-white/5 text-[9px] font-bold uppercase tracking-widest text-white/40 hover:text-white hover:bg-white/10 transition-all flex items-center justify-center gap-3 group mt-2"
                    >
                      Enter Chat Sanctuary <ChevronRight size={12} className="group-hover:translate-x-1 transition-transform opacity-50" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )
        )}
      </div>

      <ConfirmModal 
        open={!!declineId} 
        title="Decline Invitation?" 
        message="This shared journey will be dissolved forever." 
        confirmLabel="Dissolve" 
        danger 
        onConfirm={decline} 
        onCancel={() => setDeclineId(null)} 
      />
      <ConfirmModal 
        open={!!cancelConfirmId} 
        title="Withdraw Invitation?" 
        message="This muse will no longer see your quest request." 
        confirmLabel="Yes, Withdraw" 
        cancelLabel="Keep Quest"
        danger
        onConfirm={handleCancelQuest} 
        onCancel={() => setCancelConfirmId(null)} 
      />
    </div>
  );
};

export default Quests;
