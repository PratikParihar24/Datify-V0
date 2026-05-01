import { useNavigate } from "react-router-dom";

const NotFound = () => {
  const navigate = useNavigate();
  return (
    <div className="app-container min-h-screen bg-warm-white flex flex-col items-center justify-center px-6">
      <h1 className="text-6xl font-extrabold text-primary mb-3">404</h1>
      <p className="text-muted-foreground text-sm mb-6">Page not found</p>
      <button onClick={() => navigate("/home")} className="px-6 py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm">
        Back to Home
      </button>
    </div>
  );
};

export default NotFound;
