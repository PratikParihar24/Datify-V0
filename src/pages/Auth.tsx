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
    <div className="app-container flex flex-col min-h-screen bg-warm-white px-6 pt-16">
      <div className="text-center mb-8 animate-fade-in">
        <h1 className="text-3xl font-bold text-primary mb-1">Datify</h1>
        <p className="text-sm text-muted-foreground">Comfort first. Connection always.</p>
      </div>

      <div className="flex bg-muted rounded-xl p-1 mb-6">
        <button onClick={() => { setTab("login"); setError(""); }} className={`flex-1 py-2 rounded-lg text-sm font-semibold transition ${tab === "login" ? "bg-card shadow-sm text-foreground" : "text-muted-foreground"}`}>Login</button>
        <button onClick={() => { setTab("signup"); setError(""); }} className={`flex-1 py-2 rounded-lg text-sm font-semibold transition ${tab === "signup" ? "bg-card shadow-sm text-foreground" : "text-muted-foreground"}`}>Sign Up</button>
      </div>

      <div className="space-y-4 animate-fade-in">
        {tab === "signup" && (
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Full Name" className="w-full px-4 py-3 rounded-xl border border-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
        )}
        <input value={email} onChange={e => setEmail(e.target.value)} placeholder="Email" type="email" className="w-full px-4 py-3 rounded-xl border border-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
        <input value={password} onChange={e => setPassword(e.target.value)} placeholder="Password" type="password" className="w-full px-4 py-3 rounded-xl border border-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />

        {error && <p className="text-destructive text-xs text-center">{error}</p>}

        <button
          onClick={tab === "login" ? handleLogin : handleSignup}
          disabled={loading}
          className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {loading && <Loader2 size={16} className="animate-spin" />}
          {tab === "login" ? "Log In" : "Create Account"}
        </button>

        {tab === "login" && (
          <button onClick={() => setResetModal(true)} className="w-full text-center text-xs text-muted-foreground underline">
            Forgot password?
          </button>
        )}
      </div>

      {resetModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-charcoal/40 p-4" onClick={() => { setResetModal(false); setResetSent(false); }}>
          <div className="bg-card rounded-xl p-6 w-full max-w-[340px] shadow-xl animate-fade-in" onClick={e => e.stopPropagation()}>
            {resetSent ? (
              <>
                <h3 className="text-lg font-semibold mb-2">Check your email</h3>
                <p className="text-sm text-muted-foreground mb-4">We've sent a password reset link.</p>
                <button onClick={() => { setResetModal(false); setResetSent(false); }} className="w-full py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium">Done</button>
              </>
            ) : (
              <>
                <h3 className="text-lg font-semibold mb-2">Reset Password</h3>
                <input value={resetEmail} onChange={e => setResetEmail(e.target.value)} placeholder="Your email" type="email" className="w-full px-4 py-3 rounded-xl border border-border bg-card text-sm mb-4 focus:outline-none focus:ring-2 focus:ring-primary/30" />
                <button onClick={handleReset} className="w-full py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium">Send Reset Link</button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Auth;
