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
import { api } from '../lib/api';
import heroLaptopOne from '../assets/png/hero_laptop_one.png';
import heroLaptopTwo from '../assets/png/hero_laptop_two.png';
import heroKeyboard from '../assets/png/hero_keyboard.png';
import './Storefront.css';

interface HeroDeal {
  id: string;
  tag: string;
  discount: string;
  name: string;
  subtitle: string;
  hex: string;
  price: string;
  originalPrice: string;
  image: string;
  category: string;
  specs: string[];
}

interface CatalogProduct extends ProductCardData {
  category?: string;
  stock?: number;
}

const HERO_DEALS: HeroDeal[] = [
  {
    id: 'laptop-1',
    tag: "TODAY'S TOP DEAL",
    discount: 'SAVE 18%',
    name: 'TSS Blade X1 Gaming Laptop',
    subtitle: 'Intel Core i9 14th Gen with RTX 4090 16GB and 16" 240Hz QHD+ OLED display for uncompromised gaming & rendering.',
    hex: '#00ccff',
    price: '₹1,49,999',
    originalPrice: '₹1,82,999',
    image: heroLaptopOne,
    category: 'laptops',
    specs: ['Core i9 14th Gen', 'RTX 4090 16GB', '16" 240Hz OLED', 'Vapor Cooling']
  },
  {
    id: 'laptop-2',
    tag: 'FLASH OFFER',
    discount: 'SAVE 15%',
    name: 'TSS Studio Pro Workstation',
    subtitle: 'Titanium creator workstation engineered for 4K video editing, 3D workflows, and color-critical studio performance.',
    hex: '#ff3300',
    price: '₹1,29,999',
    originalPrice: '₹1,52,999',
    image: heroLaptopTwo,
    category: 'laptops',
    specs: ['Core i7 14th Gen', 'RTX 4080 12GB', '15.6" 4K OLED', 'Liquid Metal']
  },
  {
    id: 'keyboard-1',
    tag: 'LIMITED TIME DEAL',
    discount: 'SAVE 25%',
    name: 'TSS Quantum Mech RGB Keyboard',
    subtitle: 'Aircraft-grade aluminum mechanical keyboard with hot-swappable tactile switches and ultra-low latency wireless.',
    hex: '#00ff88',
    price: '₹8,999',
    originalPrice: '₹11,999',
    image: heroKeyboard,
    category: 'accessories',
    specs: ['Hot-Swappable', 'Per-Key RGB', 'Low-Latency Wireless', 'Aluminum Body']
  }
];

