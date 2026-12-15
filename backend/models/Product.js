import mongoose from 'mongoose';

const sizeVariantSchema = new mongoose.Schema(
  {
    size: { type: String, required: true, trim: true },
    stock: { type: Number, required: true, min: 0, default: 0 },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      maxlength: 160,
    },
    sku: {
      type: String,
      required: [true, 'SKU is required'],
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: 60,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 2000,
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price must be non-negative'],
    },
    imageUrl: {
      type: String,
      default: '',
      trim: true,
    },
    sizes: {
      type: [sizeVariantSchema],
      default: [],
    },
    stockQuantity: {
      type: Number,
      required: true,
      min: [0, 'Stock quantity cannot be negative'],
      default: 0,
    },
    lowStockThreshold: {
      type: Number,
      required: true,
      min: [0, 'Low-stock threshold cannot be negative'],
      default: 10,
    },
    sourceType: {
      type: String,
      enum: ['demonstration', 'sourced'],
      default: 'demonstration',
    },
    sourceUrl: {
      type: String,
      default: '',
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

productSchema.pre('validate', function syncTotalStock(next) {
  if (Array.isArray(this.sizes) && this.sizes.length > 0) {
    this.stockQuantity = this.sizes.reduce((sum, item) => sum + (Number(item.stock) || 0), 0);
  }
  next();
});

productSchema.index({ name: 'text', sku: 'text', category: 'text' });

export const Product = mongoose.model('Product', productSchema);
