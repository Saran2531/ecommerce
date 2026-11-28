import express from 'express';
import {
  createRazorpayOrder,
  placeOrder,
  getMyOrders,
  cancelOrder,
  requestOrderReturn
} from '../controllers/orderController.ts';
import { protect } from '../middleware/authMiddleware.ts';

const router = express.Router();

router.use(protect);

router.post('/', placeOrder);
router.post('/razorpay/create', createRazorpayOrder);
router.get('/my', getMyOrders);
router.put('/:id/cancel', cancelOrder);
router.post('/:id/return', requestOrderReturn);

export default router;
