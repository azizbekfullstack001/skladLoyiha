import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Pagination,
  Button,
  Modal,
  TextField,
  CircularProgress,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material';
import CloudDownloadIcon from '@mui/icons-material/CloudDownload';
import { useForm, SubmitHandler } from 'react-hook-form';
import { toast } from 'react-toastify';
import { db } from '../firebase';
import {
  collection,
  query,
  orderBy,
  doc,
  updateDoc,
  addDoc,
  getDocs,
  where,
  deleteDoc,
  onSnapshot,
} from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { IProduct } from '../models/ProductModel';
import { getAuth } from "firebase/auth";

// Fayllar uchun kutubxonalar
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

// Modal stili
const style = {
  position: 'absolute' as 'absolute',
  top: '50%',
  left: '50%',
  transform: 'translate(-50%, -50%)',
  width: { xs: '90%', md: 400 },
  bgcolor: 'background.paper',
  borderRadius: '12px',
  boxShadow: 24,
  p: 4,
  display: 'flex',
  flexDirection: 'column',
  gap: '16px',
  outline: 'none',
};

// Forma ma'lumotlari uchun model
interface ISaleFormInput {
  quantity_to_sell: number;
  price: number;
  payment_type: 'Naqd' | 'Plastik' | 'Click' | 'Perechestleniye';
  client_name: string;
  client_phone: string;
}

// Guruhlangan mahsulot modeli
interface IProductGrouped {
  key: string;
  type: string;
  length: number;
  width?: number | null;
  height?: number | null;
  diameter?: number | null;
  total_quantity: number;
  total_cubic_meter: number;
  productIds: string[];
}

interface ISoldProduct {
  productType: string;
  length: number;
  width?: number | null;
  height?: number | null;
  diameter?: number | null;
  quantity: number;
  price: number;
  totalPrice: number;
  paymentType: string;
  clientName: string;
  clientPhone: string;
  soldCubicMeter: number;
  soldAt: number;
  soldBy?: string;
}

