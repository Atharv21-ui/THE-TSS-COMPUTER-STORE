import { useEffect } from 'react';
import gsap from 'gsap';
import { Link } from 'react-router-dom';
import { Building2, Award, FileCheck2, Target, Wrench, Laptop, Monitor, Printer, ArrowRight } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export default function About() {
  const { t } = useLanguage();

  useEffect(() => {
    document.documentElement.style.setProperty('--accent-color', '#00ccff');
    document.documentElement.style.setProperty('--accent-color-rgb', '0, 204, 255');

    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.about-animate',
        { opacity: 0, y: 30 },
        { opacity: 1, y: 0, duration: 0.75, stagger: 0.1, ease: 'power3.out' }
      );
    });

    return () => ctx.revert();
  }, []);

  const serviceLinks = [
    { title: 'IT Repair & AMC Services', desc: 'Diagnostics, chip-level repair, custom builds & yearly AMC.', to: '/services', icon: Wrench },
    { title: 'Laptops & Workstations', desc: 'Business, gaming & certified refurbished laptops.', to: '/laptops', icon: Laptop },
    { title: 'Desktops & Monitors', desc: 'Custom workstations, office PCs & 4K LED displays.', to: '/desktops', icon: Monitor },
    { title: 'Printers & Accessories', desc: 'Enterprise laser printers, copiers & peripherals.', to: '/printers', icon: Printer },
  ];

  return (
    <div className="page-container">
      <div className="page-header about-animate">
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '6px 14px',
            borderRadius: '999px',
            border: '1px solid rgba(var(--accent-color-rgb, 0, 204, 255), 0.35)',
            background: 'rgba(var(--accent-color-rgb, 0, 204, 255), 0.08)',
            color: 'var(--accent-color)',
            fontFamily: 'var(--font-heading)',
            fontSize: '10px',
            fontWeight: 700,
            letterSpacing: '2px',
            textTransform: 'uppercase',
            marginBottom: '18px',
          }}
        >
          <Building2 size={14} /> ESTABLISHED 2012 • JHANSI, UP
        </div>
        <h1 className="font-heading" style={{ fontSize: 'clamp(2.2rem, 5vw, 4rem)', textTransform: 'uppercase' }}>
          {t('page.about.title')}
        </h1>
        <p className="text-muted" style={{ maxWidth: '720px', marginTop: '16px', lineHeight: '1.7', fontSize: '15px' }}>
          Technical Server Systems — Trusted Computing Services, Products &amp; Enterprise Solutions since 2012.
        </p>
      </div>

      {/* Registration & Credentials Strip */}
      <div
        className="about-animate"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: '20px',
          marginBottom: '40px',
        }}
      >
        <div
          style={{
            padding: '22px 24px',
            borderRadius: '14px',
            background: 'var(--card-bg-transparent)',
            border: '1px solid var(--card-border)',
            backdropFilter: 'blur(12px)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--accent-color)', marginBottom: '8px' }}>
            <Award size={18} />
            <span className="font-heading" style={{ fontSize: '10px', letterSpacing: '1.5px', fontWeight: 700 }}>INCORPORATED</span>
          </div>
          <div className="font-heading" style={{ fontSize: '1.35rem', fontWeight: 700 }}>Since 2012</div>
          <p className="text-muted" style={{ fontSize: '12px', marginTop: '4px' }}>Locally incorporated company</p>
        </div>

        <div
          style={{
            padding: '22px 24px',
            borderRadius: '14px',
            background: 'var(--card-bg-transparent)',
            border: '1px solid var(--card-border)',
            backdropFilter: 'blur(12px)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--accent-color)', marginBottom: '8px' }}>
            <FileCheck2 size={18} />
            <span className="font-heading" style={{ fontSize: '10px', letterSpacing: '1.5px', fontWeight: 700 }}>UP REGISTRATION NUMBER</span>
          </div>
          <div className="font-heading" style={{ fontSize: '1.15rem', fontWeight: 700 }}>UPSA37711951</div>
          <p className="text-muted" style={{ fontSize: '12px', marginTop: '4px' }}>Trading as Technical Server Systems</p>
        </div>

        <div
          style={{
            padding: '22px 24px',
            borderRadius: '14px',
            background: 'var(--card-bg-transparent)',
            border: '1px solid var(--card-border)',
            backdropFilter: 'blur(12px)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--accent-color)', marginBottom: '8px' }}>
            <FileCheck2 size={18} />
            <span className="font-heading" style={{ fontSize: '10px', letterSpacing: '1.5px', fontWeight: 700 }}>GSTIN NUMBER</span>
          </div>
          <div className="font-heading" style={{ fontSize: '1.15rem', fontWeight: 700 }}>09BVKPD5673C1ZJ</div>
          <p className="text-muted" style={{ fontSize: '12px', marginTop: '4px' }}>Registered GST Tax Entity</p>
        </div>
      </div>

      {/* Main Company Profile & Mission Content */}
      <div
        className="about-animate"
        style={{
          padding: '40px',
          borderRadius: '18px',
          background: 'var(--card-bg-transparent)',
          border: '1px solid var(--card-border)',
          backdropFilter: 'blur(16px)',
          display: 'flex',
          flexDirection: 'column',
          gap: '32px',
          marginBottom: '48px',
        }}
      >
        <div>
          <h2 className="font-heading" style={{ fontSize: '1.4rem', marginBottom: '16px', color: 'var(--accent-color)', letterSpacing: '1.5px' }}>
            WHO WE ARE
          </h2>
          <p style={{ fontSize: '16px', lineHeight: '1.85', color: 'var(--text-main)' }}>
            Technical Server Systems is a locally incorporated company established in 2012. We have grown consistently since inception and today we offer a wide range of computing services, products and Solutions. We Trade As Technical Server Systems under UP Registration Number: <strong>UPSA37711951</strong>. &amp; GSTIN Number: <strong>09BVKPD5673C1ZJ</strong>.
          </p>
        </div>

        <div style={{ borderTop: '1px solid var(--card-border)', paddingTop: '28px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
            <Target size={22} className="text-accent" />
            <h2 className="font-heading" style={{ fontSize: '1.4rem', color: 'var(--text-main)', letterSpacing: '1.5px', textDecoration: 'underline', textUnderlineOffset: '6px' }}>
              Our Mission :
            </h2>
          </div>
          <p style={{ fontSize: '16px', lineHeight: '1.85', color: 'var(--text-main)' }}>
            The mission at Technical Server Systems is to add value and to contribute to our clients&apos; long term success and competitive strength. This is accomplished by helping clients to identify solutions that improve performance, by assisting in implementing those solutions and by aiding in managing the subsequent change. We also believe that the success of every project will be determined by the consideration given during the selection of a competent vendor. We possess proven ability to deliver and are committed to providing quality products. Check out our various services:
          </p>
        </div>
      </div>

      {/* Services Quick Showcase */}
      <div className="about-animate">
        <h3 className="font-heading" style={{ fontSize: '1.25rem', marginBottom: '22px', letterSpacing: '1.5px', textTransform: 'uppercase' }}>
          Explore Our Services &amp; Solutions
        </h3>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: '20px',
          }}
        >
          {serviceLinks.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="bento-item"
                style={{ textDecoration: 'none', color: 'inherit', padding: '28px', minHeight: '180px' }}
              >
                <Icon size={28} className="bento-icon" />
                <div>
                  <h4 className="font-heading" style={{ fontSize: '15px', marginBottom: '8px' }}>{item.title}</h4>
                  <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '14px' }}>{item.desc}</p>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--accent-color)', fontFamily: 'var(--font-heading)', fontSize: '10px', fontWeight: 700, letterSpacing: '1.5px' }}>
                    EXPLORE <ArrowRight size={13} />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
