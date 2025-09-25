import React, { useState } from 'react';
import {
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Typography,
  Box,
  AppBar,
  IconButton,
  Tooltip,
  Avatar,
  Menu,
  MenuItem,
  Divider,
  CircularProgress,
} from '@mui/material';
import DashboardIcon from '@mui/icons-material/Dashboard';
import AddIcon from '@mui/icons-material/Add';
import LogoutIcon from '@mui/icons-material/Logout';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import AccountCircleIcon from '@mui/icons-material/AccountCircle';
import PointOfSaleIcon from '@mui/icons-material/PointOfSale'; // Yangi import
import { useAuth } from '../context/AuthContext';
import { useModal } from '../context/ModalContext';
import { useUser } from '../context/UserContext';
import { useNavigate } from 'react-router-dom';

const drawerWidth = 240;

const Layout: React.FC<any> = ({ children }) => {
  const { logout } = useAuth();
  const { openModal } = useModal();
  const { currentUser, loading } = useUser();
  const navigate = useNavigate();

  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);

  const handleMenuClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/');
      handleMenuClose();
    } catch (e) {
      console.error("Chiqishda xato:", e);
    }
  };

  const handleNavigate = (path: string) => {
    navigate(path);
    handleMenuClose();
  };

  // Agar foydalanuvchi ma'lumoti yuklanayotgan bo'lsa, yuklanish indikatorini ko'rsatish
  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex' }}>
      <AppBar position="fixed" sx={{ zIndex: (theme) => theme.zIndex.drawer + 1 }}>
        <Toolbar>
          <Typography variant="h6" noWrap component="div" sx={{ flexGrow: 1 }}>
            Omborxona Boshqaruvi
          </Typography>
          {currentUser && (
            <Box sx={{ display: 'flex', alignItems: 'center' }}>
              <Box sx={{ mr: 2, textAlign: 'right' }}>
                <Typography
                  variant="subtitle1"
                  component="div"
                  sx={{
                    textTransform: 'capitalize',
                    fontWeight: 'bold',
                    color: currentUser.role === 'superadmin' ? '#FFD700' : '#87CEEB',
                  }}
                >
                  {currentUser.role}
                </Typography>
                <Typography variant="body2" component="div">
                  {currentUser.email}
                </Typography>
              </Box>
              <Tooltip title="Hisobingiz">
                <IconButton onClick={handleMenuClick} size="small" sx={{ ml: 2 }}>
                  <Avatar sx={{ bgcolor: '#42a5f5', width: 40, height: 40, border: '2px solid white' }}>
                    {currentUser.email ? currentUser.email.charAt(0).toUpperCase() : ''}
                  </Avatar>
                </IconButton>
              </Tooltip>
              <Menu
                anchorEl={anchorEl}
                id="account-menu"
                open={open}
                onClose={handleMenuClose}
                onClick={handleMenuClose}
                PaperProps={{
                  elevation: 0,
                  sx: {
                    overflow: 'visible',
                    filter: 'drop-shadow(0px 2px 8px rgba(0,0,0,0.32))',
                    mt: 1.5,
                    '& .MuiAvatar-root': {
                      width: 32,
                      height: 32,
                      ml: -0.5,
                      mr: 1,
                    },
                    '&:before': {
                      content: '""',
                      display: 'block',
                      position: 'absolute',
                      top: 0,
                      right: 14,
                      width: 10,
                      height: 10,
                      bgcolor: 'background.paper',
                      transform: 'translateY(-50%) rotate(45deg)',
                      zIndex: 0,
                    },
                  },
                }}
                transformOrigin={{ horizontal: 'right', vertical: 'top' }}
                anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
              >
                <MenuItem onClick={() => handleNavigate('/profile')}>
                  <ListItemIcon>
                    <AccountCircleIcon fontSize="small" />
                  </ListItemIcon>
                  Profil
                </MenuItem>
                <Divider />
                <MenuItem onClick={handleLogout}>
                  <ListItemIcon>
                    <LogoutIcon fontSize="small" />
                  </ListItemIcon>
                  Chiqish
                </MenuItem>
              </Menu>
            </Box>
          )}
        </Toolbar>
      </AppBar>
      <Drawer
        variant="permanent"
        sx={{
          width: drawerWidth,
          flexShrink: 0,
          [`& .MuiDrawer-paper`]: { width: drawerWidth, boxSizing: 'border-box' },
        }}
      >
        <Toolbar />
        <Box sx={{ overflow: 'auto' }}>
          <List>
            <ListItem disablePadding>
              <ListItemButton onClick={() => handleNavigate('/dashboard')}>
                <ListItemIcon><DashboardIcon /></ListItemIcon>
                <ListItemText primary="Boshqaruv Paneli" />
              </ListItemButton>
            </ListItem>

            {/* Bu yerga yangi "Mahsulot sotish" menyusi qo'shiladi */}
            <ListItem disablePadding>
              <ListItemButton onClick={() => handleNavigate('/sales')}>
                <ListItemIcon><PointOfSaleIcon /></ListItemIcon>
                <ListItemText primary="Mahsulot sotish" />
              </ListItemButton>
            </ListItem>

            {currentUser && currentUser.role === 'superadmin' && (
              <ListItem disablePadding>
                <ListItemButton onClick={() => handleNavigate('/register-admin')}>
                  <ListItemIcon><PersonAddIcon /></ListItemIcon>
                  <ListItemText primary="Admin qo'shish" />
                </ListItemButton>
              </ListItem>
            )}

            <ListItem disablePadding>
              <ListItemButton onClick={openModal}>
                <ListItemIcon><AddIcon /></ListItemIcon>
                <ListItemText primary="Mahsulot qo'shish" />
              </ListItemButton>
            </ListItem>
          </List>
        </Box>
      </Drawer>
      <Box component="main" sx={{ flexGrow: 1, p: 3, width: `calc(100% - ${drawerWidth}px)` }}>
        <Toolbar />
        {children}
      </Box>
    </Box>
  );
};

export default Layout;