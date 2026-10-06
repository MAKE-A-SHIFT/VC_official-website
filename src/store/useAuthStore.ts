import { create } from 'zustand';
import { User, onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';

export type UserRole = 'MEMBER' | 'STUDENT' | 'QUALIFIED' | 'ADMIN';

interface UserData {
  uid: string;
  email: string | null;
  role: UserRole;
  displayName: string | null;
}

interface AuthState {
  user: UserData | null;
  loading: boolean;
  isAuthModalOpen: boolean;
  setAuthModalOpen: (isOpen: boolean) => void;
  setUser: (user: UserData | null) => void;
  initializeAuth: () => any;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  loading: true,
  isAuthModalOpen: false,
  setAuthModalOpen: (isOpen) => set({ isAuthModalOpen: isOpen }),
  setUser: (user) => set({ user }),
  initializeAuth: () => {
    // Écouteur global de l'état Firebase
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        // Récupérer le rôle de l'utilisateur depuis Firestore
        try {
          const userDocRef = doc(db, 'users', firebaseUser.uid);
          const userDoc = await getDoc(userDocRef);
          
          let role: UserRole = 'MEMBER'; // Par défaut
          
          if (userDoc.exists()) {
            role = userDoc.data().role || 'MEMBER';
          }
          
          set({
            user: {
              uid: firebaseUser.uid,
              email: firebaseUser.email,
              displayName: firebaseUser.displayName,
              role: role,
            },
            loading: false
          });
        } catch (error) {
          console.error("Erreur lors de la récupération du rôle:", error);
          set({
            user: {
              uid: firebaseUser.uid,
              email: firebaseUser.email,
              displayName: firebaseUser.displayName,
              role: 'MEMBER',
            },
            loading: false
          });
        }
      } else {
        set({ user: null, loading: false });
      }
    });

    return unsubscribe;
  }
}));
