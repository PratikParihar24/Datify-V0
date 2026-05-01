import { useEffect, useRef } from "react";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { useNavigate, useLocation } from "react-router-dom";

const NotificationManager = () => {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const questUnsub = useRef<any>(null);
  const chatUnsub = useRef<any>(null);
  const initialLoad = useRef(true);

  useEffect(() => {
    if (!userProfile) {
      if (questUnsub.current) questUnsub.current();
      if (chatUnsub.current) chatUnsub.current();
      return;
    }

    // 1. Listen for new Quests
    const qQuest = query(
      collection(db, "quests"),
      where("receiverId", "==", userProfile.uid),
      where("status", "==", "pending")
    );

    questUnsub.current = onSnapshot(qQuest, (snap) => {
      if (initialLoad.current) return;
      snap.docChanges().forEach((change) => {
        if (change.type === "added") {
          const data = change.doc.data();
          // Avoid notifying if already on quests page
          if (!location.pathname.startsWith("/quests")) {
            toast("New Quest Received!", {
              description: `A muse has invited you to a ${data.type} quest.`,
              action: {
                label: "Reveal",
                onClick: () => navigate("/quests")
              }
            });
          }
        }
      });
    });

    // 2. Listen for new Messages
    const qChat = query(
      collection(db, "chats"),
      where("participants", "array-contains", userProfile.uid)
    );

    chatUnsub.current = onSnapshot(qChat, (snap) => {
      if (initialLoad.current) {
        initialLoad.current = false;
        return;
      }
      snap.docChanges().forEach((change) => {
        if (change.type === "modified") {
          const data = change.doc.data();
          // Check if last message is from partner and user is not in that chat room
          if (data.lastMessageSenderId !== userProfile.uid && !location.pathname.includes(change.doc.id)) {
             toast("New Whisper", {
               description: data.lastMessage,
               action: {
                 label: "Reply",
                 onClick: () => navigate(`/chat/room/${change.doc.id}`)
               }
             });
          }
        }
      });
    });

    return () => {
      if (questUnsub.current) questUnsub.current();
      if (chatUnsub.current) chatUnsub.current();
    };
  }, [userProfile, location.pathname]);

  return null;
};

export default NotificationManager;
