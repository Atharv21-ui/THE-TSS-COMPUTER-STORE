import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
// Home is kept in src/pages/Home.tsx but unlinked from the main route
import Storefront from './pages/Storefront';
import Laptops from './pages/Laptops';
import Desktops from './pages/Desktops';
import Printers from './pages/Printers';
import LedTv from './pages/LedTv';
import Accessories from './pages/Accessories';
import RefurbishedItems from './pages/RefurbishedItems';
import Services from './pages/Services';
import About from './pages/About';
import Contact from './pages/Contact';
import Warranty from './pages/Warranty';
import Downloads from './pages/Downloads';
import Faq from './pages/Faq';
import Checkout from './pages/Checkout';
import Account from './pages/Account';
import AdminDashboard from './pages/AdminDashboard';
import RelatedProducts from './pages/RelatedProducts';
import { CartProvider } from './context/CartContext';
import { WishlistProvider } from './context/WishlistContext';
import { LanguageProvider } from './context/LanguageContext';
import { ThemeProvider } from './context/ThemeContext';
import { AdminEditProvider } from './context/AdminEditContext';
import { SiteSettingsProvider } from './context/SiteSettingsContext';
import './App.css';

function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <SiteSettingsProvider>
        <AdminEditProvider>
        <WishlistProvider>
        <CartProvider>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Storefront />} />
          <Route path="laptops" element={<Laptops />} />
          <Route path="desktops" element={<Desktops />} />
          <Route path="printers" element={<Printers />} />
          <Route path="led-tv" element={<LedTv />} />
          <Route path="accessories" element={<Accessories />} />
          <Route path="refurbished" element={<RefurbishedItems />} />
          <Route path="services" element={<Services />} />
          <Route path="about" element={<About />} />
          <Route path="related-products" element={<RelatedProducts />} />
          <Route path="contact" element={<Contact />} />
          <Route path="warranty" element={<Warranty />} />
          <Route path="downloads" element={<Downloads />} />
          <Route path="faq" element={<Faq />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="account" element={<Account />} />
        </Route>
        <Route path="/admin" element={<AdminDashboard />} />
      </Routes>
      </CartProvider>
      </WishlistProvider>
      </AdminEditProvider>
      </SiteSettingsProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}

export default App;