const FALLBACK_PRODUCTS: CatalogProduct[] = [
  {
    id: 'fallback-blade-x1',
    title: 'TSS BLADE X1',
    price: '₹1,49,999',
    src: 'https://images.unsplash.com/photo-1593640408182-31c70c8268f5?auto=format&fit=crop&q=80&w=600',
    badge: 'DEAL • GAMING',
    description: 'The ultimate portable gaming powerhouse.',
    category: 'laptops',
    stock: 15,
    specs: [
      { label: 'Processor', value: 'Intel Core i9-13900H' },
      { label: 'Graphics', value: 'NVIDIA RTX 4080 (150W)' },
      { label: 'Display', value: '16" QHD+ 240Hz OLED' },
      { label: 'Memory', value: '32GB DDR5 5600MHz' }
    ]
  },
  {
    id: 'fallback-studio-pro',
    title: 'TSS STUDIO PRO',
    price: '₹1,29,999',
    src: 'https://images.unsplash.com/photo-1611186871348-b1ce696e52c9?auto=format&fit=crop&q=80&w=600',
    badge: 'CREATORS',
    description: 'Color accuracy and unmatched rendering speeds.',
    category: 'laptops',
    stock: 12,
    specs: [
      { label: 'Processor', value: 'Intel Core i7-13700H' },
      { label: 'Graphics', value: 'NVIDIA RTX 4070 Studio' },
      { label: 'Display', value: '16" 4K Mini-LED' },
      { label: 'Memory', value: '64GB DDR5' }
    ]
  },
  {
    id: 'fallback-monolith',
    title: 'TSS MONOLITH DESKTOP',
    price: '₹1,89,999',
    src: 'https://images.unsplash.com/photo-1587831990711-23ca6441447b?auto=format&fit=crop&q=80&w=600',
    badge: 'TOP DEAL',
    description: 'The pinnacle of custom desktop computing.',
    category: 'desktops',
    stock: 6,
    specs: [
      { label: 'Processor', value: 'Intel Core i9-14900K' },
      { label: 'Graphics', value: 'NVIDIA RTX 4090 24GB' },
      { label: 'Memory', value: '64GB DDR5 6000MHz' },
      { label: 'Cooling', value: '360mm Liquid Cooling' }
    ]
  },
  {
    id: 'fallback-led-tv',
    title: 'TSS VISION 4K MONITOR',
    price: '₹34,999',
    src: 'https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?auto=format&fit=crop&q=80&w=600',
    badge: 'BESTSELLER',
    description: 'Ultra-crisp 4K HDR LED display for work & entertainment.',
    category: 'led-tv',
    stock: 18,
    specs: [
      { label: 'Resolution', value: '3840 x 2160 4K UHD' },
      { label: 'Refresh Rate', value: '144Hz Adaptive Sync' },
      { label: 'Panel', value: 'IPS HDR10' }
    ]
  },
  {
    id: 'fallback-accessories',
    title: 'TSS QUANTUM MECH KEYBOARD',
    price: '₹8,999',
    src: heroKeyboard,
    badge: 'FLASH DEAL',
    description: 'Precision mechanical peripherals built for speed.',
    category: 'accessories',
    stock: 25,
    specs: [
      { label: 'Switches', value: 'Hot-Swappable Tactile' },
      { label: 'Connectivity', value: 'Tri-Mode Wireless + USB-C' },
      { label: 'Chassis', value: 'CNC Aluminum' }
    ]
  },
  {
    id: 'fallback-refurbished',
    title: 'TSS CERTIFIED REFURBISHED PRO',
    price: '₹42,999',
    src: 'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&q=80&w=600',
    badge: 'VALUE PICK',
    description: 'Multi-point inspected business laptops with TSS warranty.',
    category: 'refurbished',
    stock: 10,
    specs: [
      { label: 'Condition', value: 'Grade A+ Certified' },
      { label: 'Warranty', value: 'TSS Store Warranty' },
      { label: 'Storage', value: '512GB NVMe SSD' }
    ]
  },
  {
    id: 'fallback-service-amc',
    title: 'TSS REPAIR & ANNUAL MAINTENANCE (AMC)',
    price: '₹4,999',
    src: 'https://images.unsplash.com/photo-1588702547919-26089e690ecc?auto=format&fit=crop&q=80&w=600',
    badge: 'SERVICES',
    description: 'Certified laptop/desktop repair, custom PC assembly, and yearly AMC coverage.',
    category: 'services',
    stock: 99,
    specs: [
      { label: 'Coverage', value: 'Laptops, Desktops, Printers & Networks' },
      { label: 'Support', value: 'Onsite & In-Store Diagnostics' },
      { label: 'Helpline', value: '+91 94541-84285' }
    ]
  }
];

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

  const activeDeal = HERO_DEALS[activeDealIndex];

  // Sync accent color & entrance animation on mount
  useEffect(() => {
    applyAccentColor(HERO_DEALS[0].hex);

    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.sf-animate-in',
        { opacity: 0, y: 26 },
        { opacity: 1, y: 0, duration: 0.65, stagger: 0.08, ease: 'power3.out' }
      );
    });

    return () => ctx.revert();
  }, []);

  // Fetch all products for Today's Deals & Product Grid below
  useEffect(() => {
    let active = true;
    const loadAllProducts = async () => {
      try {
        const data = await api.get<CatalogProduct[]>('/products');
        if (active) {
          setProducts(Array.isArray(data) && data.length > 0 ? data : FALLBACK_PRODUCTS);
        }
      } catch (err) {
        console.error('Error loading storefront products:', err);
        if (active) {
          setProducts(FALLBACK_PRODUCTS);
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

  // Auto-rotate hero deals banner
  useEffect(() => {
    if (isPaused) return;
    const timer = window.setInterval(() => {
      setActiveDealIndex((prev) => {
        const next = (prev + 1) % HERO_DEALS.length;
        applyAccentColor(HERO_DEALS[next].hex);
        return next;
      });
    }, 6000);
    return () => window.clearInterval(timer);
  }, [isPaused]);

  const changeDeal = (index: number) => {
    if (index === activeDealIndex) return;
    const nextDeal = HERO_DEALS[index];

    if (heroImgRef.current) {
      gsap.to(heroImgRef.current, {
        scale: 0.85,
        x: -120,
        opacity: 0,
        duration: 0.28,
        ease: 'power2.in',
        onComplete: () => {
          setActiveDealIndex(index);
          applyAccentColor(nextDeal.hex);
          gsap.fromTo(
            heroImgRef.current,
            { scale: 1.1, x: 120, opacity: 0 },
            { scale: 1, x: 0, opacity: 1, duration: 0.45, ease: 'back.out(1.4)' }
          );
        }
      });
    } else {
      setActiveDealIndex(index);
      applyAccentColor(nextDeal.hex);
    }
  };

  const handleHeroAddToCart = () => {
    const item = {
      id: activeDeal.id,
      title: activeDeal.name,
      price: activeDeal.price,
      src: activeDeal.image
    };
    addToCart(item);
    navigate('/related-products', { state: { addedProduct: item } });
  };

  const handleHeroBuyNow = () => {
    const item = {
      id: activeDeal.id,
      title: activeDeal.name,
      price: activeDeal.price,
      src: activeDeal.image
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
        </div>

        <div className="sf-pickup-chip">
          <span className="sf-pickup-dot" />
          Store Pickup Available
        </div>
      </nav>

      {/* 2. TOP DEALS HERO CAROUSEL */}
      <section
        className="sf-hero-section sf-animate-in"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <div className="sf-hero-card">
          <div className="sf-hero-glow" />
          <div className="sf-hero-bg-word font-heading">TSS DEALS</div>

          <button
            type="button"
            className="sf-carousel-arrow prev"
            aria-label="Previous deal"
            onClick={() =>
              changeDeal((activeDealIndex - 1 + HERO_DEALS.length) % HERO_DEALS.length)
            }
          >
            <ChevronLeft size={20} />
          </button>

          <button
            type="button"
            className="sf-carousel-arrow next"
            aria-label="Next deal"
            onClick={() => changeDeal((activeDealIndex + 1) % HERO_DEALS.length)}
          >
            <ChevronRight size={20} />
          </button>

          <div className="sf-hero-grid">
            <div className="sf-hero-info">
              <div className="sf-deal-badges">
                <span className="sf-deal-tag">
                  <Zap size={11} style={{ display: 'inline', marginRight: '5px', verticalAlign: '-1px' }} />
                  {activeDeal.tag}
                </span>
                <span className="sf-deal-discount">
                  <Tag size={11} style={{ display: 'inline', marginRight: '5px', verticalAlign: '-1px' }} />
                  {activeDeal.discount}
                </span>
              </div>

              <h1 className="sf-hero-title font-heading">{activeDeal.name}</h1>
              <p className="sf-hero-subtitle">{activeDeal.subtitle}</p>

              <div className="sf-hero-pricing">
                <span className="sf-hero-price">{formatPrice(activeDeal.price)}</span>
                <span className="sf-hero-mrp">{formatPrice(activeDeal.originalPrice)}</span>
              </div>

              <div className="sf-hero-specs">
                {activeDeal.specs.map((spec) => (
                  <span key={spec} className="sf-spec-chip">
                    {spec}
                  </span>
                ))}
              </div>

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
                src={activeDeal.image}
                alt={activeDeal.name}
                className="sf-hero-img"
              />
            </div>
          </div>

          <div className="sf-hero-footer">
            <div className="sf-hero-thumbs">
              {HERO_DEALS.map((deal, idx) => (
                <button
                  type="button"
                  key={deal.id}
                  className={`sf-hero-thumb ${idx === activeDealIndex ? 'active' : ''}`}
                  onClick={() => changeDeal(idx)}
                >
                  <img src={deal.image} alt={deal.name} />
                  <span className="sf-hero-thumb-label">{deal.tag}</span>
                </button>
              ))}
            </div>

            <div className="sf-hero-dots" role="tablist" aria-label="Featured deals">
              {HERO_DEALS.map((deal, idx) => (
                <button
                  type="button"
                  key={deal.id}
                  role="tab"
                  aria-selected={idx === activeDealIndex}
                  aria-label={`Show ${deal.name}`}
                  className={`sf-hero-dot ${idx === activeDealIndex ? 'active' : ''}`}
                  onClick={() => changeDeal(idx)}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 3. AMAZON-STYLE 4-COLUMN CATEGORY & DEAL BOXES */}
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

      {/* 4. TODAY'S DEALS HORIZONTAL RAIL */}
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
            <div key={item.id} className="sf-deal-card">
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

      {/* 5. SIGNATURE TSS SCROLLING MARQUEE */}
      <div className="marquee-container">
        <div className="marquee-content font-heading">
          <span>THE TSS COMPUTER STORE</span>
          <span>•</span>
          <span>TODAY&apos;S TOP DEALS</span>
          <span>•</span>
          <span>LAPTOPS &amp; DESKTOPS</span>
          <span>•</span>
          <span>LED TV &amp; MONITORS</span>
          <span>•</span>
          <span>PRINTERS &amp; ACCESSORIES</span>
          <span>•</span>
          <span>REFURBISHED CATEGORY</span>
          <span>•</span>
          <span>THE TSS COMPUTER STORE</span>
        </div>
      </div>

      {/* 6. MAIN PRODUCTS CATALOG BELOW DEALS + STORE INFO */}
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
        <StoreInfo />
      </TracingBeam>
    </div>
  );
}
