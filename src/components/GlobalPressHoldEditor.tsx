import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Check, Eye, EyeOff, RotateCcw, Save, Settings, Upload, X } from 'lucide-react';
import { isSafeImageUrl, useAdminEdit } from '../context/AdminEditContext';
import type { ElementOverride } from '../context/AdminEditContext';
import { useSiteSettings } from '../context/SiteSettingsContext';
import type { HeroDealItem } from '../context/SiteSettingsContext';
import { api } from '../lib/api';
import './GlobalPressHoldEditor.css';

const HOLD_DURATION_MS = 10000; // 10 seconds hold to open quick-edit popup
const MOVE_CANCEL_PX = 16;

interface EditableTarget {
  mode: 'product' | 'hero-deal' | 'image' | 'text';
  element: HTMLElement;
  key: string;
  productId?: string;
  heroDealId?: string;
  initialText?: string;
  initialSrc?: string;
  initialAlt?: string;
  initialHidden?: boolean;
}

interface ProductEditForm {
  id: string;
  title: string;
  price: string;
  badge: string;
  category: string;
  description: string;
  stock: string;
  src: string;
}

function getStableElementPath(el: HTMLElement): string {
  const explicitKey = el.getAttribute('data-edit-key');
  if (explicitKey) return `key:${explicitKey}`;

  const segments: string[] = [];
  let current: HTMLElement | null = el;
  let depth = 0;

  while (current && current.id !== 'root' && current.tagName !== 'BODY' && depth < 12) {
    const tag = current.tagName.toLowerCase();
    if (current.id) {
      segments.unshift(`${tag}#${current.id}`);
      break;
    }
    const parent: HTMLElement | null = current.parentElement;
    if (!parent) break;
    const siblings = Array.from(parent.children).filter(
      (child) => child.tagName === current!.tagName
    );
    const index = siblings.indexOf(current);
    segments.unshift(`${tag}:nth-of-type(${index + 1})`);
    current = parent;
    depth++;
  }

  return segments.join(' > ');
}

function findEditableTarget(rawTarget: EventTarget | null, pathname: string): EditableTarget | null {
  if (!(rawTarget instanceof HTMLElement)) return null;

  if (rawTarget.closest('[data-admin-editor-ui="true"]')) return null;
  if (rawTarget.closest('input, textarea, select')) return null;

  // 1. Check if holding on a Hero Deal banner
  const heroDealEl = rawTarget.closest('[data-hero-deal-id]') as HTMLElement | null;
  if (heroDealEl) {
    const heroDealId = heroDealEl.getAttribute('data-hero-deal-id') || '';
    if (heroDealId) {
      return {
        mode: 'hero-deal',
        element: heroDealEl,
        key: `hero-deal:${heroDealId}`,
        heroDealId,
      };
    }
  }

  // 2. Check if holding on an inventory product card or hero laptop
  const productEl = rawTarget.closest('[data-product-id]') as HTMLElement | null;
  if (productEl) {
    const productId = productEl.getAttribute('data-product-id') || '';
    if (productId) {
      return {
        mode: 'product',
        element: productEl,
        key: `product:${productId}`,
        productId,
      };
    }
  }

  // 3. Check if holding on an image
  let imgEl: HTMLImageElement | null =
    rawTarget.tagName === 'IMG' ? (rawTarget as HTMLImageElement) : null;
  if (!imgEl && rawTarget.children.length === 1 && rawTarget.children[0].tagName === 'IMG') {
    imgEl = rawTarget.children[0] as HTMLImageElement;
  }
  if (imgEl) {
    const selector = getStableElementPath(imgEl);
    return {
      mode: 'image',
      element: imgEl,
      key: `${pathname}::${selector}`,
      initialSrc: imgEl.getAttribute('src') || '',
      initialAlt: imgEl.getAttribute('alt') || '',
      initialHidden: imgEl.style.display === 'none',
    };
  }

  // 4. Find closest text-bearing element
  let el: HTMLElement | null = rawTarget;
  const textTags = new Set([
    'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'P', 'SPAN', 'A', 'BUTTON', 'LI', 'LABEL', 'STRONG', 'DIV'
  ]);

  while (el && el.tagName !== 'BODY' && el.id !== 'root') {
    if (textTags.has(el.tagName)) {
      const directText = Array.from(el.childNodes)
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent || '')
        .join('')
        .trim();

      const fullText = (el.textContent || '').trim();
      if (directText.length > 0 || (el.children.length === 0 && fullText.length > 0)) {
        const selector = getStableElementPath(el);
        return {
          mode: 'text',
          element: el,
          key: `${pathname}::${selector}`,
          initialText: fullText,
          initialHidden: el.style.display === 'none',
        };
      }
    }
    el = el.parentElement;
  }

  return null;
}

