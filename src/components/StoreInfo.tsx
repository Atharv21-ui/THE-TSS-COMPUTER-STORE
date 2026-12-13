import { useEffect, useRef } from 'react';
import { Star, MapPin } from 'lucide-react';
import gsap from 'gsap';
import AnimatedButton from './AnimatedButton';
import { useSiteSettings } from '../context/SiteSettingsContext';

const reviews = [
  {
    name: 'Neha Prajapati',
    time: '8 months ago',
    rating: 5,
    text: 'The owner is very polite and calm. Always trying to help in best ways possible.',
  },
  {
    name: 'Usay Dio',
    time: '2 months ago',
    rating: 5,
    text: 'Best service ever Charge Jaroor lete hai but properly solution dete hai thank you 🙏🏻 …',
  }
];

export default function StoreInfo() {
  const { settings } = useSiteSettings();
  const containerRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const telHref = `tel:${settings.contactPhone.replace(/[^0-9+]/g, '')}`;
  const salesTelHref = `tel:${settings.salesPhone.replace(/[^0-9+]/g, '')}`;
  const waHref = `https://wa.me/${settings.whatsappNumber.replace(/[^0-9]/g, '')}`;

  useEffect(() => {
    // Subtle reveal animation for the whole section
    const ctx = gsap.context(() => {
      gsap.from('.store-card-premium', {
        y: 50,
        opacity: 0,
        duration: 1,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: containerRef.current,
          start: 'top 80%',
        }
      });
    }, containerRef);
    return () => ctx.revert();
  }, []);

  return (
    <section ref={containerRef} className="section store-info-section" style={{ padding: '80px 20px', maxWidth: '1400px', margin: '0 auto', width: '100%' }}>
      <div className="section-header" style={{ marginBottom: '60px', textAlign: 'center' }}>
        <h2 className="section-title font-heading" style={{ display: 'inline-flex', justifyContent: 'center' }}>Headquarters</h2>
        <p style={{ color: 'var(--text-muted)', marginTop: '10px', letterSpacing: '2px', textTransform: 'uppercase', fontSize: '12px' }}>Visit Our Flagship Store</p>
      </div>
      
      {/* Premium Store Card */}
      <div className="store-card-premium" style={{ maxWidth: '760px', margin: '0 auto' }}>
        <div className="store-card-content" style={{ gridTemplateColumns: '1fr' }}>
          <div className="store-info-col">
            <div className="store-badge">
              <MapPin size={16} /> AUTHORIZED DEALER
            </div>
            
            <h3 className="store-name font-heading">
              {settings.storeName}
            </h3>
            
            <p className="store-address">
              {settings.address}
            </p>

            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', color: '#ccc', margin: '14px 0' }}>
              <tbody>
                <tr style={{ borderBottom: '1px solid var(--card-border)' }}>
                  <td style={{ padding: '4px 0' }}>🕙 <strong>Timings:</strong></td>
                  <td style={{ padding: '4px 0', textAlign: 'right' }}>{settings.storeTimings} (Off: {settings.weeklyOff})</td>
                </tr>
                <tr>
                  <td style={{ padding: '4px 0' }}>📞 <strong>Helpline:</strong></td>
                  <td style={{ padding: '4px 0', textAlign: 'right' }}>
                    <a href={telHref} style={{ color: 'var(--accent-color)', textDecoration: 'none' }}>{settings.contactPhone}</a>
                    {' | '}
                    <strong>Sales:</strong> <a href={salesTelHref} style={{ color: 'var(--accent-color)', textDecoration: 'none' }}>{settings.salesPhone}</a>
                  </td>
                </tr>
              </tbody>
            </table>
            
            <div className="store-rating-box">
              <div className="rating-score-large font-heading">3.9</div>
              <div className="rating-details">
                <div className="stars-row">
                  {[...Array(3)].map((_, i) => <Star key={i} size={20} fill="var(--accent-color)" color="var(--accent-color)" />)}
                  <div style={{ position: 'relative', width: '20px', height: '20px' }}>
                    <Star size={20} color="var(--accent-color)" style={{ position: 'absolute' }} />
                    <div style={{ position: 'absolute', overflow: 'hidden', width: '90%', height: '100%' }}>
                       <Star size={20} fill="var(--accent-color)" color="transparent" />
                    </div>
                  </div>
                  <Star size={20} color="var(--accent-color)" />
                </div>
                <div className="review-count">38 Verified Google Reviews</div>
              </div>
            </div>

            <div className="store-actions">
               <a href={waHref} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
                 <AnimatedButton text="WHATSAPP SUPPORT" className="outline-variant" />
               </a>
            </div>
          </div>
        </div>
      </div>

      {/* Reviews Marquee */}
      <div className="reviews-marquee-wrapper" style={{ marginTop: '80px' }}>
        <h4 className="font-heading" style={{ fontSize: '14px', letterSpacing: '4px', textAlign: 'center', marginBottom: '30px', color: 'var(--text-muted)' }}>WHAT OUR CLIENTS SAY</h4>
        
        <div className="reviews-marquee-container">
          <div className="reviews-track" ref={trackRef}>
            {/* Multiply the array for seamless looping */}
            {[...reviews, ...reviews, ...reviews, ...reviews, ...reviews, ...reviews].map((review, i) => (
              <div key={i} className="review-card-premium">
                <div className="review-card-header">
                  <div className="review-avatar font-heading">
                    {review.name.charAt(0)}
                  </div>
                  <div className="review-meta">
                    <h5>{review.name}</h5>
                    <span>{review.time}</span>
                  </div>
                  <div className="review-stars-small">
                     {[...Array(review.rating)].map((_, j) => <Star key={j} size={12} fill="var(--accent-color)" color="var(--accent-color)" />)}
                     {[...Array(5 - review.rating)].map((_, j) => <Star key={j} size={12} color="var(--text-muted)" />)}
                  </div>
                </div>
                <div className="review-body">
                  <p>"{review.text}"</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
