import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail } from "firebase/auth";
import { doc, setDoc, getDoc, serverTimestamp } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { Loader2 } from "lucide-react";

const Auth = () => {
  const [tab, setTab] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetModal, setResetModal] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetSent, setResetSent] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async () => {
    setError("");
    setLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const snap = await getDoc(doc(db, "users", cred.user.uid));
      if (snap.exists() && snap.data().setupComplete) navigate("/home", { replace: true });
      else navigate("/setup", { replace: true });
    } catch (e: any) {
      if (e.code === "auth/wrong-password" || e.code === "auth/invalid-credential") setError("Wrong email or password.");
      else if (e.code === "auth/user-not-found") setError("No account found with this email.");
      else setError(e.message);
    } finally { setLoading(false); }
  };

  const handleSignup = async () => {
    setError("");
    if (!name.trim()) { setError("Name is required."); return; }
    setLoading(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await setDoc(doc(db, "users", cred.user.uid), {
        uid: cred.user.uid,
        name: name.trim(),
        dob: "",
        city: "",
        interests: [],
        vibeType: "",
        vibeComplete: false,
        setupComplete: false,
        blockedUsers: [],
        bio: "",
        lookingFor: "",
        gender: "",
        interestedIn: "",
        avatarUrl: "",
        dailyMatches: [],
        dailyMatchesDate: null,
        createdAt: serverTimestamp(),
      });
      navigate("/setup", { replace: true });
    } catch (e: any) {
      if (e.code === "auth/email-already-in-use") setError("Email already in use.");
      else if (e.code === "auth/weak-password") setError("Password must be at least 6 characters.");
      else setError(e.message);
    } finally { setLoading(false); }
  };

  const handleReset = async () => {
    try {
      await sendPasswordResetEmail(auth, resetEmail);
      setResetSent(true);
    } catch { setError("Could not send reset email."); }
  };

  return (
    <div className="app-container flex flex-col min-h-screen bg-[#0d0008] px-6 pt-16 relative overflow-hidden">
      <div className="noise-overlay" />
      <div className="text-center mb-12 animate-fade-in relative z-10">
        <h1 className="text-5xl font-display italic gradient-text mb-2 drop-shadow-[0_0_20px_rgba(255,26,102,0.4)]">Datify</h1>
        <p className="text-[10px] text-white/40 uppercase tracking-[0.3em] font-bold">The Ethereal Sanctuary</p>
      </div>

      <div className="card-glass !bg-white/5 !border-white/5 shadow-2xl relative z-10">
        <div className="flex bg-white/5 rounded-2xl p-1 mb-8 shadow-inner">
          <button onClick={() => { setTab("login"); setError(""); }} className={`flex-1 py-3 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all duration-300 ${tab === "login" ? "bg-gradient-brand text-white shadow-lg" : "text-white/40 hover:text-white/60"}`}>Login</button>
          <button onClick={() => { setTab("signup"); setError(""); }} className={`flex-1 py-3 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all duration-300 ${tab === "signup" ? "bg-gradient-brand text-white shadow-lg" : "text-white/40 hover:text-white/60"}`}>Join Us</button>
        </div>

        <div className="space-y-6 animate-fade-in">
          {tab === "signup" && (
            <div className="space-y-2">
              <label className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest ml-1">The Name You Carry</label>
              <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Julianne Moore" className="w-full px-5 py-4 rounded-2xl bg-white/5 border border-white/10 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all shadow-inner" />
            </div>
          )}
          <div className="space-y-2">
            <label className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest ml-1">Ethereal Address</label>
            <input value={email} onChange={e => setEmail(e.target.value)} placeholder="email@example.com" type="email" className="w-full px-5 py-4 rounded-2xl bg-white/5 border border-white/10 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all shadow-inner" />
          </div>
          <div className="space-y-2">
            <label className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest ml-1">Secret Key</label>
            <input value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" type="password" className="w-full px-5 py-4 rounded-2xl bg-white/5 border border-white/10 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all shadow-inner" />
          </div>

          {error && <p className="text-primary text-[10px] font-bold text-center uppercase tracking-wider animate-pulse">{error}</p>}

          <button
            onClick={tab === "login" ? handleLogin : handleSignup}
            disabled={loading}
            className="btn-primary w-full flex items-center justify-center gap-3 mt-4 shadow-2xl"
          >
            {loading && <Loader2 size={18} className="animate-spin" />}
            {tab === "login" ? "Enter Sanctuary" : "Create My Muse"}
          </button>

          {tab === "login" && (
            <button onClick={() => setResetModal(true)} className="w-full text-center text-[10px] text-white/20 font-bold uppercase tracking-widest hover:text-white transition-colors py-2">
              Lost your key?
            </button>
          )}
        </div>
      </div>

      {resetModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0d0008]/90 backdrop-blur-md p-6" onClick={() => { setResetModal(false); setResetSent(false); }}>
          <div className="card-glass !p-8 w-full max-w-sm shadow-2xl animate-fade-in" onClick={e => e.stopPropagation()}>
            {resetSent ? (
              <div className="text-center">
                <h3 className="text-2xl font-display italic text-white mb-4">Check Your Echoes</h3>
                <p className="text-xs text-white/40 leading-relaxed mb-8">A whisper has been sent to your email with a link to reset your secret key.</p>
                <button onClick={() => { setResetModal(false); setResetSent(false); }} className="btn-primary w-full !py-4">Understood</button>
              </div>
            ) : (
              <div className="text-center">
                <h3 className="text-2xl font-display italic text-white mb-2">Restore Access</h3>
                <p className="text-[10px] text-white/40 uppercase tracking-widest font-bold mb-8">Enter your ethereal address</p>
                <input value={resetEmail} onChange={e => setResetEmail(e.target.value)} placeholder="email@example.com" type="email" className="w-full px-5 py-4 rounded-2xl bg-white/5 border border-white/10 text-sm mb-8 focus:outline-none focus:ring-2 focus:ring-primary/40 shadow-inner" />
                <button onClick={handleReset} className="btn-primary w-full !py-4 shadow-xl">Send Reset Echo</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Auth;
