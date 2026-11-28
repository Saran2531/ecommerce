import express from 'express';
import {
  getProducts,
  getCategories,
  getLiveTrending,
  getSearchSuggestions,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  addProductReview
} from '../controllers/productController.ts';
import { protect, authorizeRoles } from '../middleware/authMiddleware.ts';

const router = express.Router();

router.get('/', getProducts);
router.get('/categories', getCategories);
router.get('/live-trending', getLiveTrending);
router.get('/suggestions', getSearchSuggestions);
router.get('/:id', getProductById);

router.post('/:id/reviews', protect, addProductReview);
router.post('/', protect, authorizeRoles('seller', 'admin'), createProduct);
router.put('/:id', protect, authorizeRoles('seller', 'admin'), updateProduct);
router.delete('/:id', protect, authorizeRoles('seller', 'admin'), deleteProduct);

export default router;
