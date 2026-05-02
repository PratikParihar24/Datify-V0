import { Ghost } from "lucide-react";

const QuestHistorySkeleton = () => {
  return (
    <div className="app-container min-h-screen bg-[#0d0008] px-6 pt-8 pb-32 animate-pulse">
      <div className="flex justify-between items-center mb-8">
        <div className="h-8 w-32 bg-white/5 rounded-lg" />
        <div className="w-10 h-1 bg-white/5 rounded-full" />
      </div>

      {/* Tabs Skeleton */}
      <div className="flex bg-white/[0.03] border border-white/5 rounded-2xl p-1.5 mb-8">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex-1 py-3 mx-1 bg-white/5 rounded-xl h-10" />
        ))}
      </div>

      {/* Items Skeleton */}
      <div className="space-y-6">
        {[1, 2, 3].map((i) => (
          <div key={i} className="card-glass !bg-white/[0.02] !border-white/5 !p-6">
            <div className="flex items-center gap-4 mb-6">
              <div className="w-12 h-12 rounded-full bg-white/5" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-24 bg-white/5 rounded-md" />
                <div className="h-3 w-16 bg-white/5 rounded-md" />
              </div>
              <div className="h-4 w-12 bg-white/5 rounded-md" />
            </div>
            <div className="h-10 w-full bg-white/5 rounded-xl" />
          </div>
        ))}
      </div>
    </div>
  );
};

export default QuestHistorySkeleton;
