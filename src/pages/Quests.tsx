import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { collection, query, where, getDocs, doc, updateDoc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import LoadingSpinner from "@/components/LoadingSpinner";
import ConfirmModal from "@/components/ConfirmModal";
import Avatar from "@/components/Avatar";
import { Music, Gamepad2 } from "lucide-react";

const Quests = () => {
  const { userProfile } = useAuth();
  const [tab, setTab] = useState<"pending" | "active">("pending");
  const [pendingQuests, setPendingQuests] = useState<any[]>([]);
  const [activeQuests, setActiveQuests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [declineId, setDeclineId] = useState<string | null>(null);
  const navigate = useNavigate();

  const fetchQuests = async () => {
    if (!userProfile) return;
    setLoading(true);
    try {
      // pending
      const pq = query(collection(db, "quests"), where("receiverId", "==", userProfile.uid), where("status", "==", "pending"));
      const ps = await getDocs(pq);
      const pending = await Promise.all(ps.docs.map(async d => {
        const data = d.data();
        const uSnap = await getDoc(doc(db, "users", data.senderId));
        return { id: d.id, ...data, senderName: uSnap.data()?.name || "Unknown", senderAvatarUrl: uSnap.data()?.avatarUrl, senderUid: data.senderId };
      }));
      setPendingQuests(pending);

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
        return { id: d.id, ...data, partnerName: uSnap.data()?.name || "Unknown", expired };
      }));
      setActiveQuests(active);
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
    await updateDoc(doc(db, "quests", declineId), { status: "declined" });
    setDeclineId(null);
    fetchQuests();
  };

  const getTimeLeft = (expiresAt: any) => {
    if (!expiresAt) return "";
    const diff = expiresAt.toDate().getTime() - Date.now();
    if (diff <= 0) return "Expired";
    const h = Math.floor(diff / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    return `${h}h ${m}m left`;
  };

  return (
    <div className="app-container min-h-screen bg-warm-white px-4 pt-6 pb-24">
      <h1 className="text-2xl font-bold mb-5">Quests</h1>

      <div className="flex bg-muted rounded-xl p-1 mb-5">
        <button onClick={() => setTab("pending")} className={`flex-1 py-2 rounded-lg text-sm font-semibold transition ${tab === "pending" ? "bg-card shadow-sm" : "text-muted-foreground"}`}>
          Pending{pendingQuests.length > 0 && ` (${pendingQuests.length})`}
        </button>
        <button onClick={() => setTab("active")} className={`flex-1 py-2 rounded-lg text-sm font-semibold transition ${tab === "active" ? "bg-card shadow-sm" : "text-muted-foreground"}`}>Active</button>
      </div>

      {loading ? <LoadingSpinner /> : (
        <>
          {tab === "pending" && (
            pendingQuests.length === 0 ? (
              <p className="text-center text-muted-foreground text-sm py-16">No new quest requests</p>
            ) : (
              <div className="space-y-3">
                {pendingQuests.map(q => (
                  <div key={q.id} className="bg-card rounded-xl p-4 shadow-sm">
                    <div className="flex items-center gap-3 mb-3">
                      <Avatar src={q.senderAvatarUrl} name={q.senderName} className="w-10 h-10 text-base" />
                      <div>
                        <p className="font-semibold text-sm">{q.senderName}</p>
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          {q.type === "music" ? <Music size={12} /> : <Gamepad2 size={12} />} {q.type === "music" ? "Music Share" : "Mini Game"}
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => setDeclineId(q.id)} className="flex-1 py-2 rounded-lg border border-border text-sm font-medium">Decline</button>
                      <button onClick={() => accept(q.id)} className="flex-1 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium">Accept</button>
                    </div>
                  </div>
                ))}
              </div>
            )
          )}

          {tab === "active" && (
            activeQuests.length === 0 ? (
              <p className="text-center text-muted-foreground text-sm py-16">No active quests yet</p>
            ) : (
              <div className="space-y-3">
                {activeQuests.map(q => (
                  <button key={q.id} onClick={() => !q.expired && navigate(`/quests/active/${q.id}`)} className="w-full bg-card rounded-xl p-4 shadow-sm text-left">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-sm">{q.partnerName}</p>
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          {q.type === "music" ? <Music size={12} /> : <Gamepad2 size={12} />} {q.type === "music" ? "Music Share" : "Mini Game"}
                        </span>
                      </div>
                      <span className={`text-xs font-medium px-2 py-1 rounded-full ${q.expired ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary"}`}>
                        {q.expired ? "Expired" : getTimeLeft(q.expiresAt)}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )
          )}
        </>
      )}

      <ConfirmModal open={!!declineId} title="Decline Quest?" message="This action cannot be undone." confirmLabel="Decline" danger onConfirm={decline} onCancel={() => setDeclineId(null)} />
    </div>
  );
};

export default Quests;
