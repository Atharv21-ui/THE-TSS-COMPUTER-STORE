import { Router, Response } from 'express';
import { usersCollection, IUser } from '../models/User';
import { authenticateToken, requireAdmin, AuthRequest } from '../middleware/auth';
import { FieldValue } from 'firebase-admin/firestore';
import { sanitizeString } from '../utils/sanitize';

const router = Router();

// Get all users (Admin only)
router.get('/', authenticateToken, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const snapshot = await usersCollection.orderBy('createdAt', 'desc').get();
    const users = snapshot.docs.map(doc => {
      const data = doc.data() as IUser;
      return {
        _id: doc.id,
        id: doc.id,
        ...data
      };
    });
    res.json(users);
  } catch (error: any) {
    res.status(500).json({ message: 'Server error fetching users', error: error.message });
  }
});

// Toggle user ban status (Admin only)
router.patch('/:id/ban', authenticateToken, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const docRef = usersCollection.doc(req.params.id as string);
    const docSnap = await docRef.get();
    
    if (!docSnap.exists) {
      return res.status(404).json({ message: 'User not found' });
    }

    const userData = docSnap.data() as IUser;

    if (userData.role === 'admin') {
      return res.status(403).json({ message: 'Cannot ban another admin' });
    }

    const newBanStatus = !userData.isBanned;
    await docRef.update({ 
      isBanned: newBanStatus,
      updatedAt: FieldValue.serverTimestamp()
    });

    res.json({ 
      message: newBanStatus ? 'User banned successfully' : 'User unbanned successfully',
      user: {
        id: docRef.id,
        name: userData.name,
        email: userData.email,
        role: userData.role,
        isBanned: newBanStatus
      }
    });
  } catch (error: any) {
    res.status(500).json({ message: 'Server error updating user status', error: error.message });
  }
});

// Update user payment info (Self)
router.patch('/me/payment', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const cardNumber = sanitizeString(req.body.cardNumber, 20);
    const expiry = sanitizeString(req.body.expiry, 7);
    
    if (!cardNumber || !expiry) {
      return res.status(400).json({ message: 'Card number and expiry are required' });
    }
    
    if (!req.user) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    const docRef = usersCollection.doc(req.user.id);
    const docSnap = await docRef.get();
    
    if (!docSnap.exists) {
      return res.status(404).json({ message: 'User not found' });
    }

    const savedPaymentMethod = { cardNumber, expiry };
    await docRef.update({ 
      savedPaymentMethod,
      updatedAt: FieldValue.serverTimestamp()
    });

    res.json({
      message: 'Payment method saved successfully',
      savedPaymentMethod
    });
  } catch (error: any) {
    res.status(500).json({ message: 'Server error saving payment method', error: error.message });
  }
});

// Update current user profile (Self)
router.put('/me/profile', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    const name = typeof req.body.name === 'string' ? sanitizeString(req.body.name, 120) : undefined;
    const phone = typeof req.body.phone === 'string' ? sanitizeString(req.body.phone, 30) : undefined;
    const address = typeof req.body.address === 'string' ? sanitizeString(req.body.address, 500) : undefined;

    const docRef = usersCollection.doc(req.user.id);
    const updates: Record<string, any> = {
      updatedAt: FieldValue.serverTimestamp(),
    };
    if (name !== undefined) updates.name = name;
    if (phone !== undefined) updates.phone = phone;
    if (address !== undefined) updates.address = address;

    await docRef.set(updates, { merge: true });
    const updatedSnap = await docRef.get();
    res.set('Cache-Control', 'no-store');
    return res.json({ id: updatedSnap.id, ...updatedSnap.data() });
  } catch (error: any) {
    return res.status(500).json({ message: 'Failed to update profile', error: error.message });
  }
});

// Get current user's Firebase-stored cart
router.get('/me/cart', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthorized' });
    const docSnap = await usersCollection.doc(req.user.id).get();
    const cart = docSnap.exists && Array.isArray(docSnap.data()?.cart) ? docSnap.data()?.cart : [];
    res.set('Cache-Control', 'no-store');
    return res.json({ cart });
  } catch (error: any) {
    return res.status(500).json({ message: 'Failed to load cart', error: error.message });
  }
});

// Save current user's cart to Firebase
router.put('/me/cart', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthorized' });
    const rawItems = Array.isArray(req.body.cart) ? req.body.cart : [];
    const cleanCart = rawItems.slice(0, 50).map((it: any) => ({
      id: sanitizeString(it.id || '', 120),
      title: sanitizeString(it.title || '', 200),
      price: sanitizeString(it.price || '0', 40),
      src: typeof it.src === 'string' ? it.src.trim().slice(0, 1000) : '',
      quantity: Math.max(1, Math.min(99, parseInt(String(it.quantity), 10) || 1)),
    })).filter((it: any) => it.id && it.title);

    await usersCollection.doc(req.user.id).set(
      { cart: cleanCart, updatedAt: FieldValue.serverTimestamp() },
      { merge: true }
    );
    return res.json({ cart: cleanCart });
  } catch (error: any) {
    return res.status(500).json({ message: 'Failed to save cart', error: error.message });
  }
});

// Get current user's Firebase-stored wishlist
router.get('/me/wishlist', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthorized' });
    const docSnap = await usersCollection.doc(req.user.id).get();
    const wishlist = docSnap.exists && Array.isArray(docSnap.data()?.wishlist) ? docSnap.data()?.wishlist : [];
    res.set('Cache-Control', 'no-store');
    return res.json({ wishlist });
  } catch (error: any) {
    return res.status(500).json({ message: 'Failed to load wishlist', error: error.message });
  }
});

// Save current user's wishlist to Firebase
router.put('/me/wishlist', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthorized' });
    const rawItems = Array.isArray(req.body.wishlist) ? req.body.wishlist : [];
    const cleanWishlist = rawItems.slice(0, 100).map((it: any) => ({
      id: sanitizeString(it.id || '', 120),
      title: sanitizeString(it.title || '', 200),
      price: sanitizeString(it.price || '0', 40),
      src: typeof it.src === 'string' ? it.src.trim().slice(0, 1000) : '',
      badge: sanitizeString(it.badge || '', 60),
    })).filter((it: any) => it.id && it.title);

    await usersCollection.doc(req.user.id).set(
      { wishlist: cleanWishlist, updatedAt: FieldValue.serverTimestamp() },
      { merge: true }
    );
    return res.json({ wishlist: cleanWishlist });
  } catch (error: any) {
    return res.status(500).json({ message: 'Failed to save wishlist', error: error.message });
  }
});

export default router;
