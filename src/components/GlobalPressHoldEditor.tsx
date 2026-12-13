import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Check, Eye, EyeOff, RotateCcw, Save, Settings, Upload, X } from 'lucide-react';
import { isSafeImageUrl, useAdminEdit } from '../context/AdminEditContext';
import type { ElementOverride } from '../context/AdminEditContext';
import { api } from '../lib/api';
import './GlobalPressHoldEditor.css';

const HOLD_DURATION_MS = 550;
const MOVE_CANCEL_PX = 12;

interface EditableTarget {
  mode: 'product' | 'image' | 'text';
  element: HTMLElement;
  key: string;
  productId?: string;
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

  // Ignore clicks inside editor UI or form controls
  if (rawTarget.closest('[data-admin-editor-ui="true"]')) return null;
  if (rawTarget.closest('input, textarea, select')) return null;

  // 1. Check if holding on an inventory product card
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

  // 2. Check if holding on an image (or wrapper containing an image directly)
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

  // 3. Find closest text-bearing element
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
  const location = useLocation();
  const navigate = useNavigate();

  const [holdState, setHoldState] = useState<{
    active: boolean;
    x: number;
    y: number;
    progress: number;
    triggered: boolean;
    label: string;
  }>({
    active: false,
    x: 0,
    y: 0,
    progress: 0,
    triggered: false,
    label: 'HOLDING TO EDIT...',
  });

  const [editingTarget, setEditingTarget] = useState<EditableTarget | null>(null);
  const [textValue, setTextValue] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageAlt, setImageAlt] = useState('');
  const [isHidden, setIsHidden] = useState(false);

  const [productForm, setProductForm] = useState<ProductEditForm | null>(null);
  const [loadingProduct, setLoadingProduct] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const timerRef = useRef<number | null>(null);
  const progressRef = useRef<number | null>(null);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const suppressNextClickRef = useRef(false);

  // Add subtle body class when admin edit mode is active
  useEffect(() => {
    if (isAdmin && editModeEnabled) {
      document.body.classList.add('tss-admin-edit-mode');
    } else {
      document.body.classList.remove('tss-admin-edit-mode');
    }
    return () => document.body.classList.remove('tss-admin-edit-mode');
  }, [isAdmin, editModeEnabled]);

  // Apply saved DOM overrides for the current route safely (no innerHTML)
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
      setEditingTarget(target);

      const existing = overrides[target.key];

      if (target.mode === 'text') {
        setTextValue(existing?.value ?? target.initialText ?? '');
        setIsHidden(Boolean(existing?.hidden ?? target.initialHidden));
      } else if (target.mode === 'image') {
        setImageUrl(existing?.value ?? target.initialSrc ?? '');
        setImageAlt(existing?.alt ?? target.initialAlt ?? '');
        setIsHidden(Boolean(existing?.hidden ?? target.initialHidden));
      } else if (target.mode === 'product' && target.productId) {
        setLoadingProduct(true);
        setProductForm(null);
        try {
          const data: any = await api.get(`/products/${encodeURIComponent(target.productId)}`);
          setProductForm({
            id: data.id || data._id || target.productId,
            title: data.title || '',
            price: data.price || '',
            badge: data.badge || '',
            description: data.description || '',
            stock: String(data.stock ?? 0),
            src: data.src || '',
          });
        } catch (err: any) {
          setErrorMsg(err?.message || 'Could not load product from inventory.');
        } finally {
          setLoadingProduct(false);
        }
      }
    },
    [overrides]
  );

  // Global press-and-hold listener for admins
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
      setHoldState((prev) => (prev.active ? { ...prev, active: false, progress: 0, triggered: false } : prev));
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (editingTarget) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      const target = findEditableTarget(e.target, location.pathname);
      if (!target) return;

      startPosRef.current = { x: e.clientX, y: e.clientY };
      const startTime = Date.now();
      const label =
        target.mode === 'product'
          ? 'HOLDING TO EDIT PRODUCT...'
          : target.mode === 'image'
          ? 'HOLDING TO EDIT PHOTO...'
          : 'HOLDING TO EDIT TEXT...';

      setHoldState({
        active: true,
        x: e.clientX,
        y: e.clientY,
        progress: 0,
        triggered: false,
        label,
      });

      progressRef.current = window.setInterval(() => {
        const pct = Math.min(100, Math.round(((Date.now() - startTime) / HOLD_DURATION_MS) * 100));
        setHoldState((prev) => ({ ...prev, progress: pct }));
      }, 20);

      timerRef.current = window.setTimeout(() => {
        if (progressRef.current) {
          window.clearInterval(progressRef.current);
          progressRef.current = null;
        }
        suppressNextClickRef.current = true;
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
          try {
            navigator.vibrate(45);
          } catch {
            // ignore
          }
        }
        setHoldState((prev) => ({
          ...prev,
          progress: 100,
          triggered: true,
          label: 'OPENING EDITOR...',
        }));

        window.setTimeout(() => {
          setHoldState((prev) => ({ ...prev, active: false, progress: 0, triggered: false }));
          openEditorForTarget(target);
        }, 200);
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

  const handleSaveProduct = async () => {
    if (!productForm) return;
    if (!productForm.title.trim() || !productForm.price.trim()) {
      setErrorMsg('Title and price are required.');
      return;
    }
    if (productForm.src && !isSafeImageUrl(productForm.src)) {
      setErrorMsg('Image URL must start with https://, http://, or /.');
      return;
    }

    setSaving(true);
    setErrorMsg('');
    try {
      await api.put(`/products/${encodeURIComponent(productForm.id)}`, {
        title: productForm.title.trim(),
        price: productForm.price.trim(),
        badge: productForm.badge.trim(),
        description: productForm.description.trim(),
        stock: Math.max(0, parseInt(productForm.stock, 10) || 0),
        src: productForm.src.trim(),
      });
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
      {/* 1. Live Press-and-Hold Progress Ring */}
      {holdState.active && (
        <div
          data-admin-editor-ui="true"
          className="tss-hold-indicator"
          style={{ left: `${holdState.x}px`, top: `${holdState.y}px` }}
        >
          <div className="tss-hold-ring">
            <svg viewBox="0 0 64 64">
              <circle
                cx="32"
                cy="32"
                r="29"
                fill="none"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="3"
              />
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
              {holdState.triggered ? <Check size={20} color="#00ff88" /> : `${holdState.progress}%`}
            </span>
          </div>
          <span className="tss-hold-label">{holdState.label}</span>
        </div>
      )}

      {/* 2. Quick-Edit Modal */}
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
                  {editingTarget.mode === 'product'
                    ? 'INVENTORY PRODUCT'
                    : editingTarget.mode === 'image'
                    ? 'LIVE PHOTO'
                    : 'LIVE TEXT'}
                </span>
                <h3 className="tss-edit-heading">Quick Editor</h3>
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
                  {loadingProduct ? (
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
                {editingTarget.mode !== 'product' ? (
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
                    Open Admin CMS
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
                  disabled={saving || loadingProduct}
                  onClick={
                    editingTarget.mode === 'product'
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
