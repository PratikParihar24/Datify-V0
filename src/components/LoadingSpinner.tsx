import { Loader2 } from "lucide-react";

const LoadingSpinner = ({ text }: { text?: string }) => (
  <div className="flex flex-col items-center justify-center py-12 gap-3">
    <Loader2 className="animate-spin text-primary" size={32} />
    {text && <p className="text-sm text-muted-foreground">{text}</p>}
  </div>
);

export default LoadingSpinner;
