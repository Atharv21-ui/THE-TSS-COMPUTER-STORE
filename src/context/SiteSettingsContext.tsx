import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';

export interface HeroDealItem {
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

export interface SiteSettings {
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
  deals: HeroDealItem[];
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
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
  deals: [],
};

interface SiteSettingsContextType {
  settings: SiteSettings;
  loadingSettings: boolean;
  refreshSettings: () => Promise<void>;
}

const SiteSettingsContext = createContext<SiteSettingsContextType | undefined>(undefined);

export const SiteSettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [loadingSettings, setLoadingSettings] = useState(true);

  const refreshSettings = useCallback(async () => {
    try {
      const data = await api.get<Partial<SiteSettings>>('/settings');
      if (data && typeof data === 'object') {
        const merged: SiteSettings = {
          ...DEFAULT_SITE_SETTINGS,
          ...data,
          deals: Array.isArray(data.deals) ? data.deals : [],
        };
        setSettings(merged);
        if (merged.accentColor && /^#[0-9a-fA-F]{6}$/.test(merged.accentColor)) {
          document.documentElement.style.setProperty('--accent-color', merged.accentColor);
          const r = parseInt(merged.accentColor.slice(1, 3), 16);
          const g = parseInt(merged.accentColor.slice(3, 5), 16);
          const b = parseInt(merged.accentColor.slice(5, 7), 16);
          document.documentElement.style.setProperty('--accent-color-rgb', `${r}, ${g}, ${b}`);
        }
      }
    } catch (err) {
      console.error('Failed to load site settings:', err);
    } finally {
      setLoadingSettings(false);
    }
  }, []);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  return (
    <SiteSettingsContext.Provider value={{ settings, loadingSettings, refreshSettings }}>
      {children}
    </SiteSettingsContext.Provider>
  );
};

export const useSiteSettings = () => {
  const ctx = useContext(SiteSettingsContext);
  if (!ctx) {
    throw new Error('useSiteSettings must be used within a SiteSettingsProvider');
  }
  return ctx;
};
