import { Toaster as Sonner, toast } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="dark"
      position="top-center"
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-[#0d0008]/90 group-[.toaster]:backdrop-blur-xl group-[.toaster]:text-white group-[.toaster]:border-white/10 group-[.toaster]:shadow-[0_0_30px_rgba(255,26,102,0.2)] rounded-3xl p-6",
          description: "group-[.toast]:text-white/40 text-[10px] uppercase tracking-widest font-bold mt-1",
          actionButton: "group-[.toast]:bg-primary group-[.toast]:text-white font-bold rounded-xl px-4",
          cancelButton: "group-[.toast]:bg-white/5 group-[.toast]:text-white/40",
          title: "text-primary font-display italic text-lg",
        },
      }}
      {...props}
    />
  );
};

export { Toaster, toast };