const Sales: React.FC = () => {
  const [products, setProducts] = useState<IProductGrouped[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const itemsPerPage = 10;
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<IProductGrouped | null>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);
  const [downloadPeriod, setDownloadPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('daily');
  const [filterType, setFilterType] = useState<'All' | 'Taxta' | 'Bolor'>('All');
  const navigate = useNavigate();

  const auth = getAuth();
  const user = auth.currentUser;

  const { register, handleSubmit, formState: { errors }, reset } = useForm<ISaleFormInput>();

  const fetchProducts = () => {
    setLoading(true);

    const productsQuery = query(collection(db, "products"), orderBy("createdAt", "desc"));

    const unsubscribe = onSnapshot(productsQuery, (snapshot) => {
      const allProducts = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as IProduct[];

      const groupedProducts: { [key: string]: IProductGrouped } = {};
      allProducts.forEach(product => {
        const key = `${product.type}-${product.length}-${product.width || 'null'}-${product.height || 'null'}-${(product as any).diameter || 'null'}`;
        if (!groupedProducts[key]) {
          groupedProducts[key] = {
            key: key,
            type: product.type,
            length: product.length,
            width: product.width || null,
            height: product.height || null,
            diameter: (product as any).diameter || null,
            total_quantity: 0,
            total_cubic_meter: 0,
            productIds: []
          };
        }
        groupedProducts[key].total_quantity += product.quantity;
        groupedProducts[key].total_cubic_meter += product.cubic_meter;
        groupedProducts[key].productIds.push(product.id);
      });

      setProducts(Object.values(groupedProducts).filter(p => p.total_quantity > 0));
      setLoading(false);
    });

    return () => unsubscribe();
  };

  useEffect(() => {
    const unsubscribe = fetchProducts();
    return () => unsubscribe();
  }, []);

  const handleOpenModal = (product: IProductGrouped) => {
    setSelectedProduct(product);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedProduct(null);
    reset();
  };

  const onSubmit: SubmitHandler<ISaleFormInput> = async (data) => {
    setFormLoading(true);
    if (!selectedProduct) {
      toast.error("Mahsulot tanlanmagan. Iltimos, mahsulotni qayta tanlang!");
      setFormLoading(false);
      return;
    }

    const quantity = parseInt(String(data.quantity_to_sell));
    const totalPrice = parseInt(String(data.price));

    if (quantity <= 0 || quantity > selectedProduct.total_quantity) {
      toast.error(`Kechirasiz, omborda faqat ${selectedProduct.total_quantity} dona mahsulot qolgan!`);
      setFormLoading(false);
      return;
    }

    try {
      const soldCubicMeter = (selectedProduct.total_cubic_meter / selectedProduct.total_quantity) * quantity;

      const soldProductData: { [key: string]: any } = {
        productType: selectedProduct.type,
        length: selectedProduct.length,
        quantity: quantity,
        price: totalPrice / quantity,
        totalPrice: totalPrice,
        paymentType: data.payment_type,
        clientName: data.client_name,
        clientPhone: data.client_phone,
        soldCubicMeter: parseFloat(soldCubicMeter.toFixed(2)),
        soldAt: Date.now(),
        soldBy: user ? user.email : "Noma'lum xodim",
      };

      if (selectedProduct.type === 'Taxta') {
        soldProductData.width = selectedProduct.width;
        soldProductData.height = selectedProduct.height;
      } else if (selectedProduct.type === 'Bolor') {
        soldProductData.diameter = selectedProduct.diameter;
      }

      await addDoc(collection(db, "sold_products"), soldProductData);

      let remainingQuantityToSell = quantity;

      const productsRef = collection(db, "products");
      const q = query(productsRef, where("type", "==", selectedProduct.type), orderBy("createdAt"));
      const querySnapshot = await getDocs(q);

      const productsToUpdate = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as IProduct[];

      for (const product of productsToUpdate) {
        if (remainingQuantityToSell === 0) break;

        const currentQuantity = product.quantity;
        if (currentQuantity <= remainingQuantityToSell) {
          await deleteDoc(doc(db, "products", product.id));
          remainingQuantityToSell -= currentQuantity;
        } else {
          const newQuantity = currentQuantity - remainingQuantityToSell;
          const newCubicMeter = (product.cubic_meter / currentQuantity) * newQuantity;
          await updateDoc(doc(db, "products", product.id), {
            quantity: newQuantity,
            cubic_meter: newCubicMeter,
          });
          remainingQuantityToSell = 0;
        }
      }

      toast.success(`${quantity} dona mahsulot muvaffaqiyatli sotildi! Umumiy summa: ${totalPrice.toLocaleString()} so'm`);
      handleCloseModal();
    } catch (e) {
      console.error("Sotishda xato yuz berdi:", e);
      toast.error("Sotish amali bajarilmadi!");
    } finally {
      setFormLoading(false);
    }
  };

  const handlePageChange = (event: React.ChangeEvent<unknown>, value: number) => {
    setPage(value);
  };
  
  const filteredProducts = products.filter(product => {
    if (filterType === 'All') return true;
    return product.type === filterType;
  });

  const paginatedProducts = filteredProducts.slice((page - 1) * itemsPerPage, page * itemsPerPage);

  const getSalesDataByPeriod = async (period: 'daily' | 'weekly' | 'monthly' | 'yearly') => {
    let startTime;
    const today = new Date();
    
    switch (period) {
      case 'daily':
        startTime = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
        break;
      case 'weekly':
        startTime = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay()).getTime();
        break;
      case 'monthly':
        startTime = new Date(today.getFullYear(), today.getMonth(), 1).getTime();
        break;
      case 'yearly':
        startTime = new Date(today.getFullYear(), 0, 1).getTime();
        break;
    }

    const salesRef = collection(db, "sold_products");
    const q = query(salesRef, where("soldAt", ">=", startTime));
    const querySnapshot = await getDocs(q);
    const salesData = querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as ISoldProduct[];
    return salesData;
  };

  const getRemainingProducts = async () => {
    const productsRef = collection(db, "products");
    const q = query(productsRef);
    const querySnapshot = await getDocs(q);
    const productData = querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as IProduct[];
    return productData;
  };

  const handleDownloadExcel = async () => {
    const salesData = await getSalesDataByPeriod(downloadPeriod);
    const dataForSalesSheet = salesData.map(sale => {
      const row: any = {
        "ID": sale.id,
        "Mahsulot nomi": sale.productType,
        "Uzunligi (m)": sale.length,
        "Sotilgan soni (dona)": sale.quantity,
        "Sotilgan hajmi (m³)": sale.soldCubicMeter,
        "Narxi (dona)": sale.price,
        "Umumiy narxi": sale.totalPrice,
        "To'lov turi": sale.paymentType,
        "Mijoz ismi": sale.clientName,
        "Mijoz telefoni": sale.clientPhone,
        "Sotilgan vaqti": new Date(sale.soldAt).toLocaleString(),
        "Mas'ul shaxs": sale.soldBy || "Noma'lum",
      };
      if (sale.productType === 'Taxta') {
        row["Eni (sm)"] = sale.width;
        row["Balandligi (sm)"] = sale.height;
      } else if (sale.productType === 'Bolor') {
        row["Diametri (sm)"] = sale.diameter;
      }
      return row;
    });

    const remainingProductsData = await getRemainingProducts();
    const groupedRemainingProducts: { [key: string]: IProductGrouped } = {};
    remainingProductsData.forEach(product => {
      const key = `${product.type}-${product.length}-${product.width || 'null'}-${product.height || 'null'}-${(product as any).diameter || 'null'}`;
      if (!groupedRemainingProducts[key]) {
        groupedRemainingProducts[key] = {
          key: key,
          type: product.type,
          length: product.length,
          width: product.width || null,
          height: product.height || null,
          diameter: (product as any).diameter || null,
          total_quantity: 0,
          total_cubic_meter: 0,
          productIds: []
        };
      }
      groupedRemainingProducts[key].total_quantity += product.quantity;
      groupedRemainingProducts[key].total_cubic_meter += product.cubic_meter;
    });

    const dataForRemainingSheet = Object.values(groupedRemainingProducts).map(product => ({
      "Mahsulot nomi": product.type,
      "Uzunligi (m)": product.length,
      "Eni (sm)": product.width,
      "Balandligi (sm)": product.height,
      "Omborda qolgan soni (dona)": product.total_quantity,
      "Omborda qolgan hajmi (m³)": product.total_cubic_meter.toFixed(2)
    }));

    const wsSales = XLSX.utils.json_to_sheet(dataForSalesSheet);
    const wsRemaining = XLSX.utils.json_to_sheet(dataForRemainingSheet);

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, wsSales, "Sotilgan mahsulotlar");
    XLSX.utils.book_append_sheet(wb, wsRemaining, "Omborda qolganlar");

    const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const data = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8' });

    const periodName = downloadPeriod === 'daily' ? 'Kunlik' : downloadPeriod === 'weekly' ? 'Haftalik' : downloadPeriod === 'monthly' ? 'Oylik' : 'Yillik';
    saveAs(data, `${periodName}_savdo_va_qoldiq_hisoboti.xlsx`);
    setIsDownloadModalOpen(false);
    toast.success("Excel hisoboti yuklab olindi!");
  };

  const handleDownloadPdf = () => {
    toast.info("PDF yuklab olish funksiyasi tez orada qo'shiladi.");
  };

  const renderTable = () => {
    const filteredProducts = products.filter(product => {
      if (filterType === 'All') return true;
      return product.type === filterType;
    });
    const paginatedProducts = filteredProducts.slice((page - 1) * itemsPerPage, page * itemsPerPage);

    if (filterType === 'Taxta') {
      return (
        <TableContainer sx={{ flexGrow: 1, overflowY: 'auto', width: '100%' }}>
          <Table stickyHeader aria-label="sticky table" sx={{ minWidth: 700 }}>
            <TableHead>
              <TableRow>
                <TableCell>ID</TableCell>
                <TableCell>Nomi</TableCell>
                <TableCell>Uzunligi (m)</TableCell>
                <TableCell>Eni (sm)</TableCell>
                <TableCell>Balandligi (sm)</TableCell>
                <TableCell>Jami soni (dona)</TableCell>
                <TableCell>Jami hajmi (m³)</TableCell>
                <TableCell>Amallar</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {!loading && paginatedProducts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} align="center">
                    Sotuvda "Taxta" mahsuloti mavjud emas.
                  </TableCell>
                </TableRow>
              ) : (
                paginatedProducts.map((product, index) => (
                  <TableRow
                    key={product.key}
                    sx={{
                      backgroundColor: '#ffe0b2',
                      '&:hover': {
                        backgroundColor: '#ffcc80',
                        transition: 'background-color 0.3s ease',
                      },
                    }}
                  >
                    <TableCell>{(page - 1) * itemsPerPage + index + 1}</TableCell>
                    <TableCell>{product.type}</TableCell>
                    <TableCell>{product.length}</TableCell>
                    <TableCell>{product.width}</TableCell>
                    <TableCell>{product.height}</TableCell>
                    <TableCell>{product.total_quantity}</TableCell>
                    <TableCell>{product.total_cubic_meter.toFixed(2)}</TableCell>
                    <TableCell>
                      <Button variant="contained" color="success" onClick={() => handleOpenModal(product)}>Sotish</Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      );
    } else if (filterType === 'Bolor') {
      return (
        <TableContainer sx={{ flexGrow: 1, overflowY: 'auto', width: '100%' }}>
          <Table stickyHeader aria-label="sticky table" sx={{ minWidth: 700 }}>
            <TableHead>
              <TableRow>
                <TableCell>ID</TableCell>
                <TableCell>Nomi</TableCell>
                <TableCell>Uzunligi (m)</TableCell>
                <TableCell>Diametri (sm)</TableCell>
                <TableCell>Jami soni (dona)</TableCell>
                <TableCell>Jami hajmi (m³)</TableCell>
                <TableCell>Amallar</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {!loading && paginatedProducts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} align="center">
                    Sotuvda "Bolor" mahsuloti mavjud emas.
                  </TableCell>
                </TableRow>
              ) : (
                paginatedProducts.map((product, index) => (
                  <TableRow
                    key={product.key}
                    sx={{
                      backgroundColor: '#c8e6c9',
                      '&:hover': {
                        backgroundColor: '#a5d6a7',
                        transition: 'background-color 0.3s ease',
                      },
                    }}
                  >
                    <TableCell>{(page - 1) * itemsPerPage + index + 1}</TableCell>
                    <TableCell>{product.type}</TableCell>
                    <TableCell>{product.length}</TableCell>
                    <TableCell>{product.diameter}</TableCell>
                    <TableCell>{product.total_quantity}</TableCell>
                    <TableCell>{product.total_cubic_meter.toFixed(2)}</TableCell>
                    <TableCell>
                      <Button variant="contained" color="success" onClick={() => handleOpenModal(product)}>Sotish</Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      );
    } else {
      // Barcha mahsulotlar uchun umumiy jadval
      return (
        <TableContainer sx={{ flexGrow: 1, overflowY: 'auto', width: '100%' }}>
          <Table stickyHeader aria-label="sticky table" sx={{ minWidth: 700 }}>
            <TableHead>
              <TableRow>
                <TableCell>ID</TableCell>
                <TableCell>Nomi</TableCell>
                <TableCell>O'lchami</TableCell>
                <TableCell>Jami soni (dona)</TableCell>
                <TableCell>Jami hajmi (m³)</TableCell>
                <TableCell>Amallar</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {!loading && paginatedProducts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} align="center">
                    Sotuvda mahsulot mavjud emas.
                  </TableCell>
                </TableRow>
              ) : (
                paginatedProducts.map((product, index) => (
                  <TableRow
                    key={product.key}
                    sx={{
                      backgroundColor: product.type === 'Taxta' ? '#ffe0b2' : '#c8e6c9',
                      '&:hover': {
                        backgroundColor: product.type === 'Taxta' ? '#ffcc80' : '#a5d6a7',
                        transition: 'background-color 0.3s ease',
                      },
                    }}
                  >
                    <TableCell>{(page - 1) * itemsPerPage + index + 1}</TableCell>
                    <TableCell>{product.type}</TableCell>
                    <TableCell>
                      {product.type === 'Taxta'
                        ? `${product.length}m x ${product.width || '-'}sm x ${product.height || '-'}sm`
                        : `${product.length}m x ${product.diameter || '-'}sm (diametr)`}
                    </TableCell>
                    <TableCell>{product.total_quantity}</TableCell>
                    <TableCell>{product.total_cubic_meter.toFixed(2)}</TableCell>
                    <TableCell>
                      <Button variant="contained" color="success" onClick={() => handleOpenModal(product)}>Sotish</Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      );
    }
  };

  return (
    <Box sx={{ p: 2, width: '100%', backgroundColor: '#f0f0f0', minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <Box sx={{ width: '100%', maxWidth: '1200px', my: 4, mx: 'auto' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h4" gutterBottom>
            Mahsulotlarni sotish
          </Typography>
          <Box>
            <Button
              variant="outlined"
              color="primary"
              startIcon={<CloudDownloadIcon />}
              onClick={() => setIsDownloadModalOpen(true)}
              sx={{ mr: 2 }}
            >
              Savdo hisoboti
            </Button>
            <Button variant="contained" onClick={() => navigate('/sold-products')}>
              Sotilgan mahsulotlar
            </Button>
          </Box>
        </Box>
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
          
          <FormControl sx={{ m: 2, minWidth: 200 }}>
            <InputLabel id="filter-type-label">Mahsulot turini tanlash</InputLabel>
            <Select
              labelId="filter-type-label"
              value={filterType}
              label="Mahsulot turini tanlash"
              onChange={(e) => setFilterType(e.target.value as 'All' | 'Taxta' | 'Bolor')}
            >
              <MenuItem value="All">Barchasi</MenuItem>
              <MenuItem value="Taxta">Taxta</MenuItem>
              <MenuItem value="Bolor">Bolor</MenuItem>
            </Select>
          </FormControl>
          
          {renderTable()}

          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3, mb: 2, p: 1 }}>
            <Pagination
              count={Math.ceil(products.length / itemsPerPage)}
              page={page}
              onChange={handlePageChange}
              color="primary"
            />
          </Box>
        </Paper>
      </Box>
      <Modal open={isDownloadModalOpen} onClose={() => setIsDownloadModalOpen(false)}>
        <Box sx={style}>
          <Typography variant="h6" component="h2">Savdo hisobotini yuklab olish</Typography>
          <FormControl fullWidth>
            <InputLabel>Davrni tanlang</InputLabel>
            <Select
              value={downloadPeriod}
              onChange={(e) => setDownloadPeriod(e.target.value as 'daily' | 'weekly' | 'monthly' | 'yearly')}
              label="Davrni tanlang"
            >
              <MenuItem value="daily">Kunlik</MenuItem>
              <MenuItem value="weekly">Haftalik</MenuItem>
              <MenuItem value="monthly">Oylik</MenuItem>
              <MenuItem value="yearly">Yillik</MenuItem>
            </Select>
          </FormControl>
          <Button
            variant="contained"
            color="success"
            onClick={handleDownloadExcel}
            startIcon={<CloudDownloadIcon />}
            sx={{ mt: 2 }}
          >
            Excel formatida yuklab olish
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={handleDownloadPdf}
            startIcon={<CloudDownloadIcon />}
            sx={{ mt: 1 }}
            disabled
          >
            PDF formatida yuklab olish (Tez orada)
          </Button>
        </Box>
      </Modal>

      <Modal open={isModalOpen} onClose={handleCloseModal}>
        <Box sx={style}>
          <Typography variant="h6" component="h2" align="center">
            Mahsulot sotish
          </Typography>
          {selectedProduct && (
            <Typography variant="body1" align="center">
              **{selectedProduct.type}**: {selectedProduct.length}m x {selectedProduct.width || '-'}sm x {selectedProduct.height || '-'}sm
              <br />
              Mavjud: {selectedProduct.total_quantity} dona
            </Typography>
          )}
          <Box component="form" onSubmit={handleSubmit(onSubmit)} sx={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <TextField
              margin="normal"
              required
              fullWidth
              label="Sotish soni (dona)"
              type="number"
              inputProps={{ min: 1, max: selectedProduct?.total_quantity, step: "1" }}
              {...register("quantity_to_sell", {
                required: "Majburiy maydon!",
                validate: value => parseInt(String(value)) <= (selectedProduct?.total_quantity || 0) || `Kechirasiz, omborda faqat ${selectedProduct?.total_quantity} dona mahsulot qolgan!`
              })}
              error={!!errors.quantity_to_sell}
              helperText={errors.quantity_to_sell?.message}
            />
            <TextField
              margin="normal"
              required
              fullWidth
              label="Narxi (umumiy, so'mda)"
              type="number"
              inputProps={{ min: 0, step: "1" }}
              {...register("price", { required: "Majburiy maydon!" })}
              error={!!errors.price}
              helperText={errors.price?.message}
            />
            <FormControl fullWidth margin="normal" required>
              <InputLabel id="payment-type-label">To'lov turi</InputLabel>
              <Select
                labelId="payment-type-label"
                label="To'lov turi"
                defaultValue=""
                {...register("payment_type", { required: "Majburiy maydon!" })}
                error={!!errors.payment_type}
              >
                <MenuItem value="Naqd">Naqd</MenuItem>
                <MenuItem value="Plastik">Plastik</MenuItem>
                <MenuItem value="Click">Click</MenuItem>
                <MenuItem value="Perechestleniye">Perechestleniye</MenuItem>
              </Select>
            </FormControl>
            <TextField
              margin="normal"
              required
              fullWidth
              label="Mijozning ismi"
              type="text"
              {...register("client_name", { required: "Majburiy maydon!" })}
              error={!!errors.client_name}
              helperText={errors.client_name?.message}
            />
            <TextField
              margin="normal"
              required
              fullWidth
              label="Mijozning telefon raqami"
              type="tel"
              {...register("client_phone", { required: "Majburiy maydon!" })}
              error={!!errors.client_phone}
              helperText={errors.client_phone?.message}
            />
            <Button type="submit" fullWidth variant="contained" color="success" disabled={formLoading}>
              {formLoading ? <CircularProgress size={24} color="inherit" /> : "Sotish"}
            </Button>
          </Box>
        </Box>
      </Modal>
    </Box>
  );
};

export default Sales;