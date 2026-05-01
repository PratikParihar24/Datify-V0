import { useEffect, useState, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { doc, onSnapshot, updateDoc, addDoc, collection, serverTimestamp, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import LoadingSpinner from "@/components/LoadingSpinner";
import ConfirmModal from "@/components/ConfirmModal";
import Avatar from "@/components/Avatar";
import { ArrowLeft, Send, Youtube, ChevronRight, Music } from "lucide-react";
import { toast } from "sonner";

const SONG_SUGGESTIONS = [
  "Blinding Lights - The Weeknd",
  "Levitating - Dua Lipa",
  "Stay - The Kid LAROI",
  "Heat Waves - Glass Animals"
];

const WYR_QUESTIONS = [
  { q: "Would you rather... Travel the world OR Have a cozy home forever?", a: "Travel the world", b: "Have a cozy home forever" },
  { q: "Would you rather... Be famous OR Be wealthy?", a: "Be famous", b: "Be wealthy" },
  { q: "Would you rather... Live in the city OR Live in nature?", a: "Live in the city", b: "Live in nature" },
  { q: "Would you rather... Have many friends OR A few close ones?", a: "Have many friends", b: "A few close ones" },
  { q: "Would you rather... Work your dream job for less OR A boring job for more?", a: "Work your dream job for less", b: "A boring job for more" }
];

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
  const [roundResult, setRoundResult] = useState<{ matched: boolean; sender: string; receiver: string } | null>(null);
  const navigate = useNavigate();

  const isSender = quest?.senderId === userProfile?.uid;

  useEffect(() => {
    if (!id) return;
    const unsub = onSnapshot(doc(db, "quests", id), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setQuest({ id: snap.id, ...data });
        
        if (userProfile) {
          if (data.type === "music") {
            if (data.senderId === userProfile.uid && data.senderDone) setSubmitted(true);
            if (data.receiverId === userProfile.uid && data.receiverDone) setSubmitted(true);
          } else if (data.type === "game") {
            const currentRound = data.currentRound || 1;
            const roundData = data.gameAnswers?.[`round${currentRound}`];
            const myAnswer = data.senderId === userProfile.uid ? roundData?.senderAnswer : roundData?.receiverAnswer;
            setSubmitted(!!myAnswer);

            if (roundData?.senderAnswer && roundData?.receiverAnswer && !roundResult) {
              const matched = roundData.senderAnswer === roundData.receiverAnswer;
              setRoundResult({ matched, sender: roundData.senderAnswer, receiver: roundData.receiverAnswer });
              
              setTimeout(async () => {
                if (currentRound < 5) {
                  await updateDoc(doc(db, "quests", id), { currentRound: currentRound + 1 });
                  setRoundResult(null);
                  setSubmitted(false);
                } else {
                  if (data.senderId === userProfile.uid && data.status !== "completed") {
                    completeQuest(id, data);
                  }
                }
              }, 2500);
            }
          }
        }

        if (data.senderDone && data.receiverDone && data.status === "completed") {
          setCelebration(true);
        }
        if (data.status === "completed" && data.chatUnlocked && data.chatId) {
          setTimeout(() => {
            navigate(`/chat/room/${data.chatId}`, { replace: true });
          }, 4500);
        }
      } else {
        setQuest(null);
      }
      setLoading(false);
    }, (error) => {
      console.error("QuestRoom Error:", error);
      setLoading(false);
    });
    return unsub;
  }, [id, userProfile, roundResult]);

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

  const completeQuest = async (qid: string, data: any) => {
    let finalChatId = data.chatId;

    if (data.isReplay && data.chatId) {
      // Reuse existing chat
      await addDoc(collection(db, "chats", data.chatId, "messages"), {
        senderId: "system",
        text: "Quest Completed! 🎉",
        timestamp: serverTimestamp(),
      });
    } else {
      // Create new chat
      const chatRef = await addDoc(collection(db, "chats"), {
        participants: [data.senderId, data.receiverId],
        questId: qid,
        unlockedAt: serverTimestamp(),
        lastMessage: "",
        lastMessageAt: serverTimestamp(),
      });
      finalChatId = chatRef.id;
    }

    await updateDoc(doc(db, "quests", qid), { 
      status: "completed", 
      chatUnlocked: true, 
      chatId: finalChatId,
      senderDone: true,
      receiverDone: true
    });
    
    setChatId(finalChatId);
    setCelebration(true);
  };

  const handleMusicSubmit = async () => {
    if (!songInput.trim() || !id || !userProfile) return;
    const update: any = {};
    if (quest?.senderId === userProfile.uid) {
      update.senderDone = true;
      update.senderSong = songInput.trim();
    } else {
      update.receiverDone = true;
      update.receiverSong = songInput.trim();
    }
    await updateDoc(doc(db, "quests", id), update);
    setSubmitted(true);

    const snap = await getDoc(doc(db, "quests", id));
    const data = snap.data();
    if (data?.senderDone && data?.receiverDone) {
      completeQuest(id, data);
    }
  };

  const handleGameAnswer = async (answer: string) => {
    if (!id || !userProfile || submitted) return;
    const currentRound = quest?.currentRound || 1;
    const roundKey = `round${currentRound}`;
    const update: any = {};
    if (quest?.senderId === userProfile.uid) {
      update[`gameAnswers.${roundKey}.senderAnswer`] = answer;
    } else {
      update[`gameAnswers.${roundKey}.receiverAnswer`] = answer;
    }
    await updateDoc(doc(db, "quests", id), update);
    setSubmitted(true);
  };

  const handleQuit = async () => {
    if (!id) return;
    await updateDoc(doc(db, "quests", id), { status: "abandoned" });
    navigate("/quests", { replace: true });
  };

  const confettiPieces = useMemo(() =>
    Array.from({ length: 30 }, (_, i) => ({
      left: `${Math.random() * 100}%`,
      delay: `${Math.random() * 2}s`,
      bg: ["bg-primary", "bg-secondary", "bg-rose", "bg-peach"][i % 4],
      size: Math.random() * 8 + 6,
    })), []);

  return (
    <div className="app-container min-h-screen bg-warm-white px-6 pt-4 pb-8 flex flex-col">
      {/* TopBar - Always Visible */}
      <div className="flex items-center gap-3 mb-8">
        <button onClick={() => navigate("/quests")} className="p-2 -ml-2 text-muted-foreground hover:text-primary transition"><ArrowLeft size={20} /></button>
        <Avatar src={partnerAvatarUrl} name={partnerName || "..."} className="w-8 h-8 text-sm" />
        <h2 className="font-bold text-sm tracking-tight">{partnerName || "Partner"}</h2>
      </div>

      <div className="flex-1 flex flex-col">
        {loading ? (
          <div className="flex-1 flex items-center justify-center">
            <LoadingSpinner />
          </div>
        ) : !quest ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center animate-fade-in">
             <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
               <span className="text-2xl">❓</span>
             </div>
             <p className="font-bold text-sm text-muted-foreground">Quest data unavailable</p>
             <p className="text-xs text-muted-foreground/60 mt-1">This quest may have been expired or deleted.</p>
          </div>
        ) : celebration ? (
          <div className="flex-1 flex flex-col items-center justify-center relative overflow-hidden">
            {confettiPieces.map((p, i) => (
              <div key={i} className={`confetti-piece ${p.bg} rounded-sm`} style={{ left: p.left, animationDelay: p.delay, width: p.size, height: p.size }} />
            ))}
            <div className="text-center animate-fade-in z-10 w-full max-w-sm">
              <h1 className="text-3xl font-black mb-2 text-primary tracking-tighter italic uppercase">🎉 {quest?.isReplay ? "Quest Completed!" : "Quest Complete!"}</h1>
              <p className="text-muted-foreground text-sm mb-8 font-medium">{quest?.isReplay ? "You've finished the challenge!" : "You've unlocked the chat!"}</p>
              
              {quest?.type === "music" && (
                <div className="space-y-4 mb-8">
                  <div className="bg-card border border-border rounded-2xl p-4 text-left shadow-sm">
                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1">Your song</p>
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-bold text-sm truncate">{quest?.senderId === userProfile?.uid ? quest?.senderSong : quest?.receiverSong}</p>
                      <a href={`https://www.youtube.com/results?search_query=${encodeURIComponent(quest?.senderId === userProfile?.uid ? quest?.senderSong : quest?.receiverSong)}`} target="_blank" rel="noreferrer" className="p-2 bg-red-600 text-white rounded-full hover:scale-110 transition shrink-0">
                        <Youtube size={16} />
                      </a>
                    </div>
                  </div>
                  <div className="bg-card border border-border rounded-2xl p-4 text-left shadow-sm">
                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1">Their song</p>
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-bold text-sm truncate">{quest?.senderId === userProfile?.uid ? quest?.receiverSong : quest?.senderSong}</p>
                      <a href={`https://www.youtube.com/results?search_query=${encodeURIComponent(quest?.senderId === userProfile?.uid ? quest?.receiverSong : quest?.senderSong)}`} target="_blank" rel="noreferrer" className="p-2 bg-red-600 text-white rounded-full hover:scale-110 transition shrink-0">
                        <Youtube size={16} />
                      </a>
                    </div>
                  </div>
                </div>
              )}

              {quest?.type === "game" && (
                <div className="bg-card border border-border rounded-2xl p-6 mb-8 shadow-sm">
                  <p className="text-sm font-bold mb-2 uppercase tracking-tight italic">Victory! 🏆</p>
                  <p className="text-xs text-muted-foreground">The mini-game is over. Head to the chat to discuss your results!</p>
                </div>
              )}

              {!quest?.isReplay && <p className="text-primary font-black text-xl mb-6 animate-bounce tracking-tight italic">💬 CHAT UNLOCKED!</p>}
              <button onClick={() => (chatId || quest?.chatId) && navigate(`/chat/room/${chatId || quest?.chatId}`)} className="w-full py-4 rounded-2xl bg-primary text-primary-foreground font-black text-sm shadow-lg shadow-primary/20 flex items-center justify-center gap-2 uppercase tracking-wider">
                {quest?.isReplay ? "Back to Chat" : "Go to Chat"} <ChevronRight size={18} />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex-1 animate-fade-in">
            {quest?.type === "music" ? (
              <div className="bg-card rounded-3xl p-8 shadow-xl border border-border animate-slide-up">
                <p className="text-[10px] text-primary font-black mb-2 uppercase tracking-[0.2em]">Music Share Quest</p>
                <h3 className="text-2xl font-black mb-6 leading-tight tracking-tight italic">Share a song that describes your mood</h3>

                {!submitted ? (
                  <div className="space-y-6">
                    <div className="space-y-4">
                      <input
                        value={songInput}
                        onChange={e => setSongInput(e.target.value)}
                        placeholder="Song name + artist"
                        className="w-full px-5 py-4 rounded-2xl border-2 border-border bg-background text-sm font-medium focus:outline-none focus:ring-4 focus:ring-primary/20 focus:border-primary transition"
                      />
                      <div className="flex flex-wrap gap-2">
                        {SONG_SUGGESTIONS.map(s => (
                          <button key={s} onClick={() => setSongInput(s)} className="px-3 py-1.5 rounded-full bg-muted text-[10px] font-bold text-muted-foreground hover:bg-primary/10 hover:text-primary transition uppercase tracking-wider border border-transparent hover:border-primary/20">
                            {s.split(" - ")[0]}
                          </button>
                        ))}
                      </div>
                    </div>
                    <button onClick={handleMusicSubmit} disabled={!songInput.trim()} className="w-full py-4 rounded-2xl bg-primary text-primary-foreground font-black text-sm disabled:opacity-40 flex items-center justify-center gap-2 shadow-lg shadow-primary/20 uppercase tracking-widest">
                      <Send size={18} /> Submit Song
                    </button>
                  </div>
                ) : (
                  <div className="text-center py-12 bg-muted/30 rounded-2xl border-2 border-dashed border-border">
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4 animate-pulse">
                      <Music className="text-primary" size={32} />
                    </div>
                    <p className="font-bold text-sm mb-1">Song submitted!</p>
                    <p className="text-xs text-muted-foreground">Waiting for {partnerName || "partner"}...</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-card rounded-3xl p-8 shadow-xl border border-border animate-slide-up min-h-[400px] flex flex-col">
                <div className="flex justify-between items-center mb-6">
                  <p className="text-[10px] text-primary font-black uppercase tracking-[0.2em]">Mini Game Quest</p>
                  <span className="text-[10px] font-black px-2 py-1 bg-primary/10 text-primary rounded-md uppercase tracking-wider">Round {quest?.currentRound || 1}/5</span>
                </div>
                
                <div className="flex-1 flex flex-col justify-center">
                  {roundResult ? (
                    <div className="text-center animate-scale-in">
                      <p className={`text-2xl font-black mb-4 tracking-tighter italic ${roundResult.matched ? "text-primary" : "text-purple-500"}`}>
                        {roundResult.matched ? "YOU THINK ALIKE! 🎉" : "OPPOSITES ATTRACT! ✨"}
                      </p>
                      <div className="flex justify-center items-center gap-4 text-xs font-bold uppercase tracking-widest text-muted-foreground">
                        <div className="text-center">
                          <p className="mb-1 opacity-50">You</p>
                          <p className="px-3 py-2 bg-muted rounded-xl">{quest?.senderId === userProfile?.uid ? roundResult.sender : roundResult.receiver}</p>
                        </div>
                        <div className="pt-4">VS</div>
                        <div className="text-center">
                          <p className="mb-1 opacity-50">{partnerName || "Partner"}</p>
                          <p className="px-3 py-2 bg-muted rounded-xl">{quest?.senderId === userProfile?.uid ? roundResult.receiver : roundResult.sender}</p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <h3 className="text-2xl font-black mb-8 leading-tight tracking-tight text-center italic">
                        {WYR_QUESTIONS[(quest?.currentRound || 1) - 1]?.q}
                      </h3>

                      {!submitted ? (
                        <div className="grid grid-cols-1 gap-4">
                          <button onClick={() => handleGameAnswer(WYR_QUESTIONS[(quest?.currentRound || 1) - 1]?.a)} className="w-full p-6 rounded-2xl border-2 border-border bg-card hover:border-primary hover:bg-primary/5 transition text-sm font-bold shadow-sm active:scale-95">
                            {WYR_QUESTIONS[(quest?.currentRound || 1) - 1]?.a}
                          </button>
                          <button onClick={() => handleGameAnswer(WYR_QUESTIONS[(quest?.currentRound || 1) - 1]?.b)} className="w-full p-6 rounded-2xl border-2 border-border bg-card hover:border-primary hover:bg-primary/5 transition text-sm font-bold shadow-sm active:scale-95">
                            {WYR_QUESTIONS[(quest?.currentRound || 1) - 1]?.b}
                          </button>
                        </div>
                      ) : (
                        <div className="text-center py-8">
                          <div className="inline-flex items-center gap-2 px-4 py-2 bg-primary/10 text-primary rounded-full text-[10px] font-black uppercase tracking-widest animate-pulse">
                            <span className="w-2 h-2 rounded-full bg-primary animate-ping" />
                            Waiting for {partnerName || "partner"}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}
            <div className="mt-8">
              <button onClick={() => setShowQuit(true)} className="w-full text-center text-xs text-muted-foreground font-bold uppercase tracking-widest hover:text-destructive transition">Quit quest</button>
            </div>
          </div>
        )}
      </div>

      <ConfirmModal open={showQuit} title="Quit Quest?" message="You'll lose progress on this quest." confirmLabel="Quit" danger onConfirm={handleQuit} onCancel={() => setShowQuit(false)} />
    </div>
  );
};

export default QuestRoom;
