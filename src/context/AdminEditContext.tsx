import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../config/firebase';
import { api } from '../lib/api';

export interface ElementOverride {
  key: string;
  pathname: string;
  type: 'text' | 'image';
  value?: string;
  alt?: string;
  hidden?: boolean;
  originalValue?: string;
  originalAlt?: string;
  updatedAt: string;
}

interface AdminEditContextType {
  isAdmin: boolean;
  editModeEnabled: boolean;
  setEditModeEnabled: (enabled: boolean) => void;
  overrides: Record<string, ElementOverride>;
  saveOverride: (override: ElementOverride) => void;
  removeOverride: (key: string) => void;
  resetPageOverrides: (pathname: string) => void;
  resetAllOverrides: () => void;
}

const STORAGE_KEY = 'tss_live_cms_overrides_v1';

export function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('data:image/')
  );
}

function loadOverrides(): Record<string, ElementOverride> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

const AdminEditContext = createContext<AdminEditContextType | undefined>(undefined);

export const AdminEditProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isAdmin, setIsAdmin] = useState(false);
  const [editModeEnabled, setEditModeEnabled] = useState(true);
  const [overrides, setOverrides] = useState<Record<string, ElementOverride>>(() => loadOverrides());

  useEffect(() => {
    if (!auth || typeof onAuthStateChanged !== 'function') return;

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setIsAdmin(false);
        return;
      }
      try {
        const profile: any = await api.get('/auth/me');
        setIsAdmin(Boolean(profile && profile.role === 'admin'));
      } catch {
        setIsAdmin(false);
      }
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        setOverrides(loadOverrides());
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const persist = useCallback((next: Record<string, ElementOverride>) => {
    setOverrides(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent('tss_cms_overrides_updated'));
    } catch (err) {
      console.error('Failed to save CMS overrides:', err);
    }
  }, []);

  const saveOverride = useCallback(
    (override: ElementOverride) => {
      const current = loadOverrides();
      persist({ ...current, [override.key]: override });
    },
    [persist]
  );

  const removeOverride = useCallback(
    (key: string) => {
      const current = loadOverrides();
      const next = { ...current };
      delete next[key];
      persist(next);
    },
    [persist]
  );

  const resetPageOverrides = useCallback(
    (pathname: string) => {
      const current = loadOverrides();
      const next: Record<string, ElementOverride> = {};
      for (const [k, v] of Object.entries(current)) {
        if (v.pathname !== pathname) {
          next[k] = v;
        }
      }
      persist(next);
    },
    [persist]
  );

  const resetAllOverrides = useCallback(() => {
    persist({});
  }, [persist]);

  return (
    <AdminEditContext.Provider
      value={{
        isAdmin,
        editModeEnabled,
        setEditModeEnabled,
        overrides,
        saveOverride,
        removeOverride,
        resetPageOverrides,
        resetAllOverrides,
      }}
    >
      {children}
    </AdminEditContext.Provider>
  );
};

export const useAdminEdit = () => {
  const ctx = useContext(AdminEditContext);
  if (!ctx) {
    throw new Error('useAdminEdit must be used within an AdminEditProvider');
  }
  return ctx;
};
