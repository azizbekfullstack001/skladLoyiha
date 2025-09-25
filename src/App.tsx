// src/App.tsx

import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import RegisterAdmin from './pages/RegisterAdmin';
import Sales from './pages/Sales';
import SoldProducts from './pages/SoldProducts'; // Yangi import
import Layout from './components/Layout';
import { AuthProvider, useAuth } from './context/AuthContext';
import { UserProvider, useUser } from './context/UserContext';
import { ModalProvider } from './context/ModalContext';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { Box, CircularProgress, Typography } from '@mui/material';

const Loading: React.FC = () => (
  <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
    <CircularProgress />
  </Box>
);

const AppRoutes: React.FC = () => {
  const { currentUser: authUser, loading: authLoading } = useAuth();
  const { currentUser: userWithRole, loading: userLoading } = useUser();

  // Foydalanuvchi va rol ma'lumotlari to'liq yuklanmaguncha "Loading" ko'rsatish
  if (authLoading || userLoading) {
    return <Loading />;
  }
  
  // Foydalanuvchi kirganmi yoki yo'q, shuni tekshirish
  const isLoggedIn = !!authUser;
  const isSuperadmin = userWithRole?.role === 'superadmin';

  return (
    <Routes>
      <Route path="/" element={isLoggedIn ? <Navigate to="/dashboard" /> : <Login />} />
      <Route
        path="/dashboard"
        element={isLoggedIn ? <Layout><Dashboard /></Layout> : <Navigate to="/" />}
      />
      <Route
        path="/sales"
        element={isLoggedIn ? <Layout><Sales /></Layout> : <Navigate to="/" />}
      />
      <Route
        path="/sold-products"
        element={isLoggedIn ? <Layout><SoldProducts /></Layout> : <Navigate to="/" />}
      />
      <Route
        path="/register-admin"
        element={
          isLoggedIn && isSuperadmin ? (
            <Layout><RegisterAdmin /></Layout>
          ) : (
            <Navigate to="/dashboard" />
          )
        }
      />
      <Route
        path="/profile"
        element={
          isLoggedIn ? (
            <Layout>
              {/* Bu yerga Profile komponentini qo'shasiz */}
              <Box sx={{ p: 4 }}>
                <Typography variant="h4">Profil sahifasi</Typography>
              </Box>
            </Layout>
          ) : (
            <Navigate to="/" />
          )
        }
      />
    </Routes>
  );
};

const App: React.FC = () => {
  return (
    <AuthProvider>
      <UserProvider>
        <ModalProvider>
          <Router>
            <AppRoutes />
          </Router>
        </ModalProvider>
      </UserProvider>
      <ToastContainer position="bottom-right" autoClose={3000} hideProgressBar={false} newestOnTop={false} closeOnClick rtl={false} pauseOnFocusLoss draggable pauseOnHover />
    </AuthProvider>
  );
};

export default App;