export const GlobalPressHoldEditor: React.FC = () => {
  const { isAdmin, editModeEnabled, overrides, saveOverride, removeOverride } = useAdminEdit();
  const { settings, refreshSettings } = useSiteSettings();
  const location = useLocation();
  const navigate = useNavigate();

  const [holdState, setHoldState] = useState<{
    active: boolean;
    x: number;
    y: number;
    progress: number;
    secondsLeft: number;
    triggered: boolean;
    label: string;
  }>({
    active: false,
    x: 0,
    y: 0,
    progress: 0,
    secondsLeft: 10,
    triggered: false,
    label: 'HOLD 10s TO EDIT...',
  });

  const [editingTarget, setEditingTarget] = useState<EditableTarget | null>(null);
  const [textValue, setTextValue] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageAlt, setImageAlt] = useState('');
  const [isHidden, setIsHidden] = useState(false);

  const [productForm, setProductForm] = useState<ProductEditForm | null>(null);
  const [productImageFile, setProductImageFile] = useState<File | null>(null);
  const [heroDealForm, setHeroDealForm] = useState<HeroDealItem | null>(null);
  const [uploadingDealPhoto, setUploadingDealPhoto] = useState(false);

  const [loadingItem, setLoadingItem] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const timerRef = useRef<number | null>(null);
  const progressRef = useRef<number | null>(null);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const suppressNextClickRef = useRef(false);

  useEffect(() => {
    if (isAdmin && editModeEnabled) {
      document.body.classList.add('tss-admin-edit-mode');
    } else {
      document.body.classList.remove('tss-admin-edit-mode');
    }
    return () => document.body.classList.remove('tss-admin-edit-mode');
  }, [isAdmin, editModeEnabled]);

  const applyOverridesForRoute = useCallback(() => {
    const pathname = location.pathname;
    const entries = Object.values(overrides).filter((o) => o.pathname === pathname);
    if (entries.length === 0) return;

    for (const item of entries) {
      const selector = item.key.slice(`${pathname}::`.length);
      if (!selector) continue;

      let el: HTMLElement | null = null;
      try {
        if (selector.startsWith('key:')) {
          const editKey = selector.slice(4);
          el = document.querySelector(`[data-edit-key="${CSS.escape(editKey)}"]`);
        } else {
          el = document.querySelector(`#root ${selector}`);
        }
      } catch {
        continue;
      }

      if (!el) continue;

      if (item.type === 'text' && typeof item.value === 'string') {
        if (!el.dataset.tssOrigText) {
          el.dataset.tssOrigText = el.textContent || '';
        }
        if (el.textContent !== item.value) {
          el.textContent = item.value;
        }
      } else if (item.type === 'image' && el.tagName === 'IMG') {
        if (!el.dataset.tssOrigSrc) {
          el.dataset.tssOrigSrc = el.getAttribute('src') || '';
        }
        if (item.value && isSafeImageUrl(item.value) && el.getAttribute('src') !== item.value) {
          el.setAttribute('src', item.value);
        }
        if (typeof item.alt === 'string' && el.getAttribute('alt') !== item.alt) {
          el.setAttribute('alt', item.alt);
        }
      }

      if (item.hidden) {
        el.style.display = 'none';
      } else if (el.style.display === 'none') {
        el.style.display = '';
      }
    }
  }, [location.pathname, overrides]);

  useEffect(() => {
    applyOverridesForRoute();
    const t1 = window.setTimeout(applyOverridesForRoute, 250);
    const t2 = window.setTimeout(applyOverridesForRoute, 900);

    const rootEl = document.getElementById('root');
    if (!rootEl) {
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }

    const observer = new MutationObserver(() => {
      applyOverridesForRoute();
    });
    observer.observe(rootEl, { childList: true, subtree: true });

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      observer.disconnect();
    };
  }, [applyOverridesForRoute]);

  const openEditorForTarget = useCallback(
    async (target: EditableTarget) => {
      setErrorMsg('');
      setProductImageFile(null);
      setEditingTarget(target);

      const existing = overrides[target.key];

      if (target.mode === 'text') {
        setTextValue(existing?.value ?? target.initialText ?? '');
        setIsHidden(Boolean(existing?.hidden ?? target.initialHidden));
      } else if (target.mode === 'image') {
        setImageUrl(existing?.value ?? target.initialSrc ?? '');
        setImageAlt(existing?.alt ?? target.initialAlt ?? '');
        setIsHidden(Boolean(existing?.hidden ?? target.initialHidden));
      } else if (target.mode === 'hero-deal' && target.heroDealId) {
        const found = settings.deals.find((d) => d.id === target.heroDealId);
        if (found) {
          setHeroDealForm({ ...found });
        } else {
          setErrorMsg('Could not find this hero deal in site settings.');
        }
      } else if (target.mode === 'product' && target.productId) {
        setLoadingItem(true);
        setProductForm(null);
        try {
          const data: any = await api.get(`/products/${encodeURIComponent(target.productId)}`);
          setProductForm({
            id: data.id || data._id || target.productId,
            title: data.title || '',
            price: data.price || '',
            badge: data.badge || '',
            category: (data.category || 'laptops').toLowerCase(),
            description: data.description || '',
            stock: String(data.stock ?? 0),
            src: data.src || '',
          });
        } catch (err: any) {
          setErrorMsg(err?.message || 'Could not load product from inventory.');
        } finally {
          setLoadingItem(false);
        }
      }
    },
    [overrides, settings.deals]
  );

  // Global 10-second tap-and-hold listener for admins
  useEffect(() => {
    if (!isAdmin || !editModeEnabled) return;

    const clearTimers = () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (progressRef.current) {
        window.clearInterval(progressRef.current);
        progressRef.current = null;
      }
      startPosRef.current = null;
      setHoldState((prev) =>
        prev.active ? { ...prev, active: false, progress: 0, secondsLeft: 10, triggered: false } : prev
      );
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (editingTarget) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      const target = findEditableTarget(e.target, location.pathname);
      if (!target) return;

      startPosRef.current = { x: e.clientX, y: e.clientY };
      const startTime = Date.now();
      const targetName =
        target.mode === 'hero-deal'
          ? 'HERO DEAL'
          : target.mode === 'product'
          ? 'PRODUCT'
          : target.mode === 'image'
          ? 'PHOTO'
          : 'TEXT';

      setHoldState({
        active: true,
        x: e.clientX,
        y: e.clientY,
        progress: 0,
        secondsLeft: Math.ceil(HOLD_DURATION_MS / 1000),
        triggered: false,
        label: `HOLD TO EDIT ${targetName} (10s)`,
      });

      progressRef.current = window.setInterval(() => {
        const elapsed = Date.now() - startTime;
        const pct = Math.min(100, Math.round((elapsed / HOLD_DURATION_MS) * 100));
        const secs = Math.max(0, Math.ceil((HOLD_DURATION_MS - elapsed) / 1000));
        setHoldState((prev) => ({
          ...prev,
          progress: pct,
          secondsLeft: secs,
          label: secs > 0 ? `HOLD TO EDIT ${targetName} (${secs}s)` : `OPENING ${targetName} EDITOR...`,
        }));
      }, 60);

      timerRef.current = window.setTimeout(() => {
        if (progressRef.current) {
          window.clearInterval(progressRef.current);
          progressRef.current = null;
        }
        suppressNextClickRef.current = true;
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
          try {
            navigator.vibrate(60);
          } catch {
            // ignore
          }
        }
        setHoldState((prev) => ({
          ...prev,
          progress: 100,
          secondsLeft: 0,
          triggered: true,
          label: `OPENING ${targetName} POPUP...`,
        }));

        window.setTimeout(() => {
          setHoldState((prev) => ({ ...prev, active: false, progress: 0, triggered: false }));
          openEditorForTarget(target);
        }, 220);
      }, HOLD_DURATION_MS);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!startPosRef.current) return;
      const dx = Math.abs(e.clientX - startPosRef.current.x);
      const dy = Math.abs(e.clientY - startPosRef.current.y);
      if (dx > MOVE_CANCEL_PX || dy > MOVE_CANCEL_PX) {
        clearTimers();
      }
    };

    const handleClickCapture = (e: MouseEvent) => {
      if (suppressNextClickRef.current) {
        suppressNextClickRef.current = false;
        e.preventDefault();
        e.stopPropagation();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('pointermove', handlePointerMove, true);
    document.addEventListener('pointerup', clearTimers, true);
    document.addEventListener('pointercancel', clearTimers, true);
    document.addEventListener('click', handleClickCapture, true);

    return () => {
      clearTimers();
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('pointermove', handlePointerMove, true);
      document.removeEventListener('pointerup', clearTimers, true);
      document.removeEventListener('pointercancel', clearTimers, true);
      document.removeEventListener('click', handleClickCapture, true);
    };
  }, [isAdmin, editModeEnabled, editingTarget, location.pathname, openEditorForTarget]);

  const handleSaveText = () => {
    if (!editingTarget) return;
    const existing = overrides[editingTarget.key];
    const orig = existing?.originalValue ?? editingTarget.element.dataset.tssOrigText ?? editingTarget.initialText ?? '';

    const override: ElementOverride = {
      key: editingTarget.key,
      pathname: location.pathname,
      type: 'text',
      value: textValue,
      hidden: isHidden,
      originalValue: orig,
      updatedAt: new Date().toISOString(),
    };

    editingTarget.element.dataset.tssOrigText = orig;
    editingTarget.element.textContent = textValue;
    editingTarget.element.style.display = isHidden ? 'none' : '';
    saveOverride(override);
    setEditingTarget(null);
  };

  const handleSaveImage = () => {
    if (!editingTarget) return;
    if (!isHidden && !isSafeImageUrl(imageUrl)) {
      setErrorMsg('Please provide a valid image URL (https://, http://, /, or uploaded image).');
      return;
    }

    const existing = overrides[editingTarget.key];
    const origSrc = existing?.originalValue ?? editingTarget.element.dataset.tssOrigSrc ?? editingTarget.initialSrc ?? '';
    const origAlt = existing?.originalAlt ?? editingTarget.initialAlt ?? '';

    const override: ElementOverride = {
      key: editingTarget.key,
      pathname: location.pathname,
      type: 'image',
      value: imageUrl.trim(),
      alt: imageAlt,
      hidden: isHidden,
      originalValue: origSrc,
      originalAlt: origAlt,
      updatedAt: new Date().toISOString(),
    };

    editingTarget.element.dataset.tssOrigSrc = origSrc;
    if (isSafeImageUrl(imageUrl)) {
      editingTarget.element.setAttribute('src', imageUrl.trim());
    }
    editingTarget.element.setAttribute('alt', imageAlt);
    editingTarget.element.style.display = isHidden ? 'none' : '';
    saveOverride(override);
    setEditingTarget(null);
  };

  const handleResetElement = () => {
    if (!editingTarget) return;
    const existing = overrides[editingTarget.key];

    if (editingTarget.mode === 'text') {
      const orig = existing?.originalValue ?? editingTarget.element.dataset.tssOrigText;
      if (typeof orig === 'string') {
        editingTarget.element.textContent = orig;
      }
      editingTarget.element.style.display = '';
    } else if (editingTarget.mode === 'image') {
      const origSrc = existing?.originalValue ?? editingTarget.element.dataset.tssOrigSrc;
      if (origSrc && isSafeImageUrl(origSrc)) {
        editingTarget.element.setAttribute('src', origSrc);
      }
      if (existing?.originalAlt !== undefined) {
        editingTarget.element.setAttribute('alt', existing.originalAlt);
      }
      editingTarget.element.style.display = '';
    }

    removeOverride(editingTarget.key);
    setEditingTarget(null);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Only image files are allowed.');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setErrorMsg('Please choose an image smaller than 3MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result);
        setErrorMsg('');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUploadHeroDealPhoto = async (file: File) => {
    try {
      setUploadingDealPhoto(true);
      const fd = new FormData();
      fd.append('image', file);
      const res: any = await api.post('/settings/upload-deal-image', fd);
      if (res?.url && heroDealForm) {
        setHeroDealForm({ ...heroDealForm, image: res.url });
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to upload deal image.');
    } finally {
      setUploadingDealPhoto(false);
    }
  };

  const handleSaveHeroDeal = async () => {
    if (!heroDealForm) return;
    if (!heroDealForm.title.trim()) {
      setErrorMsg('Deal headline is required.');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      const updatedDeals = settings.deals.map((d) =>
        d.id === heroDealForm.id ? heroDealForm : d
      );
      await api.put('/settings', { deals: updatedDeals });
      await refreshSettings();
      setEditingTarget(null);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to update hero deal.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveProduct = async () => {
    if (!productForm) return;
    if (!productForm.title.trim() || !productForm.price.trim()) {
      setErrorMsg('Title and price are required.');
      return;
    }
    if (!productImageFile && productForm.src && !isSafeImageUrl(productForm.src)) {
      setErrorMsg('Image URL must start with https://, http://, or /.');
      return;
    }

    setSaving(true);
    setErrorMsg('');
    try {
      let payload: FormData | Record<string, any>;
      if (productImageFile) {
        const fd = new FormData();
        fd.append('title', productForm.title.trim());
        fd.append('price', productForm.price.trim());
        fd.append('badge', productForm.badge.trim());
        fd.append('category', productForm.category);
        fd.append('description', productForm.description.trim());
        fd.append('stock', String(Math.max(0, parseInt(productForm.stock, 10) || 0)));
        fd.append('image', productImageFile);
        payload = fd;
      } else {
        payload = {
          title: productForm.title.trim(),
          price: productForm.price.trim(),
          badge: productForm.badge.trim(),
          category: productForm.category,
          description: productForm.description.trim(),
          stock: Math.max(0, parseInt(productForm.stock, 10) || 0),
          src: productForm.src.trim(),
        };
      }

      await api.put(`/products/${encodeURIComponent(productForm.id)}`, payload);
      setEditingTarget(null);
      window.location.reload();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to update product.');
    } finally {
      setSaving(false);
    }
  };

  if (!isAdmin) return null;

  const circumference = 2 * Math.PI * 29;
  const strokeOffset = circumference - (holdState.progress / 100) * circumference;

  return (
    <>
      {/* 1. Live 10-Second Press-and-Hold Countdown Ring */}
      {holdState.active && (
        <div
          data-admin-editor-ui="true"
          className="tss-hold-indicator"
          style={{ left: `${holdState.x}px`, top: `${holdState.y}px` }}
        >
          <div className="tss-hold-ring">
            <svg viewBox="0 0 64 64">
              <circle cx="32" cy="32" r="29" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="3" />
              <circle
                cx="32"
                cy="32"
                r="29"
                fill="none"
                stroke={holdState.triggered ? '#00ff88' : 'var(--accent-color, #00ccff)'}
                strokeWidth="3"
                strokeDasharray={circumference}
                strokeDashoffset={strokeOffset}
                strokeLinecap="round"
              />
            </svg>
            <span className="tss-hold-pct">
              {holdState.triggered ? <Check size={20} color="#00ff88" /> : `${holdState.secondsLeft}s`}
            </span>
          </div>
          <span className="tss-hold-label">{holdState.label}</span>
        </div>
      )}

      {/* 2. Quick-Edit Popup Modal */}
      {editingTarget && (
        <div
          data-admin-editor-ui="true"
          className="tss-edit-overlay"
          onClick={() => setEditingTarget(null)}
        >
          <div className="tss-edit-modal" onClick={(e) => e.stopPropagation()}>
            <div className="tss-edit-header">
              <div className="tss-edit-title-wrap">
                <span className="tss-edit-badge">
                  {editingTarget.mode === 'hero-deal'
                    ? 'HERO DEAL'
                    : editingTarget.mode === 'product'
                    ? 'INVENTORY PRODUCT'
                    : editingTarget.mode === 'image'
                    ? 'LIVE PHOTO'
                    : 'LIVE TEXT'}
                </span>
                <h3 className="tss-edit-heading">Quick Popup Editor</h3>
              </div>
              <button
                type="button"
                className="tss-edit-close"
                onClick={() => setEditingTarget(null)}
                aria-label="Close editor"
              >
                <X size={16} />
              </button>
            </div>

            <div className="tss-edit-body">
              {errorMsg && <div className="tss-edit-error">{errorMsg}</div>}

              {/* HERO DEAL QUICK EDITOR */}
              {editingTarget.mode === 'hero-deal' && heroDealForm && (
                <>
                  {heroDealForm.image && isSafeImageUrl(heroDealForm.image) && (
                    <div className="tss-edit-preview">
                      <img src={heroDealForm.image} alt={heroDealForm.title} />
                    </div>
                  )}
                  <div className="tss-edit-row-2">
                    <div className="tss-edit-field">
                      <label>Offer Tag</label>
                      <input
                        type="text"
                        className="tss-edit-input"
                        value={heroDealForm.tag}
                        onChange={(e) => setHeroDealForm({ ...heroDealForm, tag: e.target.value })}
                      />
                    </div>
                    <div className="tss-edit-field">
                      <label>Discount Badge</label>
                      <input
                        type="text"
                        className="tss-edit-input"
                        value={heroDealForm.badge || ''}
                        onChange={(e) => setHeroDealForm({ ...heroDealForm, badge: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="tss-edit-field">
                    <label>Deal Headline</label>
                    <input
                      type="text"
                      className="tss-edit-input"
                      value={heroDealForm.title}
                      onChange={(e) => setHeroDealForm({ ...heroDealForm, title: e.target.value })}
                    />
                  </div>
                  <div className="tss-edit-field">
                    <label>Deal Subtitle</label>
                    <textarea
                      rows={3}
                      className="tss-edit-textarea"
                      value={heroDealForm.subtitle}
                      onChange={(e) => setHeroDealForm({ ...heroDealForm, subtitle: e.target.value })}
                    />
                  </div>
                  <div className="tss-edit-row-2">
                    <div className="tss-edit-field">
                      <label>Price / Highlight</label>
                      <input
                        type="text"
                        className="tss-edit-input"
                        value={heroDealForm.price || ''}
                        onChange={(e) => setHeroDealForm({ ...heroDealForm, price: e.target.value })}
                      />
                    </div>
                    <div className="tss-edit-field">
                      <label>Button Text</label>
                      <input
                        type="text"
                        className="tss-edit-input"
                        value={heroDealForm.ctaText || ''}
                        onChange={(e) => setHeroDealForm({ ...heroDealForm, ctaText: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="tss-edit-field">
                    <label>Optional Banner Image URL (leave blank for text-only deal)</label>
                    <input
                      type="text"
                      className="tss-edit-input"
                      value={heroDealForm.image || ''}
                      onChange={(e) => setHeroDealForm({ ...heroDealForm, image: e.target.value })}
                      placeholder="https://... or leave blank"
                    />
                  </div>
                  <div className="tss-edit-btn-group">
                    <label className="tss-edit-btn" style={{ cursor: 'pointer' }}>
                      <Upload size={13} />
                      {uploadingDealPhoto ? 'Uploading...' : 'Upload Deal Image'}
                      <input
                        type="file"
                        accept="image/*"
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleUploadHeroDealPhoto(file);
                        }}
                      />
                    </label>
                    {heroDealForm.image && (
                      <button
                        type="button"
                        className="tss-edit-btn danger"
                        onClick={() => setHeroDealForm({ ...heroDealForm, image: '' })}
                      >
                        Use Text Only
                      </button>
                    )}
                  </div>
                </>
              )}

              {/* TEXT EDITOR */}
              {editingTarget.mode === 'text' && (
                <>
                  <div className="tss-edit-field">
                    <label htmlFor="tss-live-text-input">Text Content</label>
                    <textarea
                      id="tss-live-text-input"
                      className="tss-edit-textarea"
                      rows={4}
                      value={textValue}
                      onChange={(e) => setTextValue(e.target.value)}
                    />
                  </div>
                  <div className="tss-edit-btn-group">
                    <button
                      type="button"
                      className="tss-edit-btn"
                      onClick={() => setIsHidden((prev) => !prev)}
                    >
                      {isHidden ? <Eye size={13} /> : <EyeOff size={13} />}
                      {isHidden ? 'Restore Visibility' : 'Hide Element'}
                    </button>
                  </div>
                </>
              )}

              {/* IMAGE EDITOR */}
              {editingTarget.mode === 'image' && (
                <>
                  {imageUrl && isSafeImageUrl(imageUrl) && (
                    <div className="tss-edit-preview">
                      <img src={imageUrl} alt={imageAlt || 'Preview'} />
                    </div>
                  )}
                  <div className="tss-edit-field">
                    <label htmlFor="tss-live-img-url">Image URL</label>
                    <input
                      id="tss-live-img-url"
                      type="text"
                      className="tss-edit-input"
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="https://..."
                    />
                  </div>
                  <div className="tss-edit-field">
                    <label htmlFor="tss-live-img-alt">Alt Description</label>
                    <input
                      id="tss-live-img-alt"
                      type="text"
                      className="tss-edit-input"
                      value={imageAlt}
                      onChange={(e) => setImageAlt(e.target.value)}
                    />
                  </div>
                  <div className="tss-edit-btn-group">
                    <label className="tss-edit-btn" style={{ cursor: 'pointer' }}>
                      <Upload size={13} />
                      Upload Photo
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleFileUpload}
                        style={{ display: 'none' }}
                      />
                    </label>
                    <button
                      type="button"
                      className="tss-edit-btn"
                      onClick={() => setIsHidden((prev) => !prev)}
                    >
                      {isHidden ? <Eye size={13} /> : <EyeOff size={13} />}
                      {isHidden ? 'Restore Photo' : 'Hide Photo'}
                    </button>
                  </div>
                </>
              )}

              {/* PRODUCT EDITOR */}
              {editingTarget.mode === 'product' && (
                <>
                  {loadingItem ? (
                    <div className="font-heading text-xs tracking-widest text-center py-8 opacity-70">
                      LOADING INVENTORY ITEM...
                    </div>
                  ) : productForm ? (
                    <>
                      {productForm.src && isSafeImageUrl(productForm.src) && (
                        <div className="tss-edit-preview">
                          <img src={productForm.src} alt={productForm.title} />
                        </div>
                      )}
                      <div className="tss-edit-field">
                        <label htmlFor="tss-prod-title">Product Title</label>
                        <input
                          id="tss-prod-title"
                          type="text"
                          className="tss-edit-input"
                          value={productForm.title}
                          onChange={(e) =>
                            setProductForm({ ...productForm, title: e.target.value })
                          }
                        />
                      </div>
                      <div className="tss-edit-row-2">
                        <div className="tss-edit-field">
                          <label htmlFor="tss-prod-price">Price</label>
                          <input
                            id="tss-prod-price"
                            type="text"
                            className="tss-edit-input"
                            value={productForm.price}
                            onChange={(e) =>
                              setProductForm({ ...productForm, price: e.target.value })
                            }
                          />
                        </div>
                        <div className="tss-edit-field">
                          <label htmlFor="tss-prod-stock">Stock</label>
                          <input
                            id="tss-prod-stock"
                            type="number"
                            min={0}
                            className="tss-edit-input"
                            value={productForm.stock}
                            onChange={(e) =>
                              setProductForm({ ...productForm, stock: e.target.value })
                            }
                          />
                        </div>
                      </div>
                      <div className="tss-edit-row-2">
                        <div className="tss-edit-field">
                          <label htmlFor="tss-prod-badge">Badge</label>
                          <input
                            id="tss-prod-badge"
                            type="text"
                            className="tss-edit-input"
                            value={productForm.badge}
                            onChange={(e) =>
                              setProductForm({ ...productForm, badge: e.target.value })
                            }
                          />
                        </div>
                        <div className="tss-edit-field">
                          <label htmlFor="tss-prod-cat">Category</label>
                          <select
                            id="tss-prod-cat"
                            className="tss-edit-input"
                            value={productForm.category}
                            onChange={(e) =>
                              setProductForm({ ...productForm, category: e.target.value })
                            }
                          >
                            <option value="laptops">Laptops</option>
                            <option value="desktops">Desktops</option>
                            <option value="printers">Printers</option>
                            <option value="led-tv">LED TV</option>
                            <option value="accessories">Accessories</option>
                            <option value="refurbished">Refurbished</option>
                            <option value="services">Services</option>
                          </select>
                        </div>
                      </div>
                      <div className="tss-edit-field">
                        <label htmlFor="tss-prod-src">Image URL</label>
                        <input
                          id="tss-prod-src"
                          type="text"
                          className="tss-edit-input"
                          value={productForm.src}
                          onChange={(e) =>
                            setProductForm({ ...productForm, src: e.target.value })
                          }
                        />
                      </div>
                      <div className="tss-edit-btn-group">
                        <label className="tss-edit-btn" style={{ cursor: 'pointer' }}>
                          <Upload size={13} />
                          {productImageFile ? productImageFile.name : 'Upload New Photo'}
                          <input
                            type="file"
                            accept="image/*"
                            style={{ display: 'none' }}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) setProductImageFile(file);
                            }}
                          />
                        </label>
                      </div>
                      <div className="tss-edit-field">
                        <label htmlFor="tss-prod-desc">Description</label>
                        <textarea
                          id="tss-prod-desc"
                          className="tss-edit-textarea"
                          rows={3}
                          value={productForm.description}
                          onChange={(e) =>
                            setProductForm({ ...productForm, description: e.target.value })
                          }
                        />
                      </div>
                    </>
                  ) : null}
                </>
              )}
            </div>

            <div className="tss-edit-footer">
              <div className="tss-edit-btn-group">
                {editingTarget.mode === 'text' || editingTarget.mode === 'image' ? (
                  <button type="button" className="tss-edit-btn danger" onClick={handleResetElement}>
                    <RotateCcw size={13} />
                    Reset Default
                  </button>
                ) : (
                  <button
                    type="button"
                    className="tss-edit-btn"
                    onClick={() => {
                      setEditingTarget(null);
                      navigate('/admin');
                    }}
                  >
                    <Settings size={13} />
                    Open Admin Panel
                  </button>
                )}
              </div>

              <div className="tss-edit-btn-group">
                <button
                  type="button"
                  className="tss-edit-btn"
                  onClick={() => setEditingTarget(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="tss-edit-btn primary"
                  disabled={saving || loadingItem || uploadingDealPhoto}
                  onClick={
                    editingTarget.mode === 'hero-deal'
                      ? handleSaveHeroDeal
                      : editingTarget.mode === 'product'
                      ? handleSaveProduct
                      : editingTarget.mode === 'image'
                      ? handleSaveImage
                      : handleSaveText
                  }
                >
                  <Save size={13} />
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default GlobalPressHoldEditor;
