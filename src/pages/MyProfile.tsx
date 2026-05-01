import { useAuth } from "@/contexts/AuthContext";
import VibeBadge from "@/components/VibeBadge";
import { useNavigate } from "react-router-dom";
import { Settings, Edit } from "lucide-react";

const MyProfile = () => {
  const { userProfile } = useAuth();
  const navigate = useNavigate();

  if (!userProfile) return null;

  const getAge = (dob: string) => {
    const birth = new Date(dob);
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
    return age;
  };

  return (
    <div className="app-container min-h-screen bg-warm-white px-6 pt-8 pb-24">
      <div className="flex justify-end gap-2 mb-4">
        <button onClick={() => navigate("/profile/edit")} className="p-2 rounded-lg bg-card shadow-sm"><Edit size={18} className="text-muted-foreground" /></button>
        <button onClick={() => navigate("/settings")} className="p-2 rounded-lg bg-card shadow-sm"><Settings size={18} className="text-muted-foreground" /></button>
      </div>

      <div className="text-center animate-fade-in">
        <img src={`https://i.pravatar.cc/150?u=${userProfile.uid}`} alt={userProfile.name} className="w-24 h-24 rounded-full mx-auto mb-4 object-cover shadow-md" />
        <h1 className="text-xl font-bold">{userProfile.name}, {getAge(userProfile.dob)}</h1>
        <p className="text-sm text-muted-foreground mb-2">{userProfile.city}</p>
        <VibeBadge vibe={userProfile.vibeType} />
        {userProfile.bio && <p className="text-sm text-muted-foreground mt-4">{userProfile.bio}</p>}
        <div className="flex flex-wrap justify-center gap-2 mt-4">
          {userProfile.interests.map(i => (
            <span key={i} className="px-3 py-1 rounded-full bg-muted text-xs font-medium text-muted-foreground">{i}</span>
          ))}
        </div>
      </div>
    </div>
  );
};

export default MyProfile;
