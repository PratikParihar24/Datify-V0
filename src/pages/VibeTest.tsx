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
    <div className="app-container min-h-screen bg-warm-white px-6 pt-8 pb-8">
      <div className="mb-6">
        <p className="text-xs text-muted-foreground font-medium mb-1">Step 2 of 3</p>
        <div className="w-full h-1.5 bg-muted rounded-full"><div className="h-full bg-primary rounded-full transition-all" style={{ width: `${((step + 1) / 5) * 100}%` }} /></div>
        <p className="text-xs text-muted-foreground mt-1">{step + 1} / 5</p>
      </div>

      <h2 className="text-xl font-bold mb-6 animate-fade-in" key={step}>{questions[step].q}</h2>

      <div className="space-y-3 animate-fade-in" key={`opts-${step}`}>
        {questions[step].opts.map((opt, i) => (
          <button key={i} onClick={() => select(i)} className={`w-full text-left px-5 py-4 rounded-xl border-2 text-sm font-medium transition ${answers[step] === i ? "border-primary bg-primary/10" : "border-border bg-card"}`}>
            {opt}
          </button>
        ))}
      </div>

      <div className="flex gap-3 mt-8">
        {step > 0 && <button onClick={() => setStep(step - 1)} className="flex-1 py-3 rounded-xl border border-border text-sm font-medium">Back</button>}
        <button onClick={handleNext} disabled={answers[step] === undefined} className="flex-1 py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm disabled:opacity-40">
          {step === 4 ? "See My Vibe" : "Next"}
        </button>
      </div>

      <button onClick={() => setShowLeave(true)} className="w-full text-center text-xs text-muted-foreground mt-4 underline">Leave quiz</button>

      <ConfirmModal
        open={showLeave}
        title="Leave Quiz?"
        message="Your progress will be lost."
        confirmLabel="Leave"
        danger
        onConfirm={() => navigate("/setup")}
        onCancel={() => setShowLeave(false)}
      />
    </div>
  );
};

export default VibeTest;
