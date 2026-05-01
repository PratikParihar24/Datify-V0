import { useEffect, useState, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { doc, onSnapshot, updateDoc, addDoc, collection, serverTimestamp, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import LoadingSpinner from "@/components/LoadingSpinner";
import ConfirmModal from "@/components/ConfirmModal";
import Avatar from "@/components/Avatar";
import { ArrowLeft, Send, Youtube, ChevronRight, Music, Gamepad2, Eye, Trophy, AlertCircle } from "lucide-react";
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
  const [revealStatements, setRevealStatements] = useState(["", "", ""]);
  const [revealLieIndex, setRevealLieIndex] = useState<number | null>(null);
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

  const handleRevealSetup = async () => {
    if (revealStatements.some(s => !s.trim()) || revealLieIndex === null || !id) return;
    await updateDoc(doc(db, "quests", id), {
      "revealData.statements": revealStatements,
      "revealData.lieIndex": revealLieIndex,
      senderDone: true
    });
    setSubmitted(true);
  };

  const handleRevealGuess = async (index: number) => {
    if (!id || submitted) return;
    await updateDoc(doc(db, "quests", id), {
      "revealData.chosenIndex": index,
      receiverDone: true
    });
    setSubmitted(true);
    
    // Complete quest after a delay to show result
    setTimeout(() => {
      completeQuest(id, quest);
    }, 3000);
  };

  const handleQuit = async () => {
    if (!id) return;
    await updateDoc(doc(db, "quests", id), { status: "abandoned" });
    navigate("/quests", { replace: true });
  };

  const confettiPieces = useMemo(() =>
    Array.from({ length: 40 }, (_, i) => ({
      left: `${Math.random() * 100}%`,
      delay: `${Math.random() * 3}s`,
      bg: ["bg-primary", "bg-purple-500", "bg-rose-500", "bg-orange-500"][i % 4],
      size: Math.random() * 10 + 5,
    })), []);

  return (
    <div className="app-container min-h-screen bg-[#0d0008] flex flex-col page-enter">
      {/* TopBar - Always Rendered */}
      <div className="flex items-center gap-3 px-6 py-4 border-b border-white/5 bg-white/[0.02] backdrop-blur-xl z-20">
        <button onClick={() => navigate("/quests")} className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white/60 hover:text-white transition-all">
          <ArrowLeft size={20} />
        </button>
        <Avatar src={partnerAvatarUrl} name={partnerName || "..."} className="w-8 h-8 border border-white/10 text-[10px]" />
        <div className="flex-1">
          <h2 className="font-display italic text-white text-sm">{partnerName || "The Muse"}</h2>
          <p className="text-[8px] text-primary font-bold uppercase tracking-widest mt-0.5">Active Quest</p>
        </div>
      </div>

      <div className="flex-1 flex flex-col px-6 py-8 relative overflow-hidden">
        {loading ? (
          <div className="flex-1 flex items-center justify-center">
            <LoadingSpinner />
          </div>
        ) : !quest ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center opacity-40 animate-fade-in">
             <div className="w-20 h-20 rounded-full bg-white/5 flex items-center justify-center mb-6 border border-white/10">
               <span className="text-3xl">🌑</span>
             </div>
             <h3 className="text-xl font-display italic text-white mb-2">The Quest has Vanished</h3>
             <p className="text-[10px] uppercase tracking-widest leading-relaxed max-w-[200px]">This journey has been dissolved or lost to time.</p>
          </div>
        ) : celebration ? (
          <div className="flex-1 flex flex-col items-center justify-center relative p-4">
            {confettiPieces.map((p, i) => (
              <div key={i} className={`confetti-piece ${p.bg} rounded-full blur-[2px] opacity-60`} style={{ left: p.left, animationDelay: p.delay, width: p.size, height: p.size }} />
            ))}
            
            <div className="card-glass w-full max-w-md !p-10 text-center animate-fade-in relative z-10 shadow-[0_0_50px_rgba(255,26,102,0.1)] border-white/10">
              <div className="mb-10 relative inline-block">
                <div className="absolute inset-0 bg-primary/30 rounded-full blur-3xl animate-pulse" />
                <Avatar 
                  src={partnerAvatarUrl} 
                  name={partnerName || "..."} 
                  className="relative w-28 h-28 border-4 border-white/10 shadow-2xl glow-pink transition-transform duration-700 hover:scale-110" 
                />
              </div>

              <h1 className="text-4xl font-display italic text-white mb-4 drop-shadow-[0_0_20px_rgba(255,26,102,0.4)] tracking-tight">
                {quest?.isReplay ? "Encore Victory!" : "Quest Completed!"}
              </h1>
              
              <p className="text-[10px] text-white/40 uppercase tracking-[0.4em] font-black mb-10">
                {quest?.isReplay ? "A shared rhythm continues" : "A new sanctuary has been opened"}
              </p>
              
              {quest?.type === "music" && (
                <div className="space-y-3 mb-10">
                  <div className="px-6 py-4 rounded-2xl bg-white/[0.03] border border-white/5 text-left flex items-center justify-between group hover:bg-white/[0.05] transition-all">
                    <div className="flex-1 min-w-0">
                      <p className="text-[8px] font-bold text-primary uppercase tracking-widest mb-1">Your Song</p>
                      <p className="font-medium text-white truncate text-xs italic">"{quest?.senderId === userProfile?.uid ? quest?.senderSong : quest?.receiverSong}"</p>
                    </div>
                    <a href={`https://www.youtube.com/results?search_query=${encodeURIComponent(quest?.senderId === userProfile?.uid ? quest?.senderSong : quest?.receiverSong)}`} target="_blank" rel="noreferrer" className="w-8 h-8 bg-red-600/20 text-red-500 rounded-full flex items-center justify-center hover:bg-red-600 hover:text-white transition-all duration-300">
                      <Youtube size={14} />
                    </a>
                  </div>
                  <div className="px-6 py-4 rounded-2xl bg-white/[0.03] border border-white/5 text-left flex items-center justify-between group hover:bg-white/[0.05] transition-all">
                    <div className="flex-1 min-w-0">
                      <p className="text-[8px] font-bold text-primary uppercase tracking-widest mb-1">Their Echo</p>
                      <p className="font-medium text-white truncate text-xs italic">"{quest?.senderId === userProfile?.uid ? quest?.receiverSong : quest?.senderSong}"</p>
                    </div>
                    <a href={`https://www.youtube.com/results?search_query=${encodeURIComponent(quest?.senderId === userProfile?.uid ? quest?.receiverSong : quest?.senderSong)}`} target="_blank" rel="noreferrer" className="w-8 h-8 bg-red-600/20 text-red-500 rounded-full flex items-center justify-center hover:bg-red-600 hover:text-white transition-all duration-300">
                      <Youtube size={14} />
                    </a>
                  </div>
                </div>
              )}

              {quest?.type === "game" && (
                <div className="bg-gradient-dark border border-white/5 p-8 rounded-3xl mb-10 group hover:border-primary/20 transition-all">
                  <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4 border border-primary/20 shadow-inner">
                    <ChevronRight size={32} className="text-primary rotate-[-45deg]" />
                  </div>
                  <p className="text-sm text-white/80 italic leading-relaxed font-medium">"Two souls, one vision. The arena is silent, the connection is loud."</p>
                </div>
              )}

              <button 
                onClick={() => (chatId || quest?.chatId) && navigate(`/chat/room/${chatId || quest?.chatId}`)} 
                className="btn-primary w-full py-5 flex items-center justify-center gap-3 shadow-2xl active:scale-95 group tracking-widest"
              >
                {quest?.isReplay ? "Return to Sanctuary" : "Enter the Chat"} <ChevronRight size={20} className="group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col animate-fade-in pt-10">
            {quest?.type === "music" ? (
              <div className="card-glass !bg-white/[0.03] !border-white/5 !p-10 shadow-2xl animate-slide-up">
                <div className="text-center mb-10">
                  <div className="inline-flex items-center gap-3 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20 mb-6">
                    <Music size={14} className="text-primary" />
                    <span className="text-[10px] text-primary font-bold uppercase tracking-[0.2em]">Sonorous Quest</span>
                  </div>
                  <h3 className="text-3xl font-display italic text-white leading-tight">Harmonize your mood with a single track.</h3>
                </div>

                {!submitted ? (
                  <div className="space-y-8">
                    <div className="space-y-6">
                      <input
                        value={songInput}
                        onChange={e => setSongInput(e.target.value)}
                        placeholder="Song name + Artist"
                        className="w-full px-6 py-5 rounded-2xl border border-white/10 bg-white/5 text-white text-sm font-medium focus:outline-none focus:border-primary/50 transition-all placeholder:text-white/20 shadow-inner"
                      />
                      <div className="flex flex-wrap justify-center gap-2">
                        {SONG_SUGGESTIONS.map(s => (
                          <button 
                            key={s} 
                            onClick={() => setSongInput(s)} 
                            className="px-4 py-2 rounded-full bg-white/5 border border-white/5 text-[9px] font-bold text-white/40 hover:text-primary hover:border-primary/30 hover:bg-primary/5 transition-all uppercase tracking-widest"
                          >
                            {s.split(" - ")[0]}
                          </button>
                        ))}
                      </div>
                    </div>
                    <button 
                      onClick={handleMusicSubmit} 
                      disabled={!songInput.trim()} 
                      className="w-full py-5 bg-primary rounded-2xl text-white font-bold text-sm disabled:opacity-20 flex items-center justify-center gap-3 shadow-2xl active:scale-95"
                    >
                      <Send size={18} /> Transmit Echo
                    </button>
                  </div>
                ) : (
                  <div className="text-center py-16 bg-white/[0.02] rounded-3xl border-2 border-dashed border-white/5">
                    <div className="w-20 h-20 rounded-full bg-primary/5 flex items-center justify-center mx-auto mb-6 animate-pulse border border-primary/10">
                      <Music className="text-primary" size={32} />
                    </div>
                    <p className="text-white font-display italic text-xl mb-2">Echoing through the void...</p>
                    <p className="text-[10px] text-white/40 uppercase tracking-widest font-bold">Waiting for {partnerName || "the muse"}</p>
                  </div>
                )}
              </div>
                        ) : quest?.type === "reveal" ? (
              <div className="card-glass !bg-white/[0.03] !border-white/5 !p-10 shadow-2xl animate-slide-up flex-1 flex flex-col">
                <div className="flex justify-between items-center mb-10">
                  <div className="inline-flex items-center gap-3 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20">
                    <Eye size={14} className="text-primary" />
                    <span className="text-[10px] text-primary font-bold uppercase tracking-[0.2em]">The Reveal</span>
                  </div>
                </div>

                <div className="flex-1 flex flex-col justify-center">
                  {isSender ? (
                    !quest?.senderDone ? (
                      <div className="space-y-6">
                        <h3 className="text-2xl font-display italic text-white mb-6">Craft your mystery.</h3>
                        <p className="text-[10px] text-white/40 uppercase tracking-widest mb-4">Input 2 Truths and 1 Lie</p>
                        {revealStatements.map((s, i) => (
                          <div key={i} className="flex gap-3">
                            <input 
                              value={s}
                              onChange={e => {
                                const next = [...revealStatements];
                                next[i] = e.target.value;
                                setRevealStatements(next);
                              }}
                              placeholder={`Statement ${i+1}`}
                              className="flex-1 px-5 py-4 rounded-2xl bg-white/5 border border-white/10 text-sm focus:outline-none focus:border-primary/50"
                            />
                            <button 
                              onClick={() => setRevealLieIndex(i)}
                              className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all ${revealLieIndex === i ? "bg-primary text-white shadow-lg" : "bg-white/5 text-white/20 border border-white/10"}`}
                            >
                              {revealLieIndex === i ? "LIE" : "?"}
                            </button>
                          </div>
                        ))}
                        <button 
                          onClick={handleRevealSetup}
                          disabled={revealStatements.some(s => !s.trim()) || revealLieIndex === null}
                          className="btn-primary w-full py-4 mt-4 disabled:opacity-20"
                        >
                          Seal the Secrets
                        </button>
                      </div>
                    ) : (
                      <div className="text-center py-16">
                        <div className="w-20 h-20 rounded-full bg-primary/5 flex items-center justify-center mx-auto mb-6 animate-pulse border border-primary/10">
                          <Eye className="text-primary" size={32} />
                        </div>
                        <p className="text-white font-display italic text-xl mb-2">Secrets are out...</p>
                        <p className="text-[10px] text-white/40 uppercase tracking-widest font-bold">Waiting for {partnerName} to guess</p>
                      </div>
                    )
                  ) : (
                    !quest?.senderDone ? (
                      <div className="text-center py-16">
                        <p className="text-white font-display italic text-xl mb-2">The Muse is thinking...</p>
                        <p className="text-[10px] text-white/40 uppercase tracking-widest font-bold">Waiting for setup</p>
                      </div>
                    ) : (
                      <div className="space-y-6">
                        <h3 className="text-2xl font-display italic text-white mb-8">One of these is a lie. Which one?</h3>
                        <div className="grid grid-cols-1 gap-4">
                          {quest?.revealData?.statements.map((s: string, i: number) => {
                            const isChosen = quest?.revealData?.chosenIndex === i;
                            const isLie = quest?.revealData?.lieIndex === i;
                            const showResult = quest?.receiverDone;
                            
                            return (
                              <button 
                                key={i}
                                onClick={() => handleRevealGuess(i)}
                                disabled={submitted}
                                className={`card-glass !p-6 text-left transition-all duration-500 ${
                                  showResult 
                                    ? isLie 
                                      ? "bg-[#ff1a66]/20 border-[#ff1a66] text-white shadow-[0_0_30px_rgba(255,26,102,0.3)] scale-105" 
                                      : isChosen 
                                        ? "bg-white/5 border-white/20 opacity-40"
                                        : "bg-white/5 border-white/5 opacity-20"
                                    : "bg-white/5 border-white/10 hover:border-primary/50"
                                }`}
                              >
                                <p className="text-sm font-medium">{s}</p>
                                {showResult && isLie && (
                                  <span className="inline-block mt-2 text-[8px] font-black uppercase tracking-widest text-[#ff1a66]">The Deception</span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )
                  )}
                </div>
              </div>
            ) : (
              <div className="card-glass !bg-white/[0.03] !border-white/5 !p-10 shadow-2xl animate-slide-up flex-1 flex flex-col">
                <div className="flex justify-between items-center mb-10">
                  <div className="inline-flex items-center gap-3 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20">
                    <Gamepad2 size={14} className="text-primary" />
                    <span className="text-[10px] text-primary font-bold uppercase tracking-[0.2em]">Ethereal Duel</span>
                  </div>
                  <span className="text-[10px] font-black px-3 py-1 bg-white/5 text-white/60 border border-white/10 rounded-lg uppercase tracking-widest">
                    Phase {quest?.currentRound || 1} / 5
                  </span>
                </div>
                
                <div className="flex-1 flex flex-col justify-center">
                  {roundResult ? (
                    <div className="text-center animate-scale-in">
                      <p className={`text-3xl font-display italic mb-8 drop-shadow-lg ${roundResult.matched ? "text-primary" : "text-white/60"}`}>
                        {roundResult.matched ? "A Perfect Resonance!" : "A Singular Difference."}
                      </p>
                      <div className="flex justify-center items-center gap-8">
                        <div className="text-center space-y-3">
                          <p className="text-[9px] text-white/30 uppercase tracking-[0.3em] font-bold">You</p>
                          <div className="px-6 py-4 bg-primary/20 border border-primary/30 rounded-2xl text-xs font-bold text-white shadow-xl">{quest?.senderId === userProfile?.uid ? roundResult.sender : roundResult.receiver}</div>
                        </div>
                        <div className="pt-6 font-display italic text-white/20 text-2xl">vs</div>
                        <div className="text-center space-y-3">
                          <p className="text-[9px] text-white/30 uppercase tracking-[0.3em] font-bold">Muse</p>
                          <div className="px-6 py-4 bg-white/5 border border-white/10 rounded-2xl text-xs font-bold text-white/80">{quest?.senderId === userProfile?.uid ? roundResult.receiver : roundResult.sender}</div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="animate-fade-in">
                      <h3 className="text-3xl font-display italic text-white mb-12 text-center leading-relaxed">
                        "{WYR_QUESTIONS[(quest?.currentRound || 1) - 1]?.q}"
                      </h3>

                      {!submitted ? (
                        <div className="grid grid-cols-1 gap-4">
                          <button 
                            onClick={() => handleGameAnswer(WYR_QUESTIONS[(quest?.currentRound || 1) - 1]?.a)} 
                            className="card-glass !bg-white/5 !border-white/10 !p-6 hover:!border-primary/50 hover:!bg-primary/5 transition-all duration-300 text-sm font-bold text-white/80 active:scale-95 shadow-lg"
                          >
                            {WYR_QUESTIONS[(quest?.currentRound || 1) - 1]?.a}
                          </button>
                          <button 
                            onClick={() => handleGameAnswer(WYR_QUESTIONS[(quest?.currentRound || 1) - 1]?.b)} 
                            className="card-glass !bg-white/5 !border-white/10 !p-6 hover:!border-primary/50 hover:!bg-primary/5 transition-all duration-300 text-sm font-bold text-white/80 active:scale-95 shadow-lg"
                          >
                            {WYR_QUESTIONS[(quest?.currentRound || 1) - 1]?.b}
                          </button>
                        </div>
                      ) : (
                        <div className="text-center py-12">
                          <div className="inline-flex items-center gap-3 px-6 py-3 bg-primary/5 border border-primary/10 text-primary rounded-full text-[10px] font-black uppercase tracking-[0.3em] animate-pulse">
                            <span className="w-2 h-2 rounded-full bg-primary animate-ping" />
                            Awaiting Resonance
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
            <div className="mt-12 text-center">
              <button 
                onClick={() => setShowQuit(true)} 
                className="text-[10px] text-white/20 font-bold uppercase tracking-[0.4em] hover:text-red-500 transition-colors"
              >
                Dissolve Quest
              </button>
            </div>
          </div>
        )}
      </div>

      <ConfirmModal 
        open={showQuit} 
        title="Dissolve Journey?" 
        message="Your progress in this ethereal challenge will be lost to the void." 
        confirmLabel="Dissolve" 
        danger 
        onConfirm={handleQuit} 
        onCancel={() => setShowQuit(false)} 
      />
    </div>
  );
};

export default QuestRoom;
