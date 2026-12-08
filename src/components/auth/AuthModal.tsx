"use client";
import React, { useState } from 'react';
import { useAuthStore } from '@/store/useAuthStore';
import { auth, db } from '@/lib/firebase';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { X, Mail, Lock, Shield, ArrowRight, Loader2 } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { translations } from '@/i18n';

export function AuthModal() {
  const { isAuthModalOpen, setAuthModalOpen } = useAuthStore();
  const { language } = useAppStore();
  const t = (translations as any)[language];

  const [mode, setMode] = useState<'LOGIN' | 'REGISTER'>('LOGIN');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isAuthModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      if (mode === 'REGISTER') {
        // Création de compte
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;

        // Création du profil Firestore avec le grade "MEMBER" par défaut
        await setDoc(doc(db, 'users', user.uid), {
          email: user.email,
          role: 'MEMBER',
          createdAt: new Date().toISOString()
        });

      } else {
        // Connexion
        await signInWithEmailAndPassword(auth, email, password);
      }
      
      setAuthModalOpen(false); // Ferme la modale si succès
    } catch (err: any) {
      console.error(err);
      if (err.code === 'auth/email-already-in-use') setError('Cet email est déjà utilisé.');
      else if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') setError('Email ou mot de passe incorrect.');
      else if (err.code === 'auth/user-not-found') setError('Aucun compte trouvé avec cet email.');
      else if (err.code === 'auth/weak-password') setError('Le mot de passe doit contenir au moins 6 caractères.');
      else if (err.code === 'auth/invalid-email') setError('Adresse email invalide.');
      else if (err.code === 'auth/operation-not-allowed') setError("L'authentification Email/Mot de passe n'est pas encore activée sur Firebase.");
      else setError('Une erreur est survenue. Vérifiez vos informations.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#09090b] border border-white/10 w-full max-w-md rounded-3xl overflow-hidden shadow-2xl relative">
        
        {/* Glow de fond */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/10 blur-[100px] pointer-events-none"></div>

        <div className="px-6 py-4 border-b border-white/5 flex justify-between items-center relative z-10">
          <h3 className="font-bold text-white flex items-center gap-2">
            <Shield className="w-5 h-5 text-blue-400" />
            {mode === 'LOGIN' ? 'Connexion' : 'Créer un compte'}
          </h3>
          <button onClick={() => setAuthModalOpen(false)} className="text-zinc-500 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-8 relative z-10">
          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            
            {error && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2">Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
                <input 
                  type="email" 
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-black/50 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:border-blue-500/50 transition-colors"
                  placeholder="ton@email.com"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2">Mot de passe</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
                <input 
                  type="password" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-black/50 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:border-blue-500/50 transition-colors"
                  placeholder="••••••••"
                  required
                  minLength={6}
                />
              </div>
            </div>

            <button 
              type="submit" 
              disabled={isLoading}
              className="mt-2 w-full flex items-center justify-center gap-2 py-3 bg-white text-black font-bold rounded-xl hover:bg-zinc-200 transition-colors disabled:opacity-50"
            >
              {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : (mode === 'LOGIN' ? 'Se connecter' : "S'inscrire")}
              {!isLoading && <ArrowRight className="w-5 h-5" />}
            </button>
          </form>

          <div className="mt-6 text-center">
            <button 
              onClick={() => {
                setMode(mode === 'LOGIN' ? 'REGISTER' : 'LOGIN');
                setError(null);
              }}
              className="text-zinc-400 hover:text-white text-sm transition-colors"
            >
              {mode === 'LOGIN' ? "Pas encore de compte ? Créer un accès Membre" : "Déjà membre ? Se connecter"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
