import { AnimatePresence, motion } from 'framer-motion';
import { Outlet, useLocation } from 'react-router-dom';
import AnimatedCursor from './AnimatedCursor';
import Footer from './Footer';
import Navbar from './Navbar';
import ParticleBackground from './ParticleBackground';

export default function Layout() {
  const location = useLocation();
  const isExplore = location.pathname === '/explore'
    || location.pathname === '/resources'
    || location.pathname.startsWith('/resources/')
    || location.pathname.startsWith('/users/')
    || location.pathname === '/placements'
    || location.pathname.startsWith('/placements/')
    || location.pathname === '/dashboard'
    || location.pathname === '/colleges'
    || location.pathname === '/bookmarks';
  const isUpload = location.pathname === '/upload';

  return (
    <>
      <ParticleBackground />
      <AnimatedCursor />
      <div className={`app-content${location.pathname === '/' ? ' landing-app' : ''}${isExplore ? ' explore-app' : ''}${isUpload ? ' upload-app' : ''}`}>
        <Navbar />
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            className="route-content"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.24 }}
          >
            <Outlet />
          </motion.div>
        </AnimatePresence>
        <Footer />
      </div>
    </>
  );
}
