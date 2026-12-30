import { useState, useEffect } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from '../firebase';

const USER_STORAGE_KEY = 'yojana_sarthi_current_user';

export function readStoredSessionUser() {
  const userStr = localStorage.getItem(USER_STORAGE_KEY);
  if (!userStr) return null;
  try {
    const parsed = JSON.parse(userStr);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Shared React hook returning { sessionUser, firebaseUser, isSignedIn, authReady }.
 * Listens to localStorage session updates, custom profileUpdate events, and Firebase Auth state.
 */
export function useAuthSession() {
  const [storedUser, setStoredUser] = useState(() => readStoredSessionUser());
  const [firebaseUser, setFirebaseUser] = useState(() => {
    const current = auth?.currentUser;
    return current && current.emailVerified ? current : null;
  });
  const [authReady, setAuthReady] = useState(() => !auth);

  useEffect(() => {
    const syncStoredUser = () => {
      setStoredUser(readStoredSessionUser());
    };

    syncStoredUser();
    window.addEventListener('storage', syncStoredUser);
    window.addEventListener('profileUpdate', syncStoredUser);

    let unsubscribe = () => {};
    if (auth) {
      unsubscribe = onAuthStateChanged(auth, (user) => {
        setFirebaseUser(user && user.emailVerified ? user : null);
        setAuthReady(true);
      });
    } else {
      setAuthReady(true);
    }

    return () => {
      window.removeEventListener('storage', syncStoredUser);
      window.removeEventListener('profileUpdate', syncStoredUser);
      unsubscribe();
    };
  }, []);

  const sessionUser =
    storedUser ||
    (firebaseUser
      ? {
          uid: firebaseUser.uid,
          email: firebaseUser.email || '',
          fullName:
            firebaseUser.displayName ||
            (firebaseUser.email ? firebaseUser.email.split('@')[0] : 'Citizen'),
          role: 'citizen',
        }
      : null);

  const isSignedIn = Boolean(sessionUser);

  return { sessionUser, firebaseUser, isSignedIn, authReady };
}

export async function clearAuthSession() {
  try {
    if (auth) await signOut(auth);
  } catch (err) {
    console.error('Sign out error:', err);
  } finally {
    localStorage.removeItem(USER_STORAGE_KEY);
    localStorage.removeItem('yojana_sarthi_profile');
    localStorage.removeItem('yojana_sarthi_docs');
    window.dispatchEvent(new Event('profileUpdate'));
  }
}
