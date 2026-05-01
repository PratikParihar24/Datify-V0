import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { doc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import ConfirmModal from "@/components/ConfirmModal";
import Avatar from "@/components/Avatar";
import { ArrowLeft, Loader2, Sparkles, User, MapPin, Calendar, Heart } from "lucide-react";
import { toast } from "sonner";
import { motion } from "framer-motion";

const ALL_INTERESTS = ["Music", "Art", "Gaming", "Travel", "Fitness", "Food", "Books", "Movies", "Photography", "Fashion"];
const MALE_AVATARS = [
  "https://api.dicebear.com/7.x/adventurer/svg?seed=male1",
  "https://api.dicebear.com/7.x/adventurer/svg?seed=male2",
  "https://api.dicebear.com/7.x/adventurer/svg?seed=male3",
];
const FEMALE_AVATARS = [
  "https://api.dicebear.com/7.x/adventurer/svg?seed=female1",
  "https://api.dicebear.com/7.x/adventurer/svg?seed=female2",
  "https://api.dicebear.com/7.x/adventurer/svg?seed=female3",
];
const GENDER_OPTIONS = ["Male", "Female", "Non-Binary", "Other"];

const VIBE_QUESTIONS = [
  { q: "Your ideal Sunday?", opts: ["Hiking", "Cozy at home", "Exploring the city", "Creative project"] },
  { q: "You connect best through?", opts: ["Deep conversations", "Shared experiences", "Humor", "Acts of care"] },
  { q: "Your energy is?", opts: ["Calm", "Warm and nurturing", "Playful", "Driven"] },
  { q: "When stressed you prefer?", opts: ["Alone time", "Talking it out", "Distraction", "Physical activity"] },
  { q: "Your love language?", opts: ["Words of affirmation", "Quality time", "Physical touch", "Acts of service"] },
];
const VIBE_MAP = ["The Gentle Soul", "The Social Spark", "The Free Spirit", "The Deep Thinker"];

const EditProfile = () => {
  const { userProfile, firebaseUser } = useAuth();
  const navigate = useNavigate();

  const [bio, setBio] = useState(userProfile?.bio || "");
  const [interests, setInterests] = useState<string[]>(userProfile?.interests || []);
  const [avatarUrl, setAvatarUrl] = useState(userProfile?.avatarUrl || "");
  const [gender, setGender] = useState(userProfile?.gender || "");
  const [city, setCity] = useState(userProfile?.city || "");
  const [dob, setDob] = useState(userProfile?.dob || "");
  const [vibeAnswers, setVibeAnswers] = useState<number[]>(userProfile?.vibeAnswers || []);
  const [vibeType, setVibeType] = useState(userProfile?.vibeType || "");

  const [loading, setLoading] = useState(false);
  const [showDiscard, setShowDiscard] = useState(false);
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);

  const presets = gender === "Female" ? [...FEMALE_AVATARS, ...MALE_AVATARS] : [...MALE_AVATARS, ...FEMALE_AVATARS];

  const hasChanges = 
    bio !== (userProfile?.bio || "") || 
    JSON.stringify(interests) !== JSON.stringify(userProfile?.interests || []) || 
    avatarUrl !== (userProfile?.avatarUrl || "") ||
    gender !== (userProfile?.gender || "") ||
    city !== (userProfile?.city || "") ||
    dob !== (userProfile?.dob || "") ||
    vibeType !== (userProfile?.vibeType || "") ||
    JSON.stringify(vibeAnswers) !== JSON.stringify(userProfile?.vibeAnswers || []);

  const toggleInterest = (i: string) => {
    setInterests(prev => prev.includes(i) ? prev.filter(x => x !== i) : [...prev, i]);
  };

  const handleVibeAnswer = (qIndex: number, aIndex: number) => {
    const nextAnswers = [...vibeAnswers];
    nextAnswers[qIndex] = aIndex;
    setVibeAnswers(nextAnswers);
    
    const counts = [0, 0, 0, 0];
    nextAnswers.forEach(a => {
      if (a !== undefined) counts[a]++;
    });
    let maxIdx = 0;
    let maxVal = 0;
    counts.forEach((c, i) => {
      if (c > maxVal) { maxVal = c; maxIdx = i; }
    });
    setVibeType(VIBE_MAP[maxIdx] || VIBE_MAP[0]);
  };

  const handleSave = async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      // Keep city lowercased for search indexing, as requested
      const finalCity = city.toLowerCase();
      await setDoc(doc(db, "users", firebaseUser.uid), { 
        bio, 
        interests, 
        avatarUrl,
        gender,
        city: finalCity,
        dob,
        vibeType,
        vibeAnswers
      }, { merge: true });
      toast.success("Identity updated successfully!");
      navigate("/profile");
    } catch { 
      toast.error("Failed to save changes."); 
    }
    setLoading(false);
  };

  const handleBack = () => {
    if (hasChanges) setShowDiscard(true);
    else navigate("/profile");
  };

  const sectionVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0 }
  };

  return (
    <div className="app-container min-h-screen bg-[#0d0008] text-white px-6 pt-4 pb-24 font-sans selection:bg-pink-500/30 overflow-x-hidden">
      <div className="flex items-center justify-between mb-8 sticky top-0 bg-[#0d0008]/80 backdrop-blur-md z-20 py-4 -mx-6 px-6 border-b border-white/5">
        <button onClick={handleBack} className="p-2 -ml-2 text-white/70 hover:text-white transition-colors"><ArrowLeft size={20} /></button>
        <h2 className="text-xl font-bold tracking-wide" style={{ fontFamily: "'Playfair Display', serif" }}>Edit Identity</h2>
        {hasChanges ? <span className="w-2 h-2 rounded-full bg-pink-500 animate-pulse shadow-[0_0_8px_rgba(236,72,153,0.8)]" /> : <span className="w-6" />}
      </div>

      <div className="space-y-10">
        
        {/* AVATAR EDITOR */}
        <motion.div initial="hidden" animate="visible" variants={sectionVariants} transition={{ delay: 0.1 }} className="text-center">
          <div className="relative inline-block">
             <div className="absolute inset-0 bg-gradient-to-tr from-pink-500 to-yellow-500 rounded-full blur-xl opacity-20"></div>
             <Avatar src={avatarUrl} name={userProfile?.name} className="w-28 h-28 mx-auto mb-4 shadow-[0_0_20px_rgba(255,105,180,0.2)] border-2 border-pink-500/30 relative z-10 text-3xl" />
          </div>
          {!showAvatarPicker ? (
            <button onClick={() => setShowAvatarPicker(true)} className="text-sm text-pink-400 font-medium hover:text-pink-300 transition-colors">
              Change Avatar
            </button>
          ) : (
            <div className="mt-6 animate-fade-in text-left card-glass bg-white/5 border border-white/10 p-5 rounded-2xl">
              <label className="text-xs font-bold text-white/40 uppercase tracking-widest mb-4 block" style={{ fontFamily: "'Playfair Display', serif" }}>Choose your avatar</label>
              <div className="grid grid-cols-3 gap-3">
                {presets.map(url => (
                  <button 
                    key={url} 
                    onClick={() => setAvatarUrl(url)}
                    className={`flex justify-center items-center rounded-xl p-2 transition-all duration-300 ${avatarUrl === url ? "border-2 border-pink-500 shadow-[0_0_15px_rgba(255,105,180,0.4)] scale-105" : "border-2 border-transparent opacity-60 hover:opacity-100 hover:bg-white/5"}`}
                  >
                    <img src={url} alt="preset" className="w-[72px] h-[72px] rounded-full object-cover bg-white/5" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </motion.div>

        {/* CORE DETAILS */}
        <motion.div initial="hidden" animate="visible" variants={sectionVariants} transition={{ delay: 0.2 }} className="space-y-5 card-glass bg-white/5 p-6 rounded-2xl border border-white/10 shadow-lg">
          <h3 className="text-sm font-bold text-pink-400/90 uppercase tracking-widest mb-6 flex items-center gap-2" style={{ fontFamily: "'Playfair Display', serif" }}>
            <User size={16} /> Personal Details
          </h3>
          
          <div>
            <label className="text-xs font-medium text-white/50 mb-2 block uppercase tracking-wider">Gender</label>
            <div className="relative">
              <select 
                value={gender} 
                onChange={e => setGender(e.target.value)} 
                className="w-full px-4 py-3.5 rounded-xl border border-white/10 bg-[#160510] text-sm text-white focus:outline-none focus:ring-2 focus:ring-pink-500/50 appearance-none transition-all"
              >
                <option value="" disabled>Select Gender</option>
                {GENDER_OPTIONS.map(g => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-white/50 mb-2 block uppercase tracking-wider">City</label>
            <div className="relative">
              <MapPin size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40" />
              <input 
                type="text" 
                value={city} 
                onChange={e => setCity(e.target.value)} 
                placeholder="Where do you live?" 
                className="w-full pl-11 pr-4 py-3.5 rounded-xl border border-white/10 bg-[#160510] text-sm text-white focus:outline-none focus:ring-2 focus:ring-pink-500/50 transition-all placeholder:text-white/20" 
              />
            </div>
            <p className="text-[10px] text-white/30 mt-2 ml-1">* City will be stored in lowercase for accurate matching.</p>
          </div>

          <div>
            <label className="text-xs font-medium text-white/50 mb-2 block uppercase tracking-wider">Date of Birth</label>
            <div className="relative">
              <Calendar size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40" />
              <input 
                type="date" 
                value={dob} 
                onChange={e => setDob(e.target.value)} 
                className="w-full pl-11 pr-4 py-3.5 rounded-xl border border-white/10 bg-[#160510] text-sm text-white focus:outline-none focus:ring-2 focus:ring-pink-500/50 transition-all [color-scheme:dark]" 
              />
            </div>
          </div>
        </motion.div>

        {/* ABOUT & INTERESTS */}
        <motion.div initial="hidden" animate="visible" variants={sectionVariants} transition={{ delay: 0.3 }} className="space-y-6 card-glass bg-white/5 p-6 rounded-2xl border border-white/10 shadow-lg">
          <h3 className="text-sm font-bold text-pink-400/90 uppercase tracking-widest mb-2 flex items-center gap-2" style={{ fontFamily: "'Playfair Display', serif" }}>
            <Heart size={16} /> About You
          </h3>
          
          <div>
            <label className="text-xs font-medium text-white/50 mb-2 block uppercase tracking-wider">Bio</label>
            <textarea 
              value={bio} 
              onChange={e => setBio(e.target.value)} 
              placeholder="Tell people about yourself..." 
              className="w-full px-4 py-4 rounded-xl border border-white/10 bg-[#160510] text-sm text-white h-32 resize-none focus:outline-none focus:ring-2 focus:ring-pink-500/50 transition-all placeholder:text-white/20" 
            />
          </div>
          <div>
            <label className="text-xs font-medium text-white/50 mb-3 block uppercase tracking-wider">Interests</label>
            <div className="flex flex-wrap gap-2">
              {ALL_INTERESTS.map(i => (
                <button 
                  key={i} 
                  onClick={() => toggleInterest(i)} 
                  className={`px-4 py-2 rounded-full text-xs font-medium transition-all duration-300 shadow-sm ${interests.includes(i) ? "bg-gradient-to-r from-pink-600 to-pink-500 text-white border border-pink-400/50 shadow-[0_0_10px_rgba(236,72,153,0.4)]" : "bg-white/5 text-white/60 border border-white/10 hover:bg-white/10"}`}
                >
                  {i}
                </button>
              ))}
            </div>
          </div>
        </motion.div>

        {/* VIBE QUIZ RE-TAKE */}
        <motion.div initial="hidden" animate="visible" variants={sectionVariants} transition={{ delay: 0.4 }} className="space-y-6 card-glass bg-white/5 p-6 rounded-2xl border border-white/10 shadow-lg">
          <div className="flex items-start justify-between mb-2">
            <h3 className="text-sm font-bold text-yellow-400/90 uppercase tracking-widest flex items-center gap-2" style={{ fontFamily: "'Playfair Display', serif" }}>
              <Sparkles size={16} /> Personality & Vibe
            </h3>
            {vibeType && (
               <div className="px-3 py-1 bg-yellow-500/10 border border-yellow-500/20 rounded-full text-[10px] font-bold text-yellow-400 shadow-[0_0_10px_rgba(250,204,21,0.1)]">
                 {vibeType}
               </div>
            )}
          </div>
          <p className="text-xs text-white/50 mb-6 leading-relaxed">Adjust your quiz answers below. Your Vibe Type will automatically recalculate to reflect your true identity.</p>
          
          <div className="space-y-6">
            {VIBE_QUESTIONS.map((q, qIndex) => (
              <div key={qIndex} className="space-y-3">
                <label className="text-sm font-medium text-white/80 block">{qIndex + 1}. {q.q}</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {q.opts.map((opt, aIndex) => (
                    <button
                      key={aIndex}
                      onClick={() => handleVibeAnswer(qIndex, aIndex)}
                      className={`text-left px-4 py-3 rounded-xl border transition-all text-xs font-medium ${
                        vibeAnswers[qIndex] === aIndex 
                          ? "border-yellow-500/50 bg-yellow-500/10 text-yellow-300 shadow-[0_0_10px_rgba(250,204,21,0.15)]" 
                          : "border-white/5 bg-[#160510] text-white/50 hover:bg-white/5 hover:text-white/80"
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* SAVE BUTTON */}
        <motion.div initial="hidden" animate="visible" variants={sectionVariants} transition={{ delay: 0.5 }} className="pt-4">
          <button 
            onClick={handleSave} 
            disabled={loading || !hasChanges} 
            className={`w-full py-4 rounded-xl font-bold text-sm tracking-wide transition-all duration-300 flex items-center justify-center gap-2 ${
              hasChanges 
                ? "bg-gradient-to-r from-pink-600 to-pink-500 hover:from-pink-500 hover:to-pink-400 text-white shadow-[0_0_20px_rgba(236,72,153,0.4)]" 
                : "bg-white/5 text-white/30 border border-white/5"
            }`}
          >
            {loading && <Loader2 size={18} className="animate-spin" />}
            {loading ? "Updating Identity..." : "Save Changes"}
          </button>
        </motion.div>

      </div>

      <ConfirmModal 
        open={showDiscard} 
        title="Discard changes?" 
        message="You have unsaved changes to your identity. Are you sure you want to discard them?" 
        confirmLabel="Discard" 
        danger 
        onConfirm={() => navigate("/profile")} 
        onCancel={() => setShowDiscard(false)} 
      />
    </div>
  );
};

export default EditProfile;
