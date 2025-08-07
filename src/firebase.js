// src/firebase.js
import { initializeApp } from "firebase/app";
import {
  initializeAuth,
  getReactNativePersistence,
} from "firebase/auth";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyAjMH3caUsHY7J4FwErGwShgVEvC6TPlNA",
  authDomain: "studygo-d28d4.firebaseapp.com",
  projectId: "studygo-d28d4",
  storageBucket: "studygo-d28d4.firebasestorage.app",
  messagingSenderId: "1005682781629",
  appId: "1:1005682781629:web:1e1f808a8e5b15840036d4",
  measurementId: "G-PTCM8G4JVR",
};

const app = initializeApp(firebaseConfig);

// Persist login in React Native
export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage),
});

export const db = getFirestore(app);
