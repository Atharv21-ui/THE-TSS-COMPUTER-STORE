import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../config/firebase';
import { api } from '../lib/api';

export interface WishlistItem {
  id: string;
  title: string;
  price: string;
  src: string;
  badge?: string;
}

interface WishlistContextType {
  wishlistItems: WishlistItem[];
  toggleWishlist: (item: WishlistItem) => void;
  removeFromWishlist: (id: string) => void;
  isInWishlist: (id: string) => boolean;
  wishlistCount: number;
}

const WishlistContext = createContext<WishlistContextType | undefined>(undefined);

export const WishlistProvider = ({ children }: { children: ReactNode }) => {
  const [wishlistItems, setWishlistItems] = useState<WishlistItem[]>([]);
  const [uid, setUid] = useState<string | null>(null);
  const hydratedRef = useRef(false);

  useEffect(() => {
    if (!auth || typeof onAuthStateChanged !== 'function') return;

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUid(null);
        setWishlistItems([]);
        hydratedRef.current = false;
        return;
      }

      setUid(firebaseUser.uid);
      try {
        const res = await api.get<{ wishlist: WishlistItem[] }>('/users/me/wishlist');
        setWishlistItems(Array.isArray(res?.wishlist) ? res.wishlist : []);
      } catch (err) {
        console.error('Failed to load wishlist from Firebase:', err);
      } finally {
        hydratedRef.current = true;
      }
    });

    return () => unsubscribe();
  }, []);

  const syncToFirebase = (nextItems: WishlistItem[]) => {
    if (!uid || !hydratedRef.current) return;
    api.put('/users/me/wishlist', { wishlist: nextItems }).catch((err) => {
      console.error('Failed to sync wishlist to Firebase:', err);
    });
  };

  const toggleWishlist = (item: WishlistItem) => {
    setWishlistItems((prev) => {
      const exists = prev.some((i) => i.id === item.id);
      const next = exists ? prev.filter((i) => i.id !== item.id) : [item, ...prev];
      syncToFirebase(next);
      return next;
    });
  };

  const removeFromWishlist = (id: string) => {
    setWishlistItems((prev) => {
      const next = prev.filter((i) => i.id !== id);
      syncToFirebase(next);
      return next;
    });
  };

  const isInWishlist = (id: string) => wishlistItems.some((i) => i.id === id);

  return (
    <WishlistContext.Provider
      value={{
        wishlistItems,
        toggleWishlist,
        removeFromWishlist,
        isInWishlist,
        wishlistCount: wishlistItems.length,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
};

export const useWishlist = () => {
  const ctx = useContext(WishlistContext);
  if (!ctx) {
    throw new Error('useWishlist must be used within a WishlistProvider');
  }
  return ctx;
};
