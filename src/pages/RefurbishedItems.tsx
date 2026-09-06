import { useState, useEffect } from 'react';
import gsap from 'gsap';
import { Laptop, Monitor, Printer, Headphones, RefreshCw, ShieldCheck, CheckCircle } from 'lucide-react';
import AnimatedButton from '../components/AnimatedButton';
import { useLanguage } from '../context/LanguageContext';
import { useCart } from '../context/CartContext';
import { useTheme } from '../context/ThemeContext';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';

interface RefurbishedProduct {
  id: string;
  title: string;
  category: string;
  price: string;
  originalPrice?: string;
  condition: string;
  warranty: string;
  specs: string[];
  image: string;
}

export default function RefurbishedItems() {
  const { t, formatPrice } = useLanguage();
  const { addToCart } = useCart();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<string>('all');
  const [products, setProducts] = useState<RefurbishedProduct[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    // Set cyan neon theme accent
    document.documentElement.style.setProperty('--accent-color', '#00e5ff');
    document.documentElement.style.setProperty('--accent-color-rgb', '0, 229, 255');

    gsap.fromTo('.page-header', 
      { opacity: 0, y: 50 }, 
      { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out' }
    );

    const loadProducts = async () => {
      try {
        setLoading(true);
        // Fetch products registered under 'refurbished' category from the database API
        const data = await api.get<any[]>('/products?category=refurbished');
        
        if (Array.isArray(data)) {
          const mapped: RefurbishedProduct[] = data.map((p) => {
            let parsedSpecs: string[] = [];
            if (Array.isArray(p.specs)) {
              parsedSpecs = p.specs.map((s: any) => 
                typeof s === 'string' ? s : `${s.label || ''}: ${s.value || ''}`
              );
            } else if (typeof p.specs === 'string' && p.specs.trim()) {
              try {
                const json = JSON.parse(p.specs);
                if (Array.isArray(json)) {
                  parsedSpecs = json.map((s: any) => typeof s === 'string' ? s : `${s.label || ''}: ${s.value || ''}`);
                } else {
                  parsedSpecs = [p.specs];
                }
              } catch (e) {
                parsedSpecs = [p.specs];
              }
            } else if (p.description) {
              parsedSpecs = [p.description];
            } else {
              parsedSpecs = ['Certified TSS Refurbished Hardware', '6 Months Store Warranty'];
            }

            return {
              id: p._id || p.id,
              title: p.title,
              category: (p.subCategory || p.category || 'refurbished').toLowerCase(),
              price: p.price,
              originalPrice: p.originalPrice || '',
              condition: p.badge || p.condition || 'Certified Refurbished Grade A+',
              warranty: p.warranty || '6 Months TSS Store Warranty',
              specs: parsedSpecs,
              image: p.src || p.image || 'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&q=80&w=800'
            };
          });
          setProducts(mapped);
        } else {
          setProducts([]);
        }
      } catch (err) {
        console.error('Error loading refurbished products from API:', err);
        setProducts([]);
      } finally {
        setLoading(false);
      }
    };

    loadProducts();
  }, []);

  useEffect(() => {
    if (!loading && products.length > 0) {
      gsap.fromTo('.refurbished-card', 
        { opacity: 0, scale: 0.95 }, 
        { opacity: 1, scale: 1, duration: 0.5, stagger: 0.08, ease: 'power2.out' }
      );
    }
  }, [loading, products, filter]);

  const filteredProducts = products.filter(p => {
    if (filter === 'all') return true;
    const cat = p.category.toLowerCase();
    const title = p.title.toLowerCase();
    return cat.includes(filter) || title.includes(filter);
  });

  const handleAddToCart = (product: RefurbishedProduct) => {
    const itemToAdd = {
      id: product.id,
      title: product.title,
      price: product.price,
      src: product.image
    };
    addToCart(itemToAdd);
    navigate('/related-products', { state: { addedProduct: itemToAdd } });
  };

  const handleBuyNow = (product: RefurbishedProduct) => {
    const itemToAdd = {
      id: product.id,
      title: product.title,
      price: product.price,
      src: product.image
    };
    addToCart(itemToAdd);
    navigate('/checkout');
  };

  return (
    <div className="page-container" style={{ paddingBottom: '120px' }}>
      <div className="page-header">
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '6px 14px', background: 'rgba(0, 229, 255, 0.1)', border: '1px solid rgba(0, 229, 255, 0.3)', borderRadius: '20px', fontSize: '11px', fontWeight: '800', letterSpacing: '2px', color: 'var(--accent-color)', marginBottom: '15px' }}>
          <RefreshCw size={14} className="animate-spin-slow" /> CERTIFIED TESTED HARDWARE
        </div>
        <h1 className="font-heading" style={{ fontSize: '3.5rem', textTransform: 'uppercase' }}>
          {t('page.refurbished.title')}
        </h1>
        <p className="text-muted" style={{ maxWidth: '680px', marginTop: '16px', lineHeight: '1.6' }}>
          जहाँ पर लैपटॉप \ डेस्कटॉप \ Accessories \ Printer \ Certified Refurbished Items बेहतरीन कंडीशन और 6 महीने की वारंटी के साथ उपलब्ध हैं!
        </p>
      </div>

      {/* Filter Tabs */}
      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '40px', marginBottom: '40px' }}>
        {[
          { id: 'all', label: 'All Refurbished Items', icon: RefreshCw },
          { id: 'laptop', label: 'Refurbished Laptops (लैपटॉप)', icon: Laptop },
          { id: 'desktop', label: 'Refurbished Desktops (डेस्कटॉप)', icon: Monitor },
          { id: 'printer', label: 'Refurbished Printers (प्रिंटर)', icon: Printer },
          { id: 'accessory', label: 'Accessories & Monitors', icon: Headphones },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = filter === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 20px',
                borderRadius: '8px',
                border: isActive ? '1px solid var(--accent-color)' : (theme === 'dark' ? '1px solid var(--card-border)' : '1px solid rgba(0, 0, 0, 0.1)'),
                background: isActive ? 'rgba(0, 229, 255, 0.15)' : (theme === 'dark' ? 'rgba(15, 15, 20, 0.6)' : 'rgba(255, 255, 255, 0.6)'),
                color: isActive ? (theme === 'dark' ? 'var(--card-text)' : '#0f172a') : '#888',
                fontSize: '13px',
                fontWeight: '700',
                cursor: 'pointer',
                transition: 'all 0.3s ease'
              }}
            >
              <Icon size={16} color={isActive ? 'var(--accent-color)' : '#888'} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Product Content / States */}
      {loading ? (
        <div className="text-center py-20 font-heading tracking-widest text-zinc-500 animate-pulse">
          RETRIEVING CERTIFIED HARDWARE...
        </div>
      ) : filteredProducts.length === 0 ? (
        <div 
          style={{ 
            textAlign: 'center', 
            padding: '60px 20px', 
            border: theme === 'dark' ? '1px dashed rgba(255, 255, 255, 0.15)' : '1px dashed rgba(0, 0, 0, 0.15)',
            borderRadius: '16px',
            background: theme === 'dark' ? 'rgba(12, 12, 18, 0.4)' : 'rgba(255, 255, 255, 0.4)',
            backdropFilter: 'blur(10px)'
          }}
        >
          <RefreshCw size={48} style={{ margin: '0 auto 16px', color: 'var(--accent-color)', opacity: 0.6 }} />
          <h3 className="font-heading" style={{ fontSize: '1.4rem', color: 'var(--text-main)', marginBottom: '8px', letterSpacing: '1px' }}>
            NO REFURBISHED ITEMS LISTED YET
          </h3>
          <p className="text-muted" style={{ maxWidth: '500px', margin: '0 auto', fontSize: '14px', lineHeight: '1.6' }}>
            There are currently no certified refurbished products published under this category. Items can be added and managed via the Admin Dashboard.
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '30px' }}>
          {filteredProducts.map((product) => (
            <div 
              key={product.id} 
              className="refurbished-card"
              style={{
                background: theme === 'dark' ? 'rgba(12, 12, 18, 0.85)' : 'rgba(255, 255, 255, 0.6)',
                backdropFilter: 'blur(16px)',
                borderRadius: '16px',
                border: theme === 'dark' ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid rgba(0, 0, 0, 0.08)',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                transition: 'transform 0.3s ease, border-color 0.3s ease, box-shadow 0.3s ease'
              }}
            >
              {/* Image Container */}
              <div style={{ position: 'relative', width: '100%', height: '220px', background: '#08080c', overflow: 'hidden' }}>
                <img 
                  src={product.image} 
                  alt={product.title} 
                  style={{ width: '100%', height: '100%', objectFit: 'cover', transition: 'transform 0.5s ease' }} 
                />
                <span style={{
                  position: 'absolute',
                  top: '14px',
                  left: '14px',
                  background: 'rgba(0, 0, 0, 0.75)',
                  backdropFilter: 'blur(8px)',
                  border: '1px solid var(--accent-color)',
                  color: 'var(--accent-color)',
                  fontSize: '11px',
                  fontWeight: '800',
                  padding: '4px 10px',
                  borderRadius: '6px',
                  letterSpacing: '1px'
                }}>
                  {product.condition}
                </span>
              </div>

              {/* Content */}
              <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', flexGrow: 1 }}>
                <h3 className="font-heading" style={{ fontSize: '1.2rem', marginBottom: '10px', color: 'var(--text-main)', lineHeight: '1.4' }}>
                  {product.title}
                </h3>

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--accent-color)', fontSize: '12px', fontWeight: '700', marginBottom: '16px' }}>
                  <ShieldCheck size={16} />
                  <span>{product.warranty}</span>
                </div>

                {/* Specs pill list */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '20px', flexGrow: 1 }}>
                  {product.specs.map((spec, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)', fontSize: '13px' }}>
                      <CheckCircle size={14} color="var(--accent-color)" />
                      <span>{spec}</span>
                    </div>
                  ))}
                </div>

                {/* Price & Actions */}
                <div style={{ paddingTop: '16px', borderTop: theme === 'dark' ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid rgba(0, 0, 0, 0.08)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '15px' }}>
                  <div>
                    {product.originalPrice && (
                      <div style={{ fontSize: '11px', color: '#666', textDecoration: 'line-through' }}>
                        MSRP {product.originalPrice}
                      </div>
                    )}
                    <div style={{ fontSize: '1.4rem', fontWeight: '800', color: 'var(--accent-color)', fontFamily: 'var(--font-heading)' }}>
                      {formatPrice(product.price)}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <AnimatedButton 
                      text={t('product.add_to_cart')} 
                      className="outline-variant"
                      onClick={() => handleAddToCart(product)} 
                    />
                    <AnimatedButton text="BUY NOW" onClick={() => handleBuyNow(product)} />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
