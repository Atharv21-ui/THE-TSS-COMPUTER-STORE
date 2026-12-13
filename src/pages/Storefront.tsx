import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Flame, ShoppingCart, Sparkles, Tag, Zap } from 'lucide-react';
import AnimatedButton from '../components/AnimatedButton';
import { ExpandableCardGrid } from '../components/ExpandableCard';
import type { ProductCardData } from '../components/ExpandableCard';
import ProductFilterSort from '../components/ProductFilterSort';
import type { FilterOption, SortOption } from '../components/ProductFilterSort';
import StoreInfo from '../components/StoreInfo';
import { TracingBeam } from '../components/ui/tracing-beam';
import { useCart } from '../context/CartContext';
import { useLanguage } from '../context/LanguageContext';
import { useSiteSettings } from '../context/SiteSettingsContext';
import type { HeroDealItem } from '../context/SiteSettingsContext';
import { api } from '../lib/api';
import './Storefront.css';

interface CatalogProduct extends ProductCardData {
  category?: string;
  stock?: number;
}

type HeroSlide =
  | { kind: 'deal'; deal: HeroDealItem }
  | { kind: 'laptop'; laptop: CatalogProduct };

const HERO_ACCENT_PALETTE = ['#00ccff', '#ff3300', '#00ff88', '#ff0055', '#ffaa00'];

function extractSpecChips(specs: unknown): string[] {
  if (Array.isArray(specs)) {
    return specs
      .map((s: any) => (s?.value ? String(s.value) : typeof s === 'string' ? s : ''))
      .filter(Boolean)
      .slice(0, 4);
  }
  if (specs && typeof specs === 'object') {
    return Object.values(specs as Record<string, unknown>)
      .map((v) => String(v))
      .filter(Boolean)
      .slice(0, 4);
  }
  return [];
}

function applyAccentColor(hex: string) {
  document.documentElement.style.setProperty('--accent-color', hex);
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  document.documentElement.style.setProperty('--accent-color-rgb', `${r}, ${g}, ${b}`);
}

