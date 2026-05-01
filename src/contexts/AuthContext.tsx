import React, { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";

export interface UserProfile {
  uid: string;
  name: string;
  dob: string;
  city: string;
  interests: string[];
  vibeType: string;
  vibeAnswers?: number[];
  vibeComplete: boolean;
  setupComplete: boolean;
  blockedUsers: string[];
  bio?: string;
  lookingFor?: string;
  avatarUrl?: string;
  gender?: string;
  interestedIn?: string;
  notifications?: boolean;
  dailyMatches?: string[];
  dailyMatchesDate?: string;
  preferences?: {
    notifications: {
      matches: boolean;
      messages: boolean;
      quests: boolean;
    };
    privacy: {
      incognito: boolean;
      readReceipts: boolean;
    };
  };
  createdAt: any;
}

interface AuthContextType {
  firebaseUser: User | null;
  userProfile: UserProfile | null;
  isLoggedIn: boolean;
  isSetupComplete: boolean;
  loading: boolean;
  setUserProfile: (p: UserProfile | null) => void;
}

const AuthContext = createContext<AuthContextType>({
  firebaseUser: null,
  userProfile: null,
  isLoggedIn: false,
  isSetupComplete: false,
  loading: true,
  setUserProfile: () => {},
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      if (!user) {
        setUserProfile(null);
        setLoading(false);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!firebaseUser) return;
    const unsub = onSnapshot(doc(db, "users", firebaseUser.uid), (snap) => {
      if (snap.exists()) {
        setUserProfile(snap.data() as UserProfile);
      } else {
        setUserProfile(null);
      }
      setLoading(false);
    }, () => setLoading(false));
    return unsub;
  }, [firebaseUser]);

  return (
    <AuthContext.Provider value={{
      firebaseUser,
      userProfile,
      isLoggedIn: !!firebaseUser,
      isSetupComplete: !!userProfile?.setupComplete,
      loading,
      setUserProfile,
    }}>
      {children}
    </AuthContext.Provider>
  );
};
