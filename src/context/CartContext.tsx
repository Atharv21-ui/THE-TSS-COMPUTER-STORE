import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../config/firebase';
import { api } from '../lib/api';

export interface CartItem {
  id: string;
  title: string;
  price: string;
  src: string;
  quantity: number;
}

interface CartContextType {
  cartItems: CartItem[];
  addToCart: (item: Omit<CartItem, 'quantity'>) => void;
  removeFromCart: (id: string) => void;
  clearCart: () => void;
  cartTotal: number;
  cartCount: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider = ({ children }: { children: ReactNode }) => {
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [uid, setUid] = useState<string | null>(null);
  const hydratedRef = useRef(false);

  // Sync cart from Firebase Firestore whenever user logs in
  useEffect(() => {
    if (!auth || typeof onAuthStateChanged !== 'function') return;

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUid(null);
        hydratedRef.current = false;
        return;
      }

      setUid(firebaseUser.uid);
      try {
        const res = await api.get<{ cart: CartItem[] }>('/users/me/cart');
        const remoteCart = Array.isArray(res?.cart) ? res.cart : [];
        setCartItems((prevLocal) => {
          if (prevLocal.length === 0) return remoteCart;
          // Merge any items added before sign-in with remote Firebase cart
          const merged = [...remoteCart];
          for (const item of prevLocal) {
            const idx = merged.findIndex((m) => m.id === item.id);
            if (idx >= 0) {
              merged[idx] = { ...merged[idx], quantity: Math.max(merged[idx].quantity, item.quantity) };
            } else {
              merged.push(item);
            }
          }
          return merged;
        });
      } catch (err) {
        console.error('Failed to load cart from Firebase:', err);
      } finally {
        hydratedRef.current = true;
      }
    });

    return () => unsubscribe();
  }, []);

  const syncToFirebase = (nextItems: CartItem[]) => {
    if (!uid || !hydratedRef.current) return;
    api.put('/users/me/cart', { cart: nextItems }).catch((err) => {
      console.error('Failed to sync cart to Firebase:', err);
    });
  };

  const addToCart = (item: Omit<CartItem, 'quantity'>) => {
    setCartItems((prev) => {
      const existing = prev.find((i) => i.id === item.id);
      const next = existing
        ? prev.map((i) => (i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i))
        : [...prev, { ...item, quantity: 1 }];
      syncToFirebase(next);
      return next;
    });
  };

  const removeFromCart = (id: string) => {
    setCartItems((prev) => {
      const next = prev.filter((i) => i.id !== id);
      syncToFirebase(next);
      return next;
    });
  };

  const clearCart = () => {
    setCartItems([]);
    syncToFirebase([]);
  };

  const cartCount = cartItems.reduce((acc, item) => acc + item.quantity, 0);

  const cartTotal = cartItems.reduce((acc, item) => {
    const numericPrice = parseFloat(String(item.price).replace(/[^0-9.]/g, '')) || 0;
    return acc + numericPrice * item.quantity;
  }, 0);

  return (
    <CartContext.Provider value={{ cartItems, addToCart, removeFromCart, clearCart, cartTotal, cartCount }}>
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