export default function Storefront() {
  const { formatPrice, t } = useLanguage();
  const { addToCart } = useCart();
  const { settings, loadingSettings } = useSiteSettings();
  const navigate = useNavigate();

  const [activeDealIndex, setActiveDealIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [filterBy, setFilterBy] = useState<FilterOption>('all');

  const heroImgRef = useRef<HTMLImageElement>(null);
  const dealsRailRef = useRef<HTMLDivElement>(null);
  const catalogRef = useRef<HTMLElement>(null);

  // Dynamic deals from Firestore + real inventory laptops
  const activeDeals = settings.deals.filter((d) => d.active !== false);
  const allInventoryLaptops = products.filter(
    (p) => (p.category || '').toLowerCase() === 'laptops'
  );
  const inStockLaptops = allInventoryLaptops.filter((p) => (p.stock ?? 1) > 0);
  const heroLaptops = inStockLaptops.length > 0 ? inStockLaptops : allInventoryLaptops;

  const heroSlides: HeroSlide[] = [
    ...activeDeals.map((deal): HeroSlide => ({ kind: 'deal', deal })),
    ...heroLaptops.map((laptop): HeroSlide => ({ kind: 'laptop', laptop })),
  ];
  const safeHeroIndex = heroSlides.length > 0 ? activeDealIndex % heroSlides.length : 0;
  const activeSlide = heroSlides[safeHeroIndex];

  // Sync accent color & entrance animation on mount
  useEffect(() => {
    applyAccentColor(HERO_ACCENT_PALETTE[0]);

    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.sf-animate-in',
        { opacity: 0, y: 26 },
        { opacity: 1, y: 0, duration: 0.65, stagger: 0.08, ease: 'power3.out' }
      );
    });

    return () => ctx.revert();
  }, []);

  // Fetch all real products from inventory
  useEffect(() => {
    let active = true;
    const loadAllProducts = async () => {
      try {
        const data = await api.get<CatalogProduct[]>('/products');
        if (active) {
          setProducts(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        console.error('Error loading storefront products:', err);
        if (active) {
          setProducts([]);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    loadAllProducts();
    return () => {
      active = false;
    };
  }, []);

  // Auto-rotate hero deal & laptop cards smoothly like Amazon (every 4.5s)
  useEffect(() => {
    if (isPaused || heroSlides.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveDealIndex((prev) => {
        const next = (prev + 1) % heroSlides.length;
        applyAccentColor(HERO_ACCENT_PALETTE[next % HERO_ACCENT_PALETTE.length]);
        return next;
      });
    }, 4500);
    return () => window.clearInterval(timer);
  }, [isPaused, heroSlides.length]);

  const changeDeal = (index: number) => {
    if (index === safeHeroIndex || heroSlides.length === 0) return;
    const nextHex = HERO_ACCENT_PALETTE[index % HERO_ACCENT_PALETTE.length];

    if (heroImgRef.current) {
      gsap.to(heroImgRef.current, {
        scale: 0.85,
        x: -120,
        opacity: 0,
        duration: 0.28,
        ease: 'power2.in',
        onComplete: () => {
          setActiveDealIndex(index);
          applyAccentColor(nextHex);
          gsap.fromTo(
            heroImgRef.current,
            { scale: 1.1, x: 120, opacity: 0 },
            { scale: 1, x: 0, opacity: 1, duration: 0.45, ease: 'back.out(1.4)' }
          );
        }
      });
    } else {
      setActiveDealIndex(index);
      applyAccentColor(nextHex);
    }
  };

  const handleHeroAddToCart = () => {
    if (!activeSlide || activeSlide.kind !== 'laptop') return;
    const item = {
      id: activeSlide.laptop.id,
      title: activeSlide.laptop.title,
      price: activeSlide.laptop.price,
      src: activeSlide.laptop.src
    };
    addToCart(item);
    navigate('/related-products', { state: { addedProduct: item } });
  };

  const handleHeroBuyNow = () => {
    if (!activeSlide || activeSlide.kind !== 'laptop') return;
    const item = {
      id: activeSlide.laptop.id,
      title: activeSlide.laptop.title,
      price: activeSlide.laptop.price,
      src: activeSlide.laptop.src
    };
    addToCart(item);
    navigate('/checkout');
  };

  const scrollDealsRail = (direction: 'left' | 'right') => {
    if (!dealsRailRef.current) return;
    const amount = direction === 'left' ? -340 : 340;
    dealsRailRef.current.scrollBy({ left: amount, behavior: 'smooth' });
  };

  const jumpToCategory = (catKey: string) => {
    setSelectedCategory(catKey);
    catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const categoryTabs = [
    { key: 'all', label: 'All Products' },
    { key: 'laptops', label: t('nav.laptops') },
    { key: 'desktops', label: t('nav.desktops') },
    { key: 'led-tv', label: t('nav.led_tv') },
    { key: 'printers', label: t('nav.printers') },
    { key: 'accessories', label: t('nav.accessories') },
    { key: 'refurbished', label: t('nav.refurbished') },
    { key: 'services', label: t('nav.services') }
  ];

  const filteredProducts = products
    .filter((p) => {
      if (selectedCategory !== 'all') {
        const cat = (p.category || '').toLowerCase();
        if (cat !== selectedCategory) return false;
      }
      if (filterBy === 'in-stock' && (p.stock ?? 1) <= 0) return false;
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'price-asc') {
        const pA = parseFloat((a.price || '').replace(/[^0-9.]/g, '')) || 0;
        const pB = parseFloat((b.price || '').replace(/[^0-9.]/g, '')) || 0;
        return pA - pB;
      }
      if (sortBy === 'price-desc') {
        const pA = parseFloat((a.price || '').replace(/[^0-9.]/g, '')) || 0;
        const pB = parseFloat((b.price || '').replace(/[^0-9.]/g, '')) || 0;
        return pB - pA;
      }
      if (sortBy === 'name-asc') {
        return (a.title || '').localeCompare(b.title || '');
      }
      return 0;
    });

  const todaysDeals = products.slice(0, 8);

  return (
    <div className="storefront-container">
      {/* 1. AMAZON-STYLE QUICK CATEGORY & DEALS BAR */}
      <nav className="sf-subnav" aria-label="Quick category navigation">
        <div className="sf-subnav-pills">
          <button
            type="button"
            className={`sf-pill ${selectedCategory === 'all' ? 'active' : ''}`}
            onClick={() => jumpToCategory('all')}
          >
            <Flame size={13} />
            Today&apos;s Deals
          </button>
          <Link to="/laptops" className="sf-pill">{t('nav.laptops')}</Link>
          <Link to="/desktops" className="sf-pill">{t('nav.desktops')}</Link>
          <Link to="/led-tv" className="sf-pill">{t('nav.led_tv')}</Link>
          <Link to="/printers" className="sf-pill">{t('nav.printers')}</Link>
          <Link to="/accessories" className="sf-pill">{t('nav.accessories')}</Link>
          <Link to="/refurbished" className="sf-pill">{t('nav.refurbished')}</Link>
          <Link to="/services" className="sf-pill">{t('nav.services')}</Link>
          <Link to="/about" className="sf-pill">{t('nav.about')}</Link>
        </div>

        {settings.showStorePickup && (
          <div className="sf-pickup-chip">
            <span className="sf-pickup-dot" />
            Store Pickup Available
          </div>
        )}
      </nav>

      {/* 2. TOP DEALS HERO CAROUSEL (DYNAMIC DEALS + INVENTORY LAPTOPS) */}
      <section
        className="sf-hero-section sf-animate-in"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <div className="sf-hero-card">
          <div className="sf-hero-glow" />
          <div className="sf-hero-bg-word font-heading">
            {activeSlide?.kind === 'deal' ? 'TSS OFFERS' : 'TSS LAPTOPS'}
          </div>

          {loading && loadingSettings ? (
            <div className="sf-hero-grid" style={{ minHeight: '340px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div className="font-heading tracking-widest text-zinc-500 animate-pulse">
                LOADING STORE DEALS &amp; INVENTORY...
              </div>
            </div>
          ) : activeSlide ? (
            <>
              {heroSlides.length > 1 && (
                <>
                  <button
                    type="button"
                    className="sf-carousel-arrow prev"
                    aria-label="Previous slide"
                    onClick={() =>
                      changeDeal((safeHeroIndex - 1 + heroSlides.length) % heroSlides.length)
                    }
                  >
                    <ChevronLeft size={20} />
                  </button>

                  <button
                    type="button"
                    className="sf-carousel-arrow next"
                    aria-label="Next slide"
                    onClick={() => changeDeal((safeHeroIndex + 1) % heroSlides.length)}
                  >
                    <ChevronRight size={20} />
                  </button>
                </>
              )}

              {activeSlide.kind === 'deal' ? (
                <div
                  key={`hero-deal-${activeSlide.deal.id}`}
                  data-hero-deal-id={activeSlide.deal.id}
                  className={activeSlide.deal.image ? 'sf-hero-grid' : 'sf-hero-grid sf-hero-text-only'}
                >
                  <div className="sf-hero-info" style={!activeSlide.deal.image ? { alignItems: 'center', textAlign: 'center', maxWidth: '820px', margin: '0 auto' } : undefined}>
                    <div className="sf-deal-badges" style={!activeSlide.deal.image ? { justifyContent: 'center' } : undefined}>
                      <span className="sf-deal-tag">
                        <Zap size={11} style={{ display: 'inline', marginRight: '5px', verticalAlign: '-1px' }} />
                        {activeSlide.deal.tag || 'SPECIAL OFFER'}
                      </span>
                      {activeSlide.deal.badge && (
                        <span className="sf-deal-discount">
                          <Tag size={11} style={{ display: 'inline', marginRight: '5px', verticalAlign: '-1px' }} />
                          {activeSlide.deal.badge}
                        </span>
                      )}
                    </div>

                    <h1 className="sf-hero-title font-heading">{activeSlide.deal.title}</h1>
                    {activeSlide.deal.subtitle && (
                      <p className="sf-hero-subtitle" style={!activeSlide.deal.image ? { maxWidth: '680px' } : undefined}>
                        {activeSlide.deal.subtitle}
                      </p>
                    )}

                    {activeSlide.deal.price && (
                      <div className="sf-hero-pricing" style={!activeSlide.deal.image ? { justifyContent: 'center' } : undefined}>
                        <span className="sf-hero-price">{activeSlide.deal.price}</span>
                      </div>
                    )}

                    <div className="sf-hero-actions" style={!activeSlide.deal.image ? { justifyContent: 'center' } : undefined}>
                      <AnimatedButton
                        text={activeSlide.deal.ctaText || 'EXPLORE DEALS'}
                        onClick={() => {
                          const target = activeSlide.deal.ctaLink || '/laptops';
                          if (target.startsWith('http://') || target.startsWith('https://')) {
                            window.open(target, '_blank', 'noopener,noreferrer');
                          } else {
                            navigate(target);
                          }
                        }}
                      />
                    </div>
                  </div>

                  {activeSlide.deal.image && (
                    <div className="sf-hero-visual">
                      <img
                        ref={heroImgRef}
                        src={activeSlide.deal.image}
                        alt={activeSlide.deal.title}
                        className="sf-hero-img"
                      />
                    </div>
                  )}
                </div>
              ) : (
                <div key={`hero-laptop-${activeSlide.laptop.id}`} className="sf-hero-grid" data-product-id={activeSlide.laptop.id}>
                  <div className="sf-hero-info">
                    <div className="sf-deal-badges">
                      <span className="sf-deal-tag">
                        <Zap size={11} style={{ display: 'inline', marginRight: '5px', verticalAlign: '-1px' }} />
                        {activeSlide.laptop.badge || 'IN STOCK LAPTOP'}
                      </span>
                      {typeof activeSlide.laptop.stock === 'number' && (
                        <span className="sf-deal-discount">
                          <Tag size={11} style={{ display: 'inline', marginRight: '5px', verticalAlign: '-1px' }} />
                          {activeSlide.laptop.stock > 0 ? `${activeSlide.laptop.stock} IN STOCK` : 'OUT OF STOCK'}
                        </span>
                      )}
                    </div>

                    <h1 className="sf-hero-title font-heading">{activeSlide.laptop.title}</h1>
                    {activeSlide.laptop.description && (
                      <p className="sf-hero-subtitle">{activeSlide.laptop.description}</p>
                    )}

                    <div className="sf-hero-pricing">
                      <span className="sf-hero-price">{formatPrice(activeSlide.laptop.price)}</span>
                    </div>

                    {extractSpecChips(activeSlide.laptop.specs).length > 0 && (
                      <div className="sf-hero-specs">
                        {extractSpecChips(activeSlide.laptop.specs).map((spec, idx) => (
                          <span key={`${activeSlide.laptop.id}-spec-${idx}`} className="sf-spec-chip">
                            {spec}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="sf-hero-actions">
                      <AnimatedButton text={t('product.add_to_cart')} onClick={handleHeroAddToCart} />
                      <AnimatedButton
                        text="BUY NOW"
                        className="outline-variant"
                        onClick={handleHeroBuyNow}
                      />
                    </div>
                  </div>

                  <div className="sf-hero-visual">
                    <img
                      ref={heroImgRef}
                      src={activeSlide.laptop.src}
                      alt={activeSlide.laptop.title}
                      className="sf-hero-img"
                    />
                  </div>
                </div>
              )}

              {heroSlides.length > 1 && (
                <div className="sf-hero-footer">
                  <div className="sf-hero-thumbs">
                    {heroSlides.slice(0, 5).map((slide, idx) => {
                      const slideId = slide.kind === 'deal' ? slide.deal.id : slide.laptop.id;
                      const slideTitle = slide.kind === 'deal' ? slide.deal.title : slide.laptop.title;
                      const slideImg = slide.kind === 'deal' ? slide.deal.image : slide.laptop.src;
                      return (
                        <button
                          type="button"
                          key={slideId}
                          className={`sf-hero-thumb ${idx === safeHeroIndex ? 'active' : ''}`}
                          onClick={() => changeDeal(idx)}
                        >
                          {slideImg && <img src={slideImg} alt={slideTitle} />}
                          <span className="sf-hero-thumb-label">{slideTitle}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="sf-hero-dots" role="tablist" aria-label="Featured deals and laptops">
                    {heroSlides.map((slide, idx) => {
                      const slideId = slide.kind === 'deal' ? slide.deal.id : slide.laptop.id;
                      const slideTitle = slide.kind === 'deal' ? slide.deal.title : slide.laptop.title;
                      return (
                        <button
                          type="button"
                          key={slideId}
                          role="tab"
                          aria-selected={idx === safeHeroIndex}
                          aria-label={`Show ${slideTitle}`}
                          className={`sf-hero-dot ${idx === safeHeroIndex ? 'active' : ''}`}
                          onClick={() => changeDeal(idx)}
                        />
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="sf-hero-grid" style={{ minHeight: '280px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '16px', textAlign: 'center' }}>
              <h1 className="sf-hero-title font-heading">THE TSS COMPUTER STORE</h1>
              <p className="sf-hero-subtitle">
                No deals or laptops are currently listed in inventory. Browse our available categories below or check back soon.
              </p>
              <button type="button" className="sf-pill active" onClick={() => jumpToCategory('all')}>
                Browse Inventory
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 3. AMAZON-STYLE 4-COLUMN CATEGORY & DEAL BOXES */}
      {settings.showCategoryBoxes && (
      <section className="sf-bento-row sf-animate-in" aria-label="Featured deal categories">
        {/* Box 1: Shop by Category (2x2 Grid) */}
        <div className="sf-amazon-box">
          <h2 className="sf-amazon-box-title font-heading">Shop by Category</h2>
          <div className="sf-quad-grid">
            <Link to="/laptops" className="sf-quad-item">
              <div className="sf-quad-img-wrap">
                <img
                  src="https://images.unsplash.com/photo-1593642632823-8f785ba67e45?auto=format&fit=crop&q=80&w=400"
                  alt={t('nav.laptops')}
                />
              </div>
              <span className="sf-quad-caption">{t('nav.laptops')}</span>
            </Link>
            <Link to="/desktops" className="sf-quad-item">
              <div className="sf-quad-img-wrap">
                <img
                  src="https://images.unsplash.com/photo-1587831990711-23ca6441447b?auto=format&fit=crop&q=80&w=400"
                  alt={t('nav.desktops')}
                />
              </div>
              <span className="sf-quad-caption">{t('nav.desktops')}</span>
            </Link>
            <Link to="/led-tv" className="sf-quad-item">
              <div className="sf-quad-img-wrap">
                <img
                  src="https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?auto=format&fit=crop&q=80&w=400"
                  alt={t('nav.led_tv')}
                />
              </div>
              <span className="sf-quad-caption">{t('nav.led_tv')}</span>
            </Link>
            <Link to="/accessories" className="sf-quad-item">
              <div className="sf-quad-img-wrap">
                <img
                  src="https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&q=80&w=400"
                  alt={t('nav.accessories')}
                />
              </div>
              <span className="sf-quad-caption">{t('nav.accessories')}</span>
            </Link>
          </div>
          <button
            type="button"
            className="sf-box-link"
            onClick={() => jumpToCategory('all')}
          >
            Explore all categories <ChevronRight size={14} />
          </button>
        </div>

        {/* Box 2: Top Deals on Laptops */}
        <div className="sf-amazon-box">
          <h2 className="sf-amazon-box-title font-heading">Top Deals on Laptops</h2>
          <Link to="/laptops" className="sf-single-tile">
            <img
              src="https://images.unsplash.com/photo-1593640408182-31c70c8268f5?auto=format&fit=crop&q=80&w=600"
              alt="Top Deals on Laptops"
            />
          </Link>
          <Link to="/laptops" className="sf-box-link">
            Shop gaming &amp; pro laptops <ChevronRight size={14} />
          </Link>
        </div>

        {/* Box 3: Workstations & Printers */}
        <div className="sf-amazon-box">
          <h2 className="sf-amazon-box-title font-heading">Office &amp; Studio Setup</h2>
          <div className="sf-quad-grid">
            <Link to="/desktops" className="sf-quad-item">
              <div className="sf-quad-img-wrap">
                <img
                  src="https://images.unsplash.com/photo-1593640495253-23196b27a87f?auto=format&fit=crop&q=80&w=400"
                  alt="Custom Desktops"
                />
              </div>
              <span className="sf-quad-caption">Custom Rigs</span>
            </Link>
            <Link to="/printers" className="sf-quad-item">
              <div className="sf-quad-img-wrap">
                <img
                  src="https://images.unsplash.com/photo-1612815154858-60aa4c59eaa6?auto=format&fit=crop&q=80&w=400"
                  alt={t('nav.printers')}
                />
              </div>
              <span className="sf-quad-caption">{t('nav.printers')}</span>
            </Link>
            <Link to="/led-tv" className="sf-quad-item">
              <div className="sf-quad-img-wrap">
                <img
                  src="https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&q=80&w=400"
                  alt="4K Monitors"
                />
              </div>
              <span className="sf-quad-caption">4K Monitors</span>
            </Link>
            <Link to="/accessories" className="sf-quad-item">
              <div className="sf-quad-img-wrap">
                <img
                  src="https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&q=80&w=400"
                  alt="Peripherals"
                />
              </div>
              <span className="sf-quad-caption">Peripherals</span>
            </Link>
          </div>
          <Link to="/desktops" className="sf-box-link">
            Upgrade your workspace <ChevronRight size={14} />
          </Link>
        </div>

        {/* Box 4: Refurbished Best Value */}
        <div className="sf-amazon-box">
          <h2 className="sf-amazon-box-title font-heading">Certified Refurbished</h2>
          <Link to="/refurbished" className="sf-single-tile">
            <img
              src="https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&q=80&w=600"
              alt="Certified Refurbished"
            />
          </Link>
          <Link to="/refurbished" className="sf-box-link">
            See value picks <ChevronRight size={14} />
          </Link>
        </div>
      </section>
      )}

      {/* 4. TODAY'S DEALS HORIZONTAL RAIL */}
      {settings.showTodaysDeals && todaysDeals.length > 0 && (
        <section className="sf-deals-rail-section sf-animate-in">
        <div className="sf-section-header">
          <h2 className="sf-section-heading font-heading">
            Today&apos;s Deals
          </h2>
          <div className="sf-rail-controls">
            <button
              type="button"
              className="sf-rail-btn"
              aria-label="Scroll deals left"
              onClick={() => scrollDealsRail('left')}
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              className="sf-rail-btn"
              aria-label="Scroll deals right"
              onClick={() => scrollDealsRail('right')}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        <div className="sf-deals-rail" ref={dealsRailRef}>
          {todaysDeals.map((item) => (
            <div key={item.id} className="sf-deal-card" data-product-id={item.id}>
              <div className="sf-deal-img-wrap">
                {item.badge && <div className="product-badge">{item.badge}</div>}
                <img src={item.src} alt={item.title} />
              </div>
              <div className="sf-deal-card-body">
                <h3 className="sf-deal-card-title font-heading">{item.title}</h3>
                <div className="sf-deal-card-price-row">
                  <span className="sf-deal-card-price">{formatPrice(item.price)}</span>
                </div>
                <button
                  type="button"
                  className="sf-deal-card-btn"
                  onClick={() => {
                    addToCart({
                      id: item.id,
                      title: item.title,
                      price: item.price,
                      src: item.src
                    });
                    navigate('/related-products', {
                      state: {
                        addedProduct: {
                          id: item.id,
                          title: item.title,
                          price: item.price,
                          src: item.src
                        }
                      }
                    });
                  }}
                >
                  <ShoppingCart size={12} style={{ display: 'inline', marginRight: '6px', verticalAlign: '-2px' }} />
                  {t('product.add_to_cart')}
                </button>
              </div>
            </div>
          ))}
        </div>
        </section>
      )}

      {/* 5. MAIN PRODUCTS CATALOG BELOW DEALS + STORE INFO */}
      <TracingBeam>
        <section className="sf-catalog-section" ref={catalogRef}>
          <div className="sf-section-header">
            <h2 className="sf-section-heading font-heading">
              <Sparkles size={22} className="text-accent" />
              Explore All Products
            </h2>
          </div>

          {/* Category Filter Tabs */}
          <div className="sf-category-tabs" role="tablist" aria-label="Filter products by category">
            {categoryTabs.map((tab) => (
              <button
                type="button"
                key={tab.key}
                role="tab"
                aria-selected={selectedCategory === tab.key}
                className={`sf-pill ${selectedCategory === tab.key ? 'active' : ''}`}
                onClick={() => setSelectedCategory(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="text-center py-20 font-heading tracking-widest text-zinc-600 animate-pulse">
              RETRIEVING CATALOG...
            </div>
          ) : (
            <>
              <ProductFilterSort
                sortBy={sortBy}
                onSortChange={setSortBy}
                filterBy={filterBy}
                onFilterChange={setFilterBy}
                totalResults={filteredProducts.length}
              />
              {filteredProducts.length > 0 ? (
                <ExpandableCardGrid products={filteredProducts} />
              ) : (
                <div
                  style={{
                    textAlign: 'center',
                    padding: '60px 20px',
                    border: '1px solid var(--card-border)',
                    borderRadius: '14px',
                    background: 'var(--card-bg-transparent)'
                  }}
                >
                  <p className="font-heading" style={{ fontSize: '14px', marginBottom: '14px' }}>
                    No products found in this category right now.
                  </p>
                  <button
                    type="button"
                    className="sf-pill active"
                    onClick={() => {
                      setSelectedCategory('all');
                      setFilterBy('all');
                    }}
                  >
                    Show All Products
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        {/* Store Info & Reviews */}
        {settings.showReviews && <StoreInfo />}
      </TracingBeam>
    </div>
  );
}
