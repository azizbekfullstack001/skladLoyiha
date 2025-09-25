import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  TextField,
  Button,
  Paper,
  CircularProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Pagination,
  IconButton,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import { useForm, SubmitHandler } from 'react-hook-form';
import { toast } from 'react-toastify';
import { auth, db } from '../firebase';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc, getDocs, collection, deleteDoc, query, orderBy } from 'firebase/firestore';

interface IFormInput {
  name: string;
  phone: string;
  email: string;
  password: string;
  avatar?: string;
}

interface IAdmin {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
}

const RegisterAdmin: React.FC = () => {
  const { register, handleSubmit, formState: { errors }, reset } = useForm<IFormInput>();
  const [loading, setLoading] = useState(false);
  const [admins, setAdmins] = useState<IAdmin[]>([]);
  const [page, setPage] = useState(1);
  const itemsPerPage = 10;

  const fetchAdmins = async () => {
    setLoading(true);
    try {
      const q = query(collection(db, "users"), orderBy("createdAt", "desc"));
      const querySnapshot = await getDocs(q);
      const adminsList = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      })) as IAdmin[];
      setAdmins(adminsList);
    } catch (error) {
      console.error("Adminlarni yuklashda xato:", error);
      toast.error("Adminlar ro'yxati yuklanmadi!");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdmins();
  }, []);

  const onSubmit: SubmitHandler<IFormInput> = async (data) => {
    setLoading(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, data.email, data.password);
      const user = userCredential.user;

      await setDoc(doc(db, "users", user.uid), {
        name: data.name,
        email: data.email,
        phone: data.phone,
        avatar: data.avatar || '',
        role: 'admin',
        createdAt: new Date(),
      });

      toast.success("Yangi admin muvaffaqiyatli qo'shildi!");
      reset();
      fetchAdmins(); // Admin qo'shilgandan keyin jadvalni yangilash
    } catch (error: any) {
      console.error("Admin qo'shishda xato:", error);
      if (error.code === 'auth/email-already-in-use') {
        toast.error("Bu elektron pochta allaqachon ro'yxatdan o'tgan.");
      } else {
        toast.error("Admin qo'shishda xato yuz berdi. Iltimos, qayta urinib ko'ring.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAdmin = async (adminId: string) => {
    const adminToDelete = admins.find(admin => admin.id === adminId);
    if (adminToDelete?.role === 'superadmin') {
      toast.error("Superadminni o'chira olmaysiz!");
      return;
    }

    setLoading(true);
    try {
      await deleteDoc(doc(db, "users", adminId));
      toast.success("Admin muvaffaqiyatli o'chirildi!");
      fetchAdmins(); // O'chirilgandan keyin jadvalni yangilash
    } catch (e) {
      console.error("Adminni o'chirishda xato:", e);
      toast.error("Adminni o'chirishda xato yuz berdi!");
    } finally {
      setLoading(false);
    }
  };

  const handlePageChange = (event: React.ChangeEvent<unknown>, value: number) => {
    setPage(value);
  };

  const paginatedAdmins = admins.slice((page - 1) * itemsPerPage, page * itemsPerPage);

  return (
    <Box sx={{ p: 4, display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
      <Paper sx={{ p: 4, width: '100%', maxWidth: 450, mb: 4 }}>
        <Typography variant="h5" component="h1" gutterBottom align="center">
          Yangi Admin qo'shish
        </Typography>
        <Box component="form" onSubmit={handleSubmit(onSubmit)}>
          <TextField
            margin="normal"
            fullWidth
            label="Ism"
            {...register("name", { required: "Majburiy maydon!" })}
            error={!!errors.name}
            helperText={errors.name?.message}
          />
          <TextField
            margin="normal"
            fullWidth
            label="Telefon raqami"
            type="tel"
            {...register("phone", { required: "Majburiy maydon!" })}
            error={!!errors.phone}
            helperText={errors.phone?.message}
          />
          <TextField
            margin="normal"
            fullWidth
            label="Elektron pochta"
            type="email"
            {...register("email", {
              required: "Majburiy maydon!",
              pattern: {
                value: /^\S+@\S+$/i,
                message: "Noto'g'ri elektron pochta formati",
              },
            })}
            error={!!errors.email}
            helperText={errors.email?.message}
          />
          <TextField
            margin="normal"
            fullWidth
            label="Parol"
            type="password"
            {...register("password", {
              required: "Majburiy maydon!",
              minLength: {
                value: 6,
                message: "Parol kamida 6 ta belgidan iborat bo'lishi kerak",
              },
            })}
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
            {loading ? <CircularProgress size={24} color="inherit" /> : "Qo'shish"}
          </Button>
        </Box>
      </Paper>

      <Paper sx={{ p: 4, width: '100%' }}>
        <Typography variant="h5" component="h2" gutterBottom align="center">
          Adminlar ro'yxati
        </Typography>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>ID</TableCell>
                <TableCell>Ism</TableCell>
                <TableCell>Email</TableCell>
                <TableCell>Rol</TableCell>
                <TableCell>Amallar</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {paginatedAdmins.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} align="center">
                    Adminlar topilmadi.
                  </TableCell>
                </TableRow>
              ) : (
                paginatedAdmins.map((admin, index) => (
                  <TableRow key={admin.id}>
                    <TableCell>{(page - 1) * itemsPerPage + index + 1}</TableCell>
                    <TableCell>{admin.name}</TableCell>
                    <TableCell>{admin.email}</TableCell>
                    <TableCell>{admin.role}</TableCell>
                    <TableCell>
                      {admin.role !== 'superadmin' && (
                        <IconButton onClick={() => handleDeleteAdmin(admin.id)} color="error">
                          <DeleteIcon />
                        </IconButton>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3, mb: 2, p: 1 }}>
          <Pagination
            count={Math.ceil(admins.length / itemsPerPage)}
            page={page}
            onChange={handlePageChange}
            color="primary"
          />
        </Box>
      </Paper>
    </Box>
  );
};

export default RegisterAdmin;