import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// TODO: Replace with your Firebase config
const firebaseConfig = {
  apiKey: "AIzaSyBoJedpmGDNfrFBAuQMd0--URpmeTlme2s"
authDomain: "datify-11cb3.firebaseapp.com"
projectId: "datify-11cb3"
storageBucket: "datify-11cb3.firebasestorage.app"
messagingSenderId: "828584060480"
appId: "1:828584060480:web:506939cdd149353ab8e1a5"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export default app;
