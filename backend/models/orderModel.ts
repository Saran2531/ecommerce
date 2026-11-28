import mongoose, { Document, Schema, Model } from 'mongoose';

export interface IOrderItem {
  product: mongoose.Types.ObjectId | string;
  seller: mongoose.Types.ObjectId | string;
  name: string;
  image: string;
  mrp: number;
  price: number;
  quantity: number;
}

export interface IOrder extends Document {
  user: mongoose.Types.ObjectId | string;
  orderItems: IOrderItem[];
  shippingAddress: {
    fullName: string;
    phone: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    pincode: string;
    label: string;
  };
  subtotal: number;
  discount: number;
  shippingCharge: number;
  couponCode?: string;
  totalAmount: number;
  paymentMethod: 'Razorpay' | 'COD';
  paymentStatus: 'Pending' | 'Paid' | 'Failed' | 'Refunded';
  orderStatus:
    | 'Order Placed'
    | 'Confirmed'
    | 'Processing'
    | 'Packed'
    | 'Shipped'
    | 'Out for Delivery'
    | 'Delivered'
    | 'Cancelled'
    | 'Return Requested'
    | 'Returned';
  trackingHistory: { status: string; note: string; timestamp: Date }[];
  deliveryPartner?: mongoose.Types.ObjectId | string;
  pickupStatus?: 'Pending' | 'Picked Up' | 'In Transit' | 'Delivered';
  returnReason?: string;
  refundStatus: 'None' | 'Initiated' | 'Completed';
}

const orderSchema = new Schema<IOrder>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    orderItems: [
      {
        product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
        seller: { type: Schema.Types.ObjectId, ref: 'Seller', required: true },
        name: { type: String, required: true },
        image: { type: String, required: true },
        mrp: { type: Number, required: true },
        price: { type: Number, required: true },
        quantity: { type: Number, required: true, min: 1 }
      }
    ],
    shippingAddress: {
      fullName: { type: String, required: true },
      phone: { type: String, required: true },
      addressLine1: { type: String, required: true },
      addressLine2: { type: String },
      city: { type: String, required: true },
      state: { type: String, required: true },
      pincode: { type: String, required: true },
      label: { type: String, default: 'Home' }
    },
    subtotal: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    shippingCharge: { type: Number, default: 0 },
    couponCode: { type: String },
    totalAmount: { type: Number, required: true },
    paymentMethod: { type: String, enum: ['Razorpay', 'COD'], default: 'COD' },
    paymentStatus: { type: String, enum: ['Pending', 'Paid', 'Failed', 'Refunded'], default: 'Pending' },
    orderStatus: {
      type: String,
      enum: [
        'Order Placed',
        'Confirmed',
        'Processing',
        'Packed',
        'Shipped',
        'Out for Delivery',
        'Delivered',
        'Cancelled',
        'Return Requested',
        'Returned'
      ],
      default: 'Order Placed'
    },
    trackingHistory: [{ status: String, note: String, timestamp: { type: Date, default: Date.now } }],
    deliveryPartner: { type: Schema.Types.ObjectId, ref: 'DeliveryPartner' },
    pickupStatus: { type: String, enum: ['Pending', 'Picked Up', 'In Transit', 'Delivered'], default: 'Pending' },
    returnReason: { type: String },
    refundStatus: { type: String, enum: ['None', 'Initiated', 'Completed'], default: 'None' }
  },
  { timestamps: true }
);

export const Order: Model<IOrder> = mongoose.models.Order || mongoose.model<IOrder>('Order', orderSchema);
export default Order;
