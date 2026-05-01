import { useState } from "react";
import { useNavigate } from "react-router-dom";
import ConfirmModal from "@/components/ConfirmModal";

const questions = [
  { q: "Your ideal Sunday?", opts: ["Hiking", "Cozy at home", "Exploring the city", "Creative project"] },
  { q: "You connect best through?", opts: ["Deep conversations", "Shared experiences", "Humor", "Acts of care"] },
  { q: "Your energy is?", opts: ["Calm", "Warm and nurturing", "Playful", "Driven"] },
  { q: "When stressed you prefer?", opts: ["Alone time", "Talking it out", "Distraction", "Physical activity"] },
  { q: "Your love language?", opts: ["Words of affirmation", "Quality time", "Physical touch", "Acts of service"] },
];

// mapping: index 0→calm, 1→social, 2→playful, 3→driven
const vibeMap = ["The Gentle Soul", "The Social Spark", "The Free Spirit", "The Deep Thinker"];

const VibeTest = () => {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [showLeave, setShowLeave] = useState(false);
  const navigate = useNavigate();

  const select = (idx: number) => {
    const next = [...answers];
    next[step] = idx;
    setAnswers(next);
  };

  const handleNext = () => {
    if (step < 4) setStep(step + 1);
    else {
      // compute vibe
      const counts = [0, 0, 0, 0];
      answers.forEach(a => counts[a]++);
      const maxIdx = counts.indexOf(Math.max(...counts));
      const vibe = vibeMap[maxIdx];
      navigate("/setup/vibe-result", { state: { vibe } });
    }
  };

  return (
    <div className="app-container min-h-screen bg-[#0d0008] px-6 pt-8 pb-12 page-enter">
      <div className="mb-10 text-center">
        <h1 className="text-3xl font-display italic gradient-text mb-2">Vibe Check</h1>
        <p className="text-[10px] text-muted-foreground uppercase tracking-[0.2em]">Step 2/3 • Discovery</p>
        <div className="flex gap-1 justify-center mt-4">
          <div className="h-1 w-8 bg-primary rounded-full opacity-50" />
          <div className="h-1 w-8 bg-primary rounded-full shadow-[0_0_10px_rgba(255,26,102,0.4)]" />
          <div className="h-1 w-8 bg-white/10 rounded-full" />
        </div>
      </div>

      <div className="card-glass !bg-white/5 !border-white/5 shadow-2xl p-8">
        <div className="mb-8">
          <div className="flex justify-between items-end mb-2">
             <span className="text-[10px] font-bold text-primary uppercase tracking-[0.2em]">Question {step + 1}</span>
             <span className="text-[10px] text-muted-foreground font-bold">{step + 1}/5</span>
          </div>
          <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-brand transition-all duration-500" style={{ width: `${((step + 1) / 5) * 100}%` }} />
          </div>
        </div>

        <h2 className="text-2xl font-display italic mb-8 leading-tight animate-fade-in" key={step}>
          {questions[step].q}
        </h2>

        <div className="space-y-4 animate-fade-in" key={`opts-${step}`}>
          {questions[step].opts.map((opt, i) => (
            <button 
              key={i} 
              onClick={() => select(i)} 
              className={`w-full text-left px-6 py-5 rounded-2xl border-2 text-sm font-bold transition-all duration-300 ${answers[step] === i ? "border-primary bg-primary/10 text-white scale-[1.02]" : "border-white/5 bg-white/5 text-muted-foreground hover:bg-white/10"}`}
            >
              {opt}
            </button>
          ))}
        </div>

        <div className="flex gap-4 mt-12">
          {step > 0 && (
            <button 
              onClick={() => setStep(step - 1)} 
              className="flex-1 py-4 rounded-2xl border border-white/10 text-xs font-bold uppercase tracking-widest hover:bg-white/5 transition-all"
            >
              Back
            </button>
          )}
          <button 
            onClick={handleNext} 
            disabled={answers[step] === undefined} 
            className="btn-primary flex-1 flex items-center justify-center shadow-xl"
          >
            {step === 4 ? "Reveal My Vibe" : "Next"}
          </button>
        </div>

        <button 
          onClick={() => setShowLeave(true)} 
          className="w-full text-center text-[10px] font-bold text-muted-foreground mt-8 uppercase tracking-[0.2em] hover:text-primary transition-colors"
        >
          Abandon Quiz
        </button>
      </div>

      <ConfirmModal
        open={showLeave}
        title="Abandon Quiz?"
        message="Your progress will be lost and you'll return to setup."
        confirmLabel="Abandon"
        danger
        onConfirm={() => navigate("/setup")}
        onCancel={() => setShowLeave(false)}
      />
    </div>
  );
};

export default VibeTest;
