import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { collection, query, where, getDocs, doc, updateDoc, getDoc, orderBy, deleteDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import LoadingSpinner from "@/components/LoadingSpinner";
import ConfirmModal from "@/components/ConfirmModal";
import Avatar from "@/components/Avatar";
import { Music, Gamepad2, ExternalLink, ChevronRight, Trash2, X } from "lucide-react";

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
      // pending (received)
      const pq1 = query(collection(db, "quests"), where("receiverId", "==", userProfile.uid), where("status", "==", "pending"));
      const pq2 = query(collection(db, "quests"), where("senderId", "==", userProfile.uid), where("status", "==", "pending"));
      const [ps1, ps2] = await Promise.all([getDocs(pq1), getDocs(pq2)]);
      
      const pendingReceived = await Promise.all(ps1.docs.map(async d => {
        const data = d.data();
        const uSnap = await getDoc(doc(db, "users", data.senderId));
        return { id: d.id, ...data, partnerName: uSnap.data()?.name || "Unknown", partnerAvatarUrl: uSnap.data()?.avatarUrl, isReceiver: true };
      }));

      const pendingSent = await Promise.all(ps2.docs.map(async d => {
        const data = d.data();
        const uSnap = await getDoc(doc(db, "users", data.receiverId));
        return { id: d.id, ...data, partnerName: uSnap.data()?.name || "Unknown", partnerAvatarUrl: uSnap.data()?.avatarUrl, isReceiver: false };
      }));

      setPendingQuests([...pendingReceived, ...pendingSent]);

      // active
      const aq1 = query(collection(db, "quests"), where("senderId", "==", userProfile.uid), where("status", "==", "active"));
      const aq2 = query(collection(db, "quests"), where("receiverId", "==", userProfile.uid), where("status", "==", "active"));
      const [as1, as2] = await Promise.all([getDocs(aq1), getDocs(aq2)]);
      const activeDocs = [...as1.docs, ...as2.docs];
      const active = await Promise.all(activeDocs.map(async d => {
        const data = d.data();
        const partnerId = data.senderId === userProfile.uid ? data.receiverId : data.senderId;
        const uSnap = await getDoc(doc(db, "users", partnerId));
        const expired = data.expiresAt?.toDate() < new Date();
        return { id: d.id, ...data, partnerName: uSnap.data()?.name || "Unknown", partnerAvatarUrl: uSnap.data()?.avatarUrl, expired };
      }));
      setActiveQuests(active);

      // completed
      const cq1 = query(collection(db, "quests"), where("senderId", "==", userProfile.uid), where("status", "==", "completed"));
      const cq2 = query(collection(db, "quests"), where("receiverId", "==", userProfile.uid), where("status", "==", "completed"));
      const [cs1, cs2] = await Promise.all([getDocs(cq1), getDocs(cq2)]);
      const completedDocs = [...cs1.docs, ...cs2.docs];
      const completed = await Promise.all(completedDocs.map(async d => {
        const data = d.data();
        const partnerId = data.senderId === userProfile.uid ? data.receiverId : data.senderId;
        const uSnap = await getDoc(doc(db, "users", partnerId));
        return { id: d.id, ...data, partnerName: uSnap.data()?.name || "Unknown", partnerAvatarUrl: uSnap.data()?.avatarUrl };
      }));
      // Sort by createdAt manually since we combined two queries
      setCompletedQuests(completed.sort((a, b) => b.createdAt?.toDate() - a.createdAt?.toDate()));

    } catch { }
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

  const formatDate = (ts: any) => {
    if (!ts?.toDate) return "";
    return ts.toDate().toLocaleDateString([], { month: "short", day: "numeric" });
  };

  if (loading) return <div className="app-container min-h-screen bg-[#0d0008]"><LoadingSpinner /></div>;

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

        {tab === "history" && (
          completedQuests.length === 0 ? (
            <div className="text-center py-24 opacity-40">
              <p className="text-sm font-display italic">No echoes of the past.</p>
              <p className="text-[10px] uppercase tracking-widest mt-2">Complete a quest to see it here</p>
            </div>
          ) : (
            <div className="space-y-4">
              {completedQuests.map(q => (
                <div key={q.id} className="card-glass !bg-white/[0.02] !border-white/5 !p-6 shadow-2xl animate-slide-up">
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-4">
                      <Avatar src={q.partnerAvatarUrl} name={q.partnerName} className="w-12 h-12 border border-white/10" />
                      <div>
                        <p className="font-display italic text-white text-lg">{q.partnerName}</p>
                        <span className="flex items-center gap-2 text-[10px] text-white/40 font-bold uppercase tracking-widest mt-1">
                          {q.type === "music" ? <Music size={12} /> : <Gamepad2 size={12} />} {q.type === "music" ? "Music Share" : "Mini Game"}
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="inline-block px-2 py-1 rounded-md bg-green-500/10 text-green-500 text-[8px] font-black uppercase tracking-widest mb-1">Harmony</span>
                      <p className="text-[9px] text-white/20 font-bold uppercase tracking-tighter">{formatDate(q.createdAt)}</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => q.chatId && navigate(`/chat/room/${q.chatId}`)} 
                    className="w-full py-4 rounded-xl bg-white/5 border border-white/5 text-[10px] font-bold uppercase tracking-widest text-white/60 hover:text-white hover:bg-white/10 transition-all flex items-center justify-center gap-3 group"
                  >
                    Enter Chat Sanctuary <ChevronRight size={14} className="group-hover:translate-x-1 transition-transform" />
                  </button>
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
