import ReactNativeAsyncStorage from "@react-native-async-storage/async-storage";
import { getApps, initializeApp } from "firebase/app";
import {
  getReactNativePersistence,
  initializeAuth,
} from "firebase/auth";
import { getFunctions } from "firebase/functions";

// Firebase configuration
export const firebaseConfig = {
  apiKey: "AIzaSyDKDw1lD0qQMd6JmkQ0ubI1NZ6HtCGBAeI",
  authDomain: "oplus-3b22d.firebaseapp.com",
  projectId: "oplus-3b22d",
  storageBucket: "oplus-3b22d.firebasestorage.app",
  messagingSenderId: "485800049075",
  appId: "1:485800049075:web:42bd3b768ed189de37f3c6",
};

// Initialize Firebase (only if not already initialized)
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

// Initialize Auth with React Native persistence
export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(ReactNativeAsyncStorage),
});

// Use same region as your deployed Cloud Functions (default: us-central1).
// If you deployed to another region, change this (e.g. "europe-west1").
export const functions = getFunctions(app, "us-central1");

export { app };

