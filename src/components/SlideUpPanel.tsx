import React from "react";

interface SlideUpPanelProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

const SlideUpPanel = ({ open, onClose, children }: SlideUpPanelProps) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-charcoal/40" onClick={onClose}>
      <div className="bg-card w-full max-w-[430px] rounded-t-2xl p-6 pb-8 shadow-2xl animate-slide-up" onClick={e => e.stopPropagation()}>
        <div className="w-10 h-1 bg-border rounded-full mx-auto mb-4" />
        {children}
      </div>
    </div>
  );
};

export default SlideUpPanel;
