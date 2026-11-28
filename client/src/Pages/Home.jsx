import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import Hero from '../Components/Hero';
import PropertySearch from '../Components/PropertySearch';
import Categories from '../Components/Categories';
import Services from '../Components/Services';
import AISection from '../Components/AISection';
import FeaturedProperties from '../Components/FeaturedProperties';
import HowItWorks from '../Components/HowItWorks';
import WhyChooseUs from '../Components/WhyChooseUs';
import Footer from '../Components/Footer';

const Home = () => {
  const [searchFilters, setSearchFilters] = useState(null);
  const location = useLocation();

  useEffect(() => {
    if (location.hash === '#our-core-services') {
      const scrollToServices = () => {
        const el = document.getElementById('our-core-services');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      };

      scrollToServices();
      const t1 = setTimeout(scrollToServices, 150);
      const t2 = setTimeout(scrollToServices, 400);
      const t3 = setTimeout(scrollToServices, 800);

      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
        clearTimeout(t3);
      };
    }
  }, [location.hash, location.pathname]);

  const handleSearch = (filters) => {
    setSearchFilters(filters);
    const el = document.getElementById('featured-properties-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleResetSearch = () => {
    setSearchFilters(null);
  };

  return (
    <div>
      <Hero />
      <PropertySearch onSearch={handleSearch} onReset={handleResetSearch} />
      <FeaturedProperties filters={searchFilters} onResetFilters={handleResetSearch} />
      <AISection />
      <Services />
      <Categories />
      <HowItWorks />
      <WhyChooseUs />
      <Footer />
    </div>
  );
};

export default Home;
