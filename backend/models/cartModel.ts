import mongoose, { Document, Schema, Model } from 'mongoose';

export interface ICartItem {
  product: mongoose.Types.ObjectId | string;
  quantity: number;
}

export interface ICart extends Document {
  user: mongoose.Types.ObjectId | string;
  items: ICartItem[];
  couponCode?: string;
}

const cartSchema = new Schema<ICart>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    items: [
      {
        product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
        quantity: { type: Number, required: true, min: 1, default: 1 }
      }
    ],
    couponCode: { type: String }
  },
  { timestamps: true }
);

export const Cart: Model<ICart> = mongoose.models.Cart || mongoose.model<ICart>('Cart', cartSchema);
export default Cart;
