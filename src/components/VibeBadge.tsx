const VibeBadge = ({ vibe }: { vibe: string }) => {
  const colors: Record<string, string> = {
    "The Gentle Soul": "bg-accent text-accent-foreground",
    "The Social Spark": "bg-peach text-charcoal",
    "The Deep Thinker": "bg-secondary text-secondary-foreground",
    "The Free Spirit": "bg-primary/20 text-primary",
  };
  return (
    <span className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${colors[vibe] || "bg-muted text-muted-foreground"}`}>
      {vibe}
    </span>
  );
};

export default VibeBadge;
