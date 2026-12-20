
import React, { useState } from 'react';
import { Box, CssBaseline } from '@mui/material';

import Navbar from './components/common/Navbar';
import LocationModal from './components/common/LocationModal';
import HomePage from './components/customer/HomePage';
import MyBookingsPage from './components/customer/MyBookingsPage';
import CustomerBottomNavigation from './components/customer/CustomerBottomNavigation';

import PartnerDashboard from './components/partner/PartnerDashboard';
import LoginPage from './pages/LoginPage';
import AdminDashboardPage from './components/admin/AdminDashboardPage';
import ZonalAdminDashboard from './components/admin/ZonalAdminDashboard';
import Footer from './components/common/Footer';
import InstallAppButton from './components/AppButton/InstallAppButton';

function getInitialUser() {
  try {
    const saved = localStorage.getItem('user');
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
}

function getViewForRole(role) {
  if (role === 'ADMIN' || role === 'ZONAL_ADMIN') return 'ADMIN';
  if (role === 'PARTNER') return 'PARTNER';
  return 'HOME';
}

export default function App() {
  const [user, setUser] = useState(getInitialUser);

  const [pendingService, setPendingService] = useState(null);

  const [activeView, setActiveView] = useState(() =>
    getViewForRole(getInitialUser()?.role)
  );

  // Customer mobile service navigation
  const [activeServiceSection, setActiveServiceSection] =
    useState('HOME');

  const handleServiceNavigation = (section) => {
    setActiveServiceSection(section);
    setActiveView('HOME');

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  };

  const handleRequireLoginForService = (service = null) => {
    setPendingService(service);
    setActiveView('LOGIN');
  };

  const handleCloseLogin = () => {
    setPendingService(null);
    setActiveView('HOME');
  };

  const handleAuthSuccess = (loggedInUser) => {
    setUser(loggedInUser);
    setPendingService(null);

    if (
      loggedInUser?.role === 'ADMIN' ||
      loggedInUser?.role === 'ZONAL_ADMIN'
    ) {
      setActiveView('ADMIN');
    } else if (loggedInUser?.role === 'PARTNER') {
      setActiveView('PARTNER');
    } else {
      setActiveView('HOME');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');

    setUser(null);
    setPendingService(null);
    setActiveServiceSection('HOME');
    setActiveView('HOME');
  };

  const isCustomerOrGuest =
    !user || user.role === 'CUSTOMER';

  const showCustomerNavigation =
    isCustomerOrGuest && activeView === 'HOME';

  const renderAdminView = () => {
    if (user?.role === 'ZONAL_ADMIN') {
      return <ZonalAdminDashboard currentUser={user} />;
    }

    if (user?.role === 'ADMIN') {
      return <AdminDashboardPage currentUser={user} />;
    }

    return (
      <LoginPage
        open={true}
        onClose={handleCloseLogin}
        onAuthSuccess={handleAuthSuccess}
      />
    );
  };

  return (
    <>
      <CssBaseline />

      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',

          width: '100%',
          maxWidth: '100%',
          minWidth: 0,

          minHeight: '100vh',
          minHeight: '100dvh',

          boxSizing: 'border-box',
          overflowX: 'hidden',

          bgcolor: '#F8FAFC',
        }}
      >
        {/* TOP NAVIGATION */}
        <Navbar
          user={user}
          activeView={activeView}
          onNavigate={setActiveView}
          onLogout={handleLogout}
        />

        {/* MAIN CONTENT */}
        <Box
          component="main"
          sx={{
            flexGrow: 1,

            width: '100%',
            maxWidth: '100%',
            minWidth: 0,

            boxSizing: 'border-box',
            overflowX: 'hidden',

            // Reserve space for fixed mobile navigation
            pb: {
              xs: showCustomerNavigation ? '82px' : 0,
              md: 0,
            },
          }}
        >
          {activeView === 'HOME' && (
            <HomePage
              user={user}
              initialService={pendingService}
              onClearInitialService={() => setPendingService(null)}
              onRequireLogin={handleRequireLoginForService}
              serviceSection={activeServiceSection}
            />
          )}

          {activeView === 'MY_BOOKINGS' &&
            (user ? (
              <MyBookingsPage />
            ) : (
              <LoginPage
                open={true}
                onClose={handleCloseLogin}
                onAuthSuccess={handleAuthSuccess}
              />
            ))}

          {activeView === 'ADMIN' && renderAdminView()}

          {activeView === 'PARTNER' &&
            (user?.role === 'PARTNER' ? (
              <PartnerDashboard
                partnerId={user.partner_id || 1}
              />
            ) : (
              <LoginPage
                open={true}
                onClose={handleCloseLogin}
                onAuthSuccess={handleAuthSuccess}
              />
            ))}

          {activeView === 'LOGIN' && (
            <LoginPage
              open={true}
              onClose={handleCloseLogin}
              onAuthSuccess={handleAuthSuccess}
            />
          )}

          {isCustomerOrGuest && <LocationModal />}
        </Box>

        {/* DESKTOP FOOTER ONLY */}
        {user?.role !== 'PARTNER' && (
          <Box sx={{ display: { xs: 'none', md: 'block' } }}>
            <Footer />
          </Box>
        )}

        {/* CUSTOMER MOBILE BOTTOM NAVIGATION */}
        {showCustomerNavigation && (
          <CustomerBottomNavigation
            value={activeServiceSection}
            onChange={handleServiceNavigation}
          />
        )}
      </Box>

      <InstallAppButton />
    </>
  );
}
