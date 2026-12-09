import { useEffect, useState } from 'react';
import gsap from 'gsap';
import { ExpandableCardGrid } from '../components/ExpandableCard';
import type { ProductCardData } from '../components/ExpandableCard';
import ProductFilterSort from '../components/ProductFilterSort';
import type { SortOption, FilterOption } from '../components/ProductFilterSort';
import { api } from '../lib/api';
import { useLanguage } from '../context/LanguageContext';

interface ServiceItem extends ProductCardData {
  stock?: number;
  category?: string;
}

const DEFAULT_SERVICES: ServiceItem[] = [
  {
    id: 'service-laptop-repair',
    title: 'LAPTOP & DESKTOP DIAGNOSTIC & REPAIR',
    price: '₹499',
    src: 'https://images.unsplash.com/photo-1588702547919-26089e690ecc?auto=format&fit=crop&q=80&w=600',
    badge: 'REPAIR SERVICE',
    description: 'Chip-level motherboard repair, screen/keyboard replacement, thermal repasting, and hardware diagnostics.',
    category: 'services',
    stock: 99,
    specs: [
      { label: 'Turnaround', value: 'Same Day / 24-48 Hours' },
      { label: 'Coverage', value: 'All Major Laptop & Desktop Brands' },
      { label: 'Service Type', value: 'In-Store & Pickup Available' },
      { label: 'Warranty', value: 'TSS Service Guarantee' }
    ]
  },
  {
    id: 'service-amc-plan',
    title: 'ANNUAL MAINTENANCE CONTRACT (AMC)',
    price: '₹4,999',
    src: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&q=80&w=600',
    badge: 'ENTERPRISE & HOME',
    description: 'Comprehensive yearly IT maintenance for offices, schools, and home setups with priority onsite support.',
    category: 'services',
    stock: 99,
    specs: [
      { label: 'Support', value: 'Priority Onsite & Remote Helpdesk' },
      { label: 'Preventive Visits', value: 'Quarterly System Health Checks' },
      { label: 'Scope', value: 'PCs, Laptops, Printers & Networking' },
      { label: 'Helpline', value: '+91 94541-84285' }
    ]
  },
  {
    id: 'service-custom-pc-build',
    title: 'CUSTOM GAMING & WORKSTATION PC BUILD',
    price: '₹1,499',
    src: 'https://images.unsplash.com/photo-1587831990711-23ca6441447b?auto=format&fit=crop&q=80&w=600',
    badge: 'CUSTOM BUILD',
    description: 'Professional custom PC assembly, cable management, BIOS tuning, liquid cooling setup, and stress testing.',
    category: 'services',
    stock: 99,
    specs: [
      { label: 'Assembly', value: 'Clean Cable Management & Airflow Tuning' },
      { label: 'Testing', value: '24-Hour Thermal & Stability Benchmark' },
      { label: 'Software', value: 'BIOS & Driver Optimization Included' },
      { label: 'Consultation', value: 'Free Part Compatibility Check' }
    ]
  },
  {
    id: 'service-data-os',
    title: 'OS INSTALLATION, UPGRADE & DATA RECOVERY',
    price: '₹799',
    src: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&q=80&w=600',
    badge: 'SOFTWARE & DATA',
    description: 'Clean OS setup, SSD/RAM upgrades, virus removal, system optimization, and safe data recovery.',
    category: 'services',
    stock: 99,
    specs: [
      { label: 'OS Support', value: 'Windows, Linux & Dual-Boot Setup' },
      { label: 'Upgrades', value: 'NVMe SSD & DDR4/DDR5 RAM Fitting' },
      { label: 'Data Safety', value: 'Encrypted Backup & Recovery' },
      { label: 'Drivers', value: 'Complete Official Driver Suite' }
    ]
  },
  {
    id: 'service-printer-networking',
    title: 'PRINTER SERVICING & OFFICE NETWORKING',
    price: '₹699',
    src: 'https://images.unsplash.com/photo-1612815154858-60aa4c59eaa6?auto=format&fit=crop&q=80&w=600',
    badge: 'ONSITE SUPPORT',
    description: 'Laser/inkjet printer servicing, cartridge refilling, CCTV/LAN cabling, and Wi-Fi router configuration.',
    category: 'services',
    stock: 99,
    specs: [
      { label: 'Printers', value: 'HP, Canon, Epson, Brother Servicing' },
      { label: 'Networking', value: 'LAN, Wi-Fi Mesh & Server Rack Setup' },
      { label: 'Visit Mode', value: 'Onsite Jhansi & In-Store' },
      { label: 'Support', value: '+91 73176-05285' }
    ]
  }
];

export default function Services() {
  const { t } = useLanguage();
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [filterBy, setFilterBy] = useState<FilterOption>('all');

  useEffect(() => {
    document.documentElement.style.setProperty('--accent-color', '#00ccff');
    document.documentElement.style.setProperty('--accent-color-rgb', '0, 204, 255');

    gsap.fromTo(
      '.page-header',
      { opacity: 0, y: 50 },
      { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out' }
    );

    const loadServices = async () => {
      try {
        const data = await api.get<ServiceItem[]>('/products?category=services');
        setServices(Array.isArray(data) && data.length > 0 ? data : DEFAULT_SERVICES);
      } catch (err) {
        console.error('Error loading services:', err);
        setServices(DEFAULT_SERVICES);
      } finally {
        setLoading(false);
      }
    };
    loadServices();
  }, []);

  const processedServices = services
    .filter((s) => filterBy === 'all' || (s.stock ?? 1) > 0)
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

  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="font-heading" style={{ fontSize: '4rem', textTransform: 'uppercase' }}>
          {t('page.services.title')}
        </h1>
        <p className="text-muted" style={{ maxWidth: '640px', marginTop: '20px', lineHeight: '1.6' }}>
          Certified hardware diagnostics, laptop &amp; desktop repairs, custom PC assembly, printer servicing, and Annual Maintenance Contracts (AMC) backed by THE TSS COMPUTER STORE technical team.
        </p>
      </div>

      {loading ? (
        <div className="text-center py-20 font-heading tracking-widest text-zinc-600 animate-pulse">
          LOADING SERVICES...
        </div>
      ) : (
        <>
          <ProductFilterSort
            sortBy={sortBy}
            onSortChange={setSortBy}
            filterBy={filterBy}
            onFilterChange={setFilterBy}
            totalResults={processedServices.length}
          />
          <ExpandableCardGrid products={processedServices} />
        </>
      )}
    </div>
  );
}
