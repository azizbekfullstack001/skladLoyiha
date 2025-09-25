import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Paper,
  Modal,
  TextField,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Pagination,
  IconButton,
  CircularProgress,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Card,
  CardContent,
  Grid,
} from '@mui/material';
import { keyframes } from '@mui/system';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import CloudDownloadIcon from '@mui/icons-material/CloudDownload';
import { useForm, SubmitHandler, Controller } from 'react-hook-form';
import { db } from '../firebase';
import {
  collection,
  getDocs,
  orderBy,
  query,
  doc,
  deleteDoc,
  updateDoc,
  where,
  onSnapshot,
  addDoc
} from 'firebase/firestore';
import { toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { useModal } from '../context/ModalContext';
import { useUser } from '../context/UserContext';
import { useAuth } from '../context/AuthContext';
import { IProduct } from '../models/ProductModel';

// Fayllar uchun kutubxonalar
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

// Boshqa o'zgarmaslar va funksiyalar
const style = {
  position: 'absolute' as 'absolute',
  top: '50%',
  left: '50%',
  transform: 'translate(-50%, -50%)',
  width: { xs: '90%', sm: 600 },
  maxHeight: { xs: '90vh', sm: '80vh' },
  overflowY: 'auto',
  bgcolor: 'background.paper',
  borderRadius: '12px',
  boxShadow: 24,
  p: 4,
  display: 'flex',
  flexDirection: 'column',
  gap: '16px',
  outline: 'none',
};

const fadeIn = keyframes`
  from {
    opacity: 0;
    transform: translateY(-20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
`;

// Forma ma'lumotlari uchun model
interface IFormInput {
  productType: 'Bolor' | 'Taxta' | '';
  productName: string;
  length: string;
  width?: string;
  height?: string;
  diameter?: string;
  quantity: string;
  car_number: string;
}

interface IUser {
  uid: string;
  email: string;
  role: string;
}

interface ISoldProduct {
  productName: string;
  productType: string;
  length: number;
  width?: number;
  height?: number;
  diameter?: number;
  quantity: number;
  price: number;
  totalPrice: number;
  paymentType: string;
  clientName: string;
  clientPhone: string;
  soldCubicMeter: number;
  soldAt: number;
}

const Dashboard: React.FC = () => {
  const { isModalOpen, openModal, closeModal } = useModal();
  const { currentUser: userWithRole } = useUser();
  const { currentUser: authUser } = useAuth();
  const [products, setProducts] = useState<IProduct[]>([]);
  const [users, setUsers] = useState<IUser[]>([]);
  const [page, setPage] = useState(1);
  const itemsPerPage = 10;
  const [editProductId, setEditProductId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [formLoading, setFormLoading] = useState(false);

  const [dailyTotalSales, setDailyTotalSales] = useState(0);
  const [weeklyTotalSales, setWeeklyTotalSales] = useState(0);
  const [monthlyTotalSales, setMonthlyTotalSales] = useState(0);
  const [yearlyTotalSales, setYearlyTotalSales] = useState(0);
  const [salesLoading, setSalesLoading] = useState(false);
  const [filterType, setFilterType] = useState<'All' | 'Taxta' | 'Bolor'>('All');

  const { register, handleSubmit, reset, watch, formState: { errors }, setValue, control } = useForm<IFormInput>();

  const productType = watch('productType');

  const fetchUsers = async () => {
    try {
      const usersCollection = collection(db, "users");
      const usersSnapshot = await getDocs(usersCollection);
      const usersList = usersSnapshot.docs.map(doc => ({
        uid: doc.id,
        ...doc.data(),
      })) as IUser[];
      setUsers(usersList);
    } catch (e) {
      console.error("Foydalanuvchilarni yuklashda xato:", e);
    }
  };

  const fetchProducts = () => {
    setLoading(true);

    const productsQuery = query(collection(db, "products"), orderBy("createdAt", "desc"));

    const unsubscribe = onSnapshot(productsQuery, (snapshot) => {
        const productList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as IProduct[];
        setProducts(productList);
        setLoading(false);
    });

    return () => unsubscribe();
  };

  const fetchSalesData = async () => {
    setSalesLoading(true);
    try {
      const today = new Date();

      const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
      const startOfWeek = startOfDay - (7 * 24 * 60 * 60 * 1000);
      const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1).getTime();
      const startOfYear = new Date(today.getFullYear(), 0, 1).getTime();

      const salesRef = collection(db, "sold_products");

      const [dailySnapshot, weeklySnapshot, monthlySnapshot, yearlySnapshot] = await Promise.all([
        getDocs(query(salesRef, where("soldAt", ">=", startOfDay))),
        getDocs(query(salesRef, where("soldAt", ">=", startOfWeek))),
        getDocs(query(salesRef, where("soldAt", ">=", startOfMonth))),
        getDocs(query(salesRef, where("soldAt", ">=", startOfYear))),
      ]);

      let dailyTotal = 0;
      dailySnapshot.forEach(doc => {
        const data = doc.data() as ISoldProduct;
        dailyTotal += data.totalPrice;
      });

      let weeklyTotal = 0;
      weeklySnapshot.forEach(doc => {
        const data = doc.data() as ISoldProduct;
        weeklyTotal += data.totalPrice;
      });

      let monthlyTotal = 0;
      monthlySnapshot.forEach(doc => {
        const data = doc.data() as ISoldProduct;
        monthlyTotal += data.totalPrice;
      });

      let yearlyTotal = 0;
      yearlySnapshot.forEach(doc => {
        const data = doc.data() as ISoldProduct;
        yearlyTotal += data.totalPrice;
      });

      setDailyTotalSales(dailyTotal);
      setWeeklyTotalSales(weeklyTotal);
      setMonthlyTotalSales(monthlyTotal);
      setYearlyTotalSales(yearlyTotal);

    } catch (e) {
      console.error("Savdo ma'lumotlarini yuklashda xato:", e);
      toast.error("Savdo ma'lumotlari yuklanmadi!");
    } finally {
      setSalesLoading(false);
    }
  };

  useEffect(() => {
    const unsubscribe = fetchProducts();
    fetchSalesData();
    if (userWithRole?.role === 'superadmin') {
      fetchUsers();
    }
    return () => unsubscribe();
  }, [userWithRole]);

  const getCreatorEmail = (creatorId: string) => {
    const creator = users.find(user => user.uid === creatorId);
    return creator ? creator.email : "Noma'lum foydalanuvchi";
  };

  const handleModalClose = () => {
    closeModal();
    reset();
    setEditProductId(null);
  };

  const onSubmit: SubmitHandler<IFormInput> = async (data) => {
    setFormLoading(true);
    try {
      let cubicMeter = 0;
      const lengthInMeters = parseFloat(data.length) || 0;
      const quantity = parseInt(data.quantity) || 0;

      const newProduct: { [key: string]: any } = {
        productType: data.productType,
        productName: data.productName,
        length: lengthInMeters,
        quantity: quantity,
        cubic_meter: 0,
        createdAt: Date.now(),
        creatorId: authUser?.uid,
        car_number: data.car_number,
      };

      if (data.productType === 'Taxta') {
        const widthInMeters = (parseFloat(data.width || '0') / 100) || 0;
        const heightInMeters = (parseFloat(data.height || '0') / 100) || 0;
        cubicMeter = lengthInMeters * widthInMeters * heightInMeters * quantity;
        newProduct.width = parseFloat(data.width!);
        newProduct.height = parseFloat(data.height!);
      } else if (data.productType === 'Bolor') {
        const radiusInMeters = (parseFloat(data.diameter || '0') / 200) || 0;
        cubicMeter = Math.PI * Math.pow(radiusInMeters, 2) * lengthInMeters * quantity;
        newProduct.diameter = parseFloat(data.diameter!);
      }

      newProduct.cubic_meter = cubicMeter;

      if (editProductId) {
        const productDocRef = doc(db, "products", editProductId);
        await updateDoc(productDocRef, newProduct);
        toast.success("Mahsulot muvaffaqiyatli tahrirlandi!");
      } else {
        await addDoc(collection(db, "products"), newProduct);
        toast.success("Mahsulot muvaffaqiyatli qo'shildi!");
      }

      handleModalClose();
    } catch (e) {
      console.error("Operatsiyada xato yuz berdi:", e);
      toast.error("Amal bajarilmadi!");
    } finally {
      setFormLoading(false);
    }
  };

  const handleEdit = (product: IProduct) => {
    setEditProductId(product.id);
    setValue('productType', product.productType);
    setValue('productName', product.productName);
    setValue('length', String(product.length));
    setValue('quantity', String(product.quantity));
    setValue('car_number', product.car_number);

    if (product.productType === 'Taxta') {
      setValue('width', String(product.width || ''));
      setValue('height', String(product.height || ''));
      setValue('diameter', '');
    } else if (product.productType === 'Bolor') {
      setValue('diameter', String(product.diameter || ''));
      setValue('width', '');
      setValue('height', '');
    }
    openModal();
  };

  const handleDelete = async (productId: string) => {
    setLoading(true);
    try {
      await deleteDoc(doc(db, "products", productId));
      toast.success("Mahsulot o'chirildi!");
    } catch (e) {
      console.error("Mahsulotni o'chirishda xato:", e);
      toast.error("Mahsulotni o'chirishda xato yuz berdi!");
    } finally {
      setLoading(false);
    }
  };

  const handlePageChange = (event: React.ChangeEvent<unknown>, value: number) => {
    setPage(value);
  };

  const filteredProducts = products.filter(product => {
    if (filterType === 'All') return true;
    return product.productType === filterType;
  });

  const paginatedProducts = filteredProducts.slice((page - 1) * itemsPerPage, page * itemsPerPage);

  const handleDownloadExcel = () => {
    const productsData = products.map(product => {
      const row: any = {
        "ID": product.id,
        "Mahsulot nomi": product.productName,
        "Mahsulot turi": product.productType,
        "Uzunligi (m)": product.length,
        "Dona": product.quantity,
        "Hajmi (m³)": product.cubic_meter.toFixed(2),
        "Avtomobil raqami": product.car_number,
        "Kim tomonidan kiritilgan": product.creatorId ? getCreatorEmail(product.creatorId) : "Noma'lum",
        "Kiritilgan vaqti": new Date(product.createdAt).toLocaleString(),
      };

      if (product.productType === 'Taxta') {
        row["Eni (sm)"] = product.width || '-';
        row["Balandligi (sm)"] = product.height || '-';
        delete row["Diametri (sm)"];
      } else if (product.productType === 'Bolor') {
        delete row["Eni (sm)"];
        delete row["Balandligi (sm)"];
        row["Diametri (sm)"] = (product as any).diameter || '-';
      }
      return row;
    });

    const ws = XLSX.utils.json_to_sheet(productsData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Mahsulotlar hisoboti");
    const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const data = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8' });

    saveAs(data, `Ombor_hisoboti_${new Date().toLocaleDateString()}.xlsx`);
    toast.success("Excel hisoboti yuklab olindi!");
  };

  return (
    <Box
      sx={{
        p: 2,
        width: '100%',
        backgroundColor: '#f0f0f0',
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center'
      }}
    >
      <Box sx={{ width: '100%', maxWidth: '1200px', my: 4, mx: 'auto' }}>
        <Typography variant="h4" gutterBottom>
          Boshqaruv Paneli
        </Typography>

        <Grid container spacing={3} sx={{
          mb: 4,
          position: 'sticky',
          top: '16px',
          zIndex: 1000,
          backgroundColor: '#f0f0f0',
          py: 2
        }}>
          <Grid item xs={12} sm={6} md={3}>
            <Card sx={{ minHeight: 150, display: 'flex', alignItems: 'center' }}>
              <CardContent>
                <Typography variant="h6" color="text.secondary" gutterBottom>
                  Bugungi savdolar
                </Typography>
                {salesLoading ? (
                  <CircularProgress />
                ) : (
                  <Typography variant="h5" component="div">
                    {dailyTotalSales.toLocaleString()} so'm
                  </Typography>
                )}
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Card sx={{ minHeight: 150, display: 'flex', alignItems: 'center' }}>
              <CardContent>
                <Typography variant="h6" color="text.secondary" gutterBottom>
                  Haftalik savdolar
                </Typography>
                {salesLoading ? (
                  <CircularProgress />
                ) : (
                  <Typography variant="h5" component="div">
                    {weeklyTotalSales.toLocaleString()} so'm
                  </Typography>
                )}
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Card sx={{ minHeight: 150, display: 'flex', alignItems: 'center' }}>
              <CardContent>
                <Typography variant="h6" color="text.secondary" gutterBottom>
                  Oylik savdolar
                </Typography>
                {salesLoading ? (
                  <CircularProgress />
                ) : (
                  <Typography variant="h5" component="div">
                    {monthlyTotalSales.toLocaleString()} so'm
                  </Typography>
                )}
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Card sx={{ minHeight: 150, display: 'flex', alignItems: 'center' }}>
              <CardContent>
                <Typography variant="h6" color="text.secondary" gutterBottom>
                  Yillik savdolar
                </Typography>
                {salesLoading ? (
                  <CircularProgress />
                ) : (
                  <Typography variant="h5" component="div">
                    {yearlyTotalSales.toLocaleString()} so'm
                  </Typography>
                )}
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        <Box sx={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', mb: 2 }}>
          {userWithRole?.role === 'superadmin' && (
            <Button
              variant="outlined"
              color="primary"
              startIcon={<CloudDownloadIcon />}
              onClick={handleDownloadExcel}
              sx={{ mr: 2 }}
            >
              Hisobot yuklab olish
            </Button>
          )}
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => { reset(); setEditProductId(null); openModal(); }}
            sx={{ mr: 2 }}
          >
            Mahsulot qo'shish
          </Button>
          <FormControl sx={{ minWidth: 200 }}>
            <InputLabel id="filter-type-label">Filtr (nomi bo'yicha)</InputLabel>
            <Select
              labelId="filter-type-label"
              value={filterType}
              label="Filtr (nomi bo'yicha)"
              onChange={(e) => setFilterType(e.target.value as 'All' | 'Taxta' | 'Bolor')}
            >
              <MenuItem value="All">Barchasi</MenuItem>
              <MenuItem value="Taxta">Taxta</MenuItem>
              <MenuItem value="Bolor">Bolor</MenuItem>
            </Select>
          </FormControl>
        </Box>

        <Modal open={isModalOpen} onClose={handleModalClose}>
          <Box sx={style}>
            <Typography id="modal-title" variant="h5" component="h2" align="center" sx={{ mb: 2, fontWeight: 'bold' }}>
              {editProductId ? "Mahsulotni tahrirlash" : "Yangi mahsulot qo'shish"}
            </Typography>
            <Box component="form" onSubmit={handleSubmit(onSubmit)} sx={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

              <FormControl fullWidth margin="normal">
                <InputLabel id="product-type-label">Mahsulot turi</InputLabel>
                <Controller
                  name="productType"
                  control={control}
                  rules={{ required: "Majburiy maydon!" }}
                  render={({ field }) => (
                    <Select
                      labelId="product-type-label"
                      label="Mahsulot turi"
                      {...field}
                    >
                      <MenuItem value="Taxta">Taxta</MenuItem>
                      <MenuItem value="Bolor">Bolor</MenuItem>
                    </Select>
                  )}
                />
              </FormControl>

              {productType && (
                <>
                  <TextField
                    margin="normal"
                    fullWidth
                    label="Mahsulot nomi"
                    type="text"
                    {...register("productName", { required: "Majburiy maydon!" })}
                    error={!!errors.productName}
                    helperText={errors.productName?.message}
                  />

                  <FormControl fullWidth margin="normal">
                    <InputLabel id="length-select-label">Uzunligi (m)</InputLabel>
                    <Controller
                      name="length"
                      control={control}
                      rules={{ required: "Majburiy maydon!" }}
                      render={({ field }) => (
                        <Select
                          labelId="length-select-label"
                          label="Uzunligi (m)"
                          {...field}
                        >
                          <MenuItem value={4}>4 metr</MenuItem>
                          <MenuItem value={6}>6 metr</MenuItem>
                        </Select>
                      )}
                    />
                  </FormControl>

                  {productType === 'Taxta' && (
                    <>
                      <TextField
                        margin="normal"
                        fullWidth
                        label="Eni (sm)"
                        type="number"
                        inputProps={{ step: "1" }}
                        {...register("width", {
                          required: "Majburiy maydon!",
                          valueAsNumber: true,
                          validate: value => !isNaN(value) || "Raqam kiriting"
                        })}
                        error={!!errors.width}
                        helperText={errors.width?.message}
                      />
                      <TextField
                        margin="normal"
                        fullWidth
                        label="Balandligi (sm)"
                        type="number"
                        inputProps={{ step: "1" }}
                        {...register("height", {
                          required: "Majburiy maydon!",
                          valueAsNumber: true,
                          validate: value => !isNaN(value) || "Raqam kiriting"
                        })}
                        error={!!errors.height}
                        helperText={errors.height?.message}
                      />
                    </>
                  )}

                  {productType === 'Bolor' && (
                    <TextField
                      margin="normal"
                      fullWidth
                      label="Diametri (sm)"
                      type="number"
                      inputProps={{ step: "1" }}
                      {...register("diameter", {
                        required: "Majburiy maydon!",
                        valueAsNumber: true,
                        validate: value => !isNaN(value) || "Raqam kiriting"
                      })}
                      error={!!errors.diameter}
                      helperText={errors.diameter?.message}
                    />
                  )}

                  <TextField
                    margin="normal"
                    fullWidth
                    label="Mahsulot soni (dona)"
                    type="number"
                    inputProps={{ step: "1" }}
                    {...register("quantity", {
                      required: "Majburiy maydon!",
                      min: { value: 1, message: "Kamida 1 dona bo'lishi kerak" }
                    })}
                    error={!!errors.quantity}
                    helperText={errors.quantity?.message}
                  />

                  <TextField
                    margin="normal"
                    fullWidth
                    label="Avtomobil raqami"
                    type="text"
                    {...register("car_number", { required: "Majburiy maydon!" })}
                    error={!!errors.car_number}
                    helperText={errors.car_number?.message}
                  />
                </>
              )}

              <Button type="submit" fullWidth variant="contained" sx={{ mt: 2 }} disabled={formLoading}>
                {formLoading ? <CircularProgress size={24} color="inherit" /> : (editProductId ? "Yangilash" : "Saqlash")}
              </Button>
            </Box>
          </Box>
        </Modal>

        <Box sx={{ mt: 4, width: '100%' }}>
          <Paper sx={{ width: '100%', minHeight: 'calc(100vh - 350px)', display: 'flex', flexDirection: 'column', position: 'relative' }}>
            {loading && (
              <Box
                sx={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: '100%',
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  bgcolor: 'rgba(255, 255, 255, 0.7)',
                  zIndex: 10,
                }}
              >
                <CircularProgress />
              </Box>
            )}
            <TableContainer sx={{ flexGrow: 1, overflowY: 'auto', width: '100%' }}>
              <Table stickyHeader aria-label="sticky table" sx={{ minWidth: 700 }}>
                <TableHead>
                  <TableRow>
                    <TableCell>ID</TableCell>
                    <TableCell>Mahsulot nomi</TableCell>
                    <TableCell>Mahsulot turi</TableCell>
                    <TableCell>Uzunligi (m)</TableCell>
                    <TableCell>Eni (sm)</TableCell>
                    <TableCell>Balandligi (sm)</TableCell>
                    <TableCell>Diametri (sm)</TableCell>
                    <TableCell>Dona</TableCell>
                    <TableCell>Hajmi (m³)</TableCell>
                    <TableCell>Avtomobil raqami</TableCell>
                    {userWithRole?.role === 'superadmin' && (
                      <>
                        <TableCell>Kim tomonidan qo'shilgan</TableCell>
                        <TableCell>Qo'shilgan vaqti</TableCell>
                      </>
                    )}
                    {userWithRole?.role === 'superadmin' && (
                      <TableCell>Amallar</TableCell>
                    )}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {!loading && paginatedProducts.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={13} align="center">
                        Mahsulotlar topilmadi.
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedProducts.map((product, index) => (
                      <TableRow
                        key={product.id}
                        sx={{
                          backgroundColor: product.productType === 'Taxta' ? '#ffe0b2' : '#c8e6c9',
                          '&:hover': {
                            backgroundColor: product.productType === 'Taxta' ? '#ffcc80' : '#a5d6a7',
                            transition: 'background-color 0.3s ease',
                          },
                          animation: `${fadeIn} 0.5s ease-out`,
                        }}
                      >
                        <TableCell>{(page - 1) * itemsPerPage + index + 1}</TableCell>
                        <TableCell>{product.productName}</TableCell>
                        <TableCell>{product.productType}</TableCell>
                        <TableCell>{product.length}</TableCell>
                        <TableCell>{product.width || '-'}</TableCell>
                        <TableCell>{product.height || '-'}</TableCell>
                        <TableCell>{(product as any).diameter || '-'}</TableCell>
                        <TableCell>{product.quantity}</TableCell>
                        <TableCell>{product.cubic_meter.toFixed(2)}</TableCell>
                        <TableCell>{product.car_number}</TableCell>
                        {userWithRole?.role === 'superadmin' && (
                          <>
                            <TableCell>{product.creatorId ? getCreatorEmail(product.creatorId) : "Noma'lum foydalanuvchi"}</TableCell>
                            <TableCell>
                              {new Date(product.createdAt).toLocaleString()}
                            </TableCell>
                          </>
                        )}
                        {userWithRole?.role === 'superadmin' && (
                          <TableCell>
                            <IconButton onClick={() => handleEdit(product)} color="primary">
                              <EditIcon />
                            </IconButton>
                            <IconButton onClick={() => handleDelete(product.id)} color="error">
                              <DeleteIcon />
                            </IconButton>
                          </TableCell>
                        )}
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
            <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3, mb: 2, p: 1 }}>
              <Pagination
                count={Math.ceil(filteredProducts.length / itemsPerPage)}
                page={page}
                onChange={handlePageChange}
                color="primary"
              />
            </Box>
          </Paper>
        </Box>
      </Box>
    </Box>
  );
};

export default Dashboard;