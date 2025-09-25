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
  CircularProgress,
} from '@mui/material';
import { db } from '../firebase';
import { collection, getDocs, query, orderBy } from 'firebase/firestore';
import { toast } from 'react-toastify';

// Sotilgan mahsulotlar uchun model
interface ISoldProduct {
  id: string;
  productType: string;
  length: number;
  width: number;
  height: number;
  quantity: number;
  price: number;
  totalPrice: number;
  paymentType: string;
  clientName: string;
  clientPhone: string;
  soldCubicMeter: string;
  soldAt: number;
}

const SoldProducts: React.FC = () => {
  const [soldProducts, setSoldProducts] = useState<ISoldProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const itemsPerPage = 10;

  const fetchSoldProducts = async () => {
    setLoading(true);
    try {
      const soldProductsCollection = collection(db, "sold_products");
      const q = query(soldProductsCollection, orderBy("soldAt", "desc"));
      const querySnapshot = await getDocs(q);

      const productsList = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      })) as ISoldProduct[];
      setSoldProducts(productsList);
    } catch (e) {
      console.error("Sotilgan mahsulotlarni yuklashda xato:", e);
      toast.error("Sotilgan mahsulotlar yuklanmadi!");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSoldProducts();
  }, []);

  const handlePageChange = (event: React.ChangeEvent<unknown>, value: number) => {
    setPage(value);
  };

  const paginatedProducts = soldProducts.slice((page - 1) * itemsPerPage, page * itemsPerPage);

  return (
    <Box sx={{ p: 2, width: '100%', backgroundColor: '#f0f0f0', minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <Box sx={{ width: '100%', maxWidth: '1200px', my: 4, mx: 'auto' }}>
        <Typography variant="h4" gutterBottom>
          Sotilgan mahsulotlar
        </Typography>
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
                  <TableCell>Turi</TableCell>
                  <TableCell>O'lchami</TableCell>
                  <TableCell>Sotilgan soni (dona)</TableCell>
                  <TableCell>Narxi (dona)</TableCell>
                  <TableCell>Jami narxi</TableCell>
                  <TableCell>To'lov turi</TableCell>
                  <TableCell>Mijoz ismi</TableCell>
                  <TableCell>Mijoz tel</TableCell>
                  <TableCell>Sotilgan vaqti</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {!loading && paginatedProducts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={10} align="center">
                      Sotilgan mahsulotlar mavjud emas.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedProducts.map((product, index) => (
                    <TableRow
                      key={product.id}
                      sx={{
                        backgroundColor: product.productType === 'Taxta' ? '#e0f7fa' : '#e8f5e9',
                        '&:hover': {
                          backgroundColor: product.productType === 'Taxta' ? '#b2ebf2' : '#c8e6c9',
                          transition: 'background-color 0.3s ease',
                        },
                      }}
                    >
                      <TableCell>{(page - 1) * itemsPerPage + index + 1}</TableCell>
                      <TableCell>{product.productType}</TableCell>
                      <TableCell>{product.length}m x {product.width}sm x {product.height}sm</TableCell>
                      <TableCell>{product.quantity}</TableCell>
                      <TableCell>{product.price}</TableCell>
                      <TableCell>{product.totalPrice}</TableCell>
                      <TableCell>{product.paymentType}</TableCell>
                      <TableCell>{product.clientName}</TableCell>
                      <TableCell>{product.clientPhone}</TableCell>
                      <TableCell>{new Date(product.soldAt).toLocaleString()}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3, mb: 2, p: 1 }}>
            <Pagination
              count={Math.ceil(soldProducts.length / itemsPerPage)}
              page={page}
              onChange={handlePageChange}
              color="primary"
            />
          </Box>
        </Paper>
      </Box>
    </Box>
  );
};

export default SoldProducts;