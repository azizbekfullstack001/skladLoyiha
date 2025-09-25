import React, { useState } from 'react';
import {
  Box,
  Typography,
  TextField,
  Button,
  Paper,
  CircularProgress,
} from '@mui/material';
import { useForm, SubmitHandler } from 'react-hook-form';
import { toast } from 'react-toastify';
import { auth, db } from '../firebase';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useUser } from '../context/UserContext';

// Forma ma'lumotlari uchun model
interface IFormInput {
  email: string;
  password: string;
}

const Login: React.FC = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const { fetchUserRole } = useUser();
  const { register, handleSubmit, formState: { errors } } = useForm<IFormInput>();
  const [loading, setLoading] = useState(false);

const onSubmit: SubmitHandler<IFormInput> = async (data) => {
  setLoading(true);
  try {
    const userCredential = await signInWithEmailAndPassword(auth, data.email, data.password);
    const user = userCredential.user;

    // Foydalanuvchi tizimga muvaffaqiyatli kirsa
    const userDoc = await getDoc(doc(db, "users", user.uid));

    if (userDoc.exists()) {
      const userRole = userDoc.data()?.role;
      fetchUserRole(user.uid);
      toast.success("Muvaffaqiyatli tizimga kirdingiz!");

      if (userRole === 'superadmin') {
        navigate('/admin/register');
      } else {
        navigate('/dashboard');
      }
    } else {
      // Firebase foydalanuvchisi mavjud, lekin Firestore'da ma'lumotlari yo'q bo'lsa
      toast.error("Foydalanuvchi ma'lumotlari topilmadi. Qayta ro'yxatdan o'ting.");
      await auth.signOut(); // Foydalanuvchini tizimdan chiqarib yuborish
    }

  } catch (error: any) {
    // Xato yuz berganda
    console.error("Tizimga kirishda xato:", error); // Xatoni konsolda ko'rish uchun
    
    // Firebase tomonidan qaytarilgan xato kodlariga qarab aniq xabar berish
    if (error.code === 'auth/wrong-password') {
      toast.error("Parol noto'g'ri. Iltimos, qayta urinib ko'ring.");
    } else if (error.code === 'auth/user-not-found') {
      toast.error("Bu elektron pochta bilan foydalanuvchi topilmadi.");
    } else if (error.code === 'auth/invalid-email') {
      toast.error("Noto'g'ri elektron pochta formati.");
    } else {
      // Yuqoridagilardan boshqa har qanday xato uchun umumiy xabar
      toast.error("Tizimga kirishda kutilmagan xato yuz berdi. Iltimos, qayta urinib ko'ring.");
    }

  } finally {
    setLoading(false);
  }
};
  return (
    <Box
      sx={{
        display: 'flex',
        width:"100vw",
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '100vh',
        backgroundColor: '#f0f2f5',
      }}
    >
      <Paper
        elevation={6}
        sx={{
          p: 4,
          borderRadius: 2,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          maxWidth: 400,
          width: '100%',
          boxShadow: '0px 4px 20px rgba(0, 0, 0, 0.1)',
        }}
      >
        <Typography component="h1" variant="h5" sx={{ mb: 3, fontWeight: 'bold' }}>
          Tizimga kirish
        </Typography>
        <Box component="form" onSubmit={handleSubmit(onSubmit)} sx={{ mt: 1, width: '100%' }}>
          <TextField
            margin="normal"
            required
            fullWidth
            id="email"
            label="Elektron pochta"
            name="email"
            autoComplete="email"
            autoFocus
            {...register("email", { required: "Majburiy maydon!" })}
            error={!!errors.email}
            helperText={errors.email?.message}
          />
          <TextField
            margin="normal"
            required
            fullWidth
            name="password"
            label="Parol"
            type="password"
            id="password"
            autoComplete="current-password"
            {...register("password", { required: "Majburiy maydon!" })}
            error={!!errors.password}
            helperText={errors.password?.message}
          />
          <Button
            type="submit"
            fullWidth
            variant="contained"
            sx={{ mt: 3, mb: 2 }}
            disabled={loading}
          >
            {loading ? <CircularProgress size={24} color="inherit" /> : "Kirish"}
          </Button>
        </Box>
      </Paper>
    </Box>
  );
};

export default Login;