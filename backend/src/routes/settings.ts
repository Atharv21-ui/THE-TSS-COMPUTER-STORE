import { Router, Request, Response } from 'express';
import { db } from '../config/firebase';
import { FieldValue } from 'firebase-admin/firestore';
import { authenticateToken, requireAdmin, AuthRequest } from '../middleware/auth';
import { upload } from '../middleware/upload';
import { sanitizeString } from '../utils/sanitize';

const router = Router();
const settingsDocRef = db.collection('site_settings').doc('main');

export interface IHeroDeal {
  id: string;
  tag: string;
  title: string;
  subtitle: string;
  badge?: string;
  price?: string;
  image?: string;
  ctaText?: string;
  ctaLink?: string;
  active: boolean;
}

export interface ISiteSettings {
  storeName: string;
  storeTagline: string;
  supportEmail: string;
  storeTimings: string;
  weeklyOff: string;
  accentColor: string;
  announcementEnabled: boolean;
  announcementText: string;
  showStorePickup: boolean;
  showCategoryBoxes: boolean;
  showTodaysDeals: boolean;
  showReviews: boolean;
  showFloatingHelpline: boolean;
  instagramUrl: string;
  youtubeUrl: string;
  websiteUrl: string;
  address: string;
  contactPhone: string;
  whatsappNumber: string;
  salesPhone: string;
  deals: IHeroDeal[];
}

const INITIAL_SETTINGS: ISiteSettings = {
  storeName: 'THE TSS COMPUTER STORE',
  storeTagline: 'Elevating the standard of high-performance electronics. Built for the modern creator, engineer, and gamer.',
  supportEmail: 'tsstechit.service@gmail.com',
  storeTimings: '10:00 AM – 8:00 PM',
  weeklyOff: 'Saturday',
  accentColor: '#00ccff',
  announcementEnabled: false,
  announcementText: 'Welcome to THE TSS COMPUTER STORE — Store Pickup & Local Warranty Available in Jhansi!',
  showStorePickup: true,
  showCategoryBoxes: true,
  showTodaysDeals: true,
  showReviews: true,
  showFloatingHelpline: true,
  instagramUrl: 'https://instagram.com',
  youtubeUrl: 'https://youtube.com',
  websiteUrl: 'https://tsscomputers.in',
  address: 'B 6 Block, Shivpuri - Jhansi Rd, Sangam Vihar, Jhansi, UP 284003',
  contactPhone: '+91 97955-35285',
  whatsappNumber: '919795535285',
  salesPhone: '+91 94541-84285',
  deals: [
    {
      id: 'demo-offer-1',
      tag: 'DEMO OFFER',
      title: 'Season Special: Flat 15% Off on Certified Laptops & Custom PCs',
      subtitle: 'Includes free diagnostics and local TSS warranty support across Jhansi. Edit, add an image, or replace this offer anytime in the Admin Panel.',
      badge: 'LIMITED TIME',
      price: 'Special Store Pricing',
      image: '',
      ctaText: 'EXPLORE LAPTOPS',
      ctaLink: '/laptops',
      active: true,
    },
  ],
};

function isValidImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/')
  );
}

