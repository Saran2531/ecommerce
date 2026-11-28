import mongoose, { Document, Schema, Model } from 'mongoose';

export interface IProduct extends Document {
  name: string;
  description: string;
  images: string[];
  category: string;
  brand: string;
  mrp: number;
  price: number;
  stock: number;
  seller: mongoose.Types.ObjectId | string;
  sellerName: string;
  specifications: Map<string, string>;
  rating: number;
  numReviews: number;
  isAvailable: boolean;
  isTrending: boolean;
  isBestSeller: boolean;
}

const productSchema = new Schema<IProduct>(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    images: [{ type: String, required: true }],
    category: { type: String, required: true, trim: true },
    brand: { type: String, required: true, trim: true },
    mrp: { type: Number, required: true, min: 0 },
    price: { type: Number, required: true, min: 0 },
    stock: { type: Number, required: true, min: 0, default: 0 },
    seller: { type: Schema.Types.ObjectId, ref: 'Seller', required: true },
    sellerName: { type: String, default: '' },
    specifications: { type: Map, of: String, default: {} },
    rating: { type: Number, default: 4.5, min: 0, max: 5 },
    numReviews: { type: Number, default: 0 },
    isAvailable: { type: Boolean, default: true },
    isTrending: { type: Boolean, default: false },
    isBestSeller: { type: Boolean, default: false }
  },
  { timestamps: true }
);

export const Product: Model<IProduct> = mongoose.models.Product || mongoose.model<IProduct>('Product', productSchema);
export default Product;
