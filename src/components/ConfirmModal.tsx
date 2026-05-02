import { motion, AnimatePresence } from "framer-motion";

interface ConfirmModalProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

const ConfirmModal = ({ open, title, message, confirmLabel = "Confirm", cancelLabel = "Cancel", danger, onConfirm, onCancel }: ConfirmModalProps) => {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={onCancel}
          />
          <motion.div 
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="relative card-glass bg-[#0d0008]/95 border border-white/10 rounded-3xl p-6 w-full max-w-[320px] shadow-[0_20px_40px_rgba(0,0,0,0.8)] flex flex-col items-center text-center"
          >
            <h3 className="text-xl font-display italic text-white mb-2">{title}</h3>
            <p className="text-xs text-white/50 mb-6 leading-relaxed font-medium">{message}</p>
            <div className="flex w-full gap-3">
              <button 
                onClick={onCancel} 
                className="flex-1 py-3 rounded-2xl border border-white/5 text-[10px] font-bold uppercase tracking-widest text-white/40 hover:text-white hover:bg-white/5 transition-all"
              >
                {cancelLabel}
              </button>
              <button 
                onClick={onConfirm} 
                className={`flex-1 py-3 rounded-2xl text-[10px] font-bold uppercase tracking-widest shadow-lg transition-all active:scale-95 ${danger ? "bg-red-500/20 text-red-500 border border-red-500/30 hover:bg-red-500 hover:text-white" : "btn-primary !py-3"}`}
              >
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default ConfirmModal;