function sanitizeCtaLink(link: string): string {
  const trimmed = link.trim();
  if (!trimmed) return '/laptops';
  if (trimmed.startsWith('/') || trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  return '/laptops';
}

// GET /api/settings - Public store settings & hero deals
router.get('/', async (_req: Request, res: Response) => {
  try {
    const snap = await settingsDocRef.get();
    if (!snap.exists) {
      await settingsDocRef.set({
        ...INITIAL_SETTINGS,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      return res.json(INITIAL_SETTINGS);
    }

    const data = snap.data() as Partial<ISiteSettings>;
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    return res.json({
      ...INITIAL_SETTINGS,
      ...data,
      deals: Array.isArray(data.deals) ? data.deals : INITIAL_SETTINGS.deals,
    });
  } catch (error: any) {
    console.error('Error fetching site settings:', error);
    return res.status(500).json({ message: 'Failed to load site settings', error: error.message });
  }
});

// PUT /api/settings - Update store address, contact numbers, and hero deals (Admin Only)
router.put('/', authenticateToken, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const snap = await settingsDocRef.get();
    const existing = snap.exists ? (snap.data() as Partial<ISiteSettings>) : INITIAL_SETTINGS;

    const updates: Record<string, any> = {
      updatedAt: FieldValue.serverTimestamp(),
    };

    if (typeof req.body.storeName === 'string') {
      updates.storeName = sanitizeString(req.body.storeName, 120);
    }
    if (typeof req.body.storeTagline === 'string') {
      updates.storeTagline = sanitizeString(req.body.storeTagline, 400);
    }
    if (typeof req.body.supportEmail === 'string') {
      updates.supportEmail = sanitizeString(req.body.supportEmail, 150);
    }
    if (typeof req.body.storeTimings === 'string') {
      updates.storeTimings = sanitizeString(req.body.storeTimings, 100);
    }
    if (typeof req.body.weeklyOff === 'string') {
      updates.weeklyOff = sanitizeString(req.body.weeklyOff, 60);
    }
    if (typeof req.body.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(req.body.accentColor.trim())) {
      updates.accentColor = req.body.accentColor.trim();
    }
    if (typeof req.body.announcementEnabled === 'boolean') {
      updates.announcementEnabled = req.body.announcementEnabled;
    }
    if (typeof req.body.announcementText === 'string') {
      updates.announcementText = sanitizeString(req.body.announcementText, 300);
    }
    if (typeof req.body.showStorePickup === 'boolean') {
      updates.showStorePickup = req.body.showStorePickup;
    }
    if (typeof req.body.showCategoryBoxes === 'boolean') {
      updates.showCategoryBoxes = req.body.showCategoryBoxes;
    }
    if (typeof req.body.showTodaysDeals === 'boolean') {
      updates.showTodaysDeals = req.body.showTodaysDeals;
    }
    if (typeof req.body.showReviews === 'boolean') {
      updates.showReviews = req.body.showReviews;
    }
    if (typeof req.body.showFloatingHelpline === 'boolean') {
      updates.showFloatingHelpline = req.body.showFloatingHelpline;
    }
    if (typeof req.body.instagramUrl === 'string') {
      updates.instagramUrl = sanitizeCtaLink(req.body.instagramUrl);
    }
    if (typeof req.body.youtubeUrl === 'string') {
      updates.youtubeUrl = sanitizeCtaLink(req.body.youtubeUrl);
    }
    if (typeof req.body.websiteUrl === 'string') {
      updates.websiteUrl = sanitizeCtaLink(req.body.websiteUrl);
    }
    if (typeof req.body.address === 'string') {
      updates.address = sanitizeString(req.body.address, 400);
    }
    if (typeof req.body.contactPhone === 'string') {
      updates.contactPhone = sanitizeString(req.body.contactPhone, 40);
    }
    if (typeof req.body.whatsappNumber === 'string') {
      updates.whatsappNumber = req.body.whatsappNumber.replace(/[^0-9]/g, '').slice(0, 15);
    }
    if (typeof req.body.salesPhone === 'string') {
      updates.salesPhone = sanitizeString(req.body.salesPhone, 40);
    }

    if (Array.isArray(req.body.deals)) {
      const cleanDeals: IHeroDeal[] = req.body.deals
        .slice(0, 20)
        .map((d: any, idx: number) => {
          const rawImage = typeof d.image === 'string' ? d.image.trim() : '';
          return {
            id: sanitizeString(d.id || `deal-${Date.now()}-${idx}`, 80),
            tag: sanitizeString(d.tag || 'SPECIAL OFFER', 60),
            title: sanitizeString(d.title || '', 200),
            subtitle: sanitizeString(d.subtitle || '', 500),
            badge: sanitizeString(d.badge || '', 60),
            price: sanitizeString(d.price || '', 60),
            image: isValidImageUrl(rawImage) ? rawImage : '',
            ctaText: sanitizeString(d.ctaText || 'SHOP NOW', 40),
            ctaLink: sanitizeCtaLink(typeof d.ctaLink === 'string' ? d.ctaLink : '/laptops'),
            active: d.active !== false,
          };
        })
        .filter((d: IHeroDeal) => d.title.length > 0);

      updates.deals = cleanDeals;
    }

    await settingsDocRef.set({ ...existing, ...updates }, { merge: true });
    const updatedSnap = await settingsDocRef.get();
    res.set('Cache-Control', 'no-store');
    return res.json(updatedSnap.data());
  } catch (error: any) {
    console.error('Error updating site settings:', error);
    return res.status(500).json({ message: 'Failed to update site settings', error: error.message });
  }
});

// POST /api/settings/upload-deal-image - Upload optional deal banner image (Admin Only)
router.post('/upload-deal-image', authenticateToken, requireAdmin, upload.single('image'), async (req: AuthRequest, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Image file is required' });
    }
    return res.status(200).json({ url: req.file.path });
  } catch (error: any) {
    return res.status(500).json({ message: 'Failed to upload deal image', error: error.message });
  }
});

export default router;
