const SkeletonCard = () => (
  <div className="bg-card rounded-xl p-4 shadow-sm animate-pulse">
    <div className="flex gap-3">
      <div className="w-14 h-14 rounded-full bg-muted" />
      <div className="flex-1 space-y-2 py-1">
        <div className="h-4 bg-muted rounded w-2/3" />
        <div className="h-3 bg-muted rounded w-1/2" />
        <div className="flex gap-2 mt-2">
          <div className="h-5 bg-muted rounded-full w-16" />
          <div className="h-5 bg-muted rounded-full w-12" />
        </div>
      </div>
    </div>
  </div>
);

export default SkeletonCard;
