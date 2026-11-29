"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { auth, googleProvider } from "./firebase";

interface AuthValue {
  user: User | null;
  loading: boolean;
  loginGoogle: () => Promise<void>;
  loginEmail: (email: string, password: string) => Promise<void>;
  registerEmail: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthValue>({
  user: null,
  loading: true,
  loginGoogle: async () => {},
  loginEmail: async () => {},
  registerEmail: async () => {},
  logout: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!auth) {
      // Firebase not configured (missing env). Don't crash — stop loading.
      setLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const loginGoogle = async () => {
    if (!auth) {
      throw new Error(
        "ยังไม่ได้ตั้งค่า Firebase (env vars). ตั้งค่าใน Vercel แล้ว redeploy"
      );
    }
    await signInWithPopup(auth, googleProvider);
  };

  const loginEmail = async (email: string, password: string) => {
    if (!auth) throw new Error("ยังไม่ได้ตั้งค่า Firebase");
    await signInWithEmailAndPassword(auth, email, password);
  };

  const registerEmail = async (email: string, password: string) => {
    if (!auth) throw new Error("ยังไม่ได้ตั้งค่า Firebase");
    await createUserWithEmailAndPassword(auth, email, password);
  };

  const logout = async () => {
    await signOut(auth);
  };

  return (
    <AuthContext.Provider value={{ user, loading, loginGoogle, loginEmail, registerEmail, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
