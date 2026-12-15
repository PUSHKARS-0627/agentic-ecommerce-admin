import { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Eye, Pencil, Trash2, Package } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select, Textarea } from '../components/ui/Input';
import { Badge, StockStatusBadge } from '../components/ui/Badge';
import { Modal, ConfirmDialog } from '../components/ui/Modal';
import { ProductThumbnail } from '../components/ui/ProductThumbnail';
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell,
  Pagination,
  EmptyState,
  Skeleton,
} from '../components/ui/Table';

const CATEGORIES = ['Running', 'Basketball', 'Training', 'Lifestyle', 'Apparel & Gear'];

const EMPTY_FORM = {
  name: '',
  sku: '',
  category: 'Running',
  description: '',
  price: '',
  imageUrl: '',
  stockQuantity: '0',
  lowStockThreshold: '10',
  sizes: [{ size: 'US 9', stock: '10' }],
};

export function ProductsPage() {
  const { hasRole } = useAuth();
  const { showToast } = useToast();
  const isAdmin = hasRole('admin');

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState(CATEGORIES);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [page, setPage] = useState(1);

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [detailProduct, setDetailProduct] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/products', {
        params: { search, category, page, limit: 12 },
      });
      setProducts(res.data.data.items);
      if (res.data.data.categories?.length) {
        setCategories(res.data.data.categories);
      }
      setPagination(res.data.data.pagination);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Failed to load products',
        description: getApiErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  }, [search, category, page, showToast]);

  useEffect(() => {
    const timer = setTimeout(fetchProducts, 180);
    return () => clearTimeout(timer);
  }, [fetchProducts]);

  const openAddModal = () => {
    setEditingProduct(null);
    setForm(EMPTY_FORM);
    setFormErrors({});
    setFormModalOpen(true);
  };

  const openEditModal = (product) => {
    setEditingProduct(product);
    setForm({
      name: product.name,
      sku: product.sku,
      category: product.category,
      description: product.description || '',
      price: String(product.price),
      imageUrl: product.imageUrl || '',
      stockQuantity: String(product.stockQuantity),
      lowStockThreshold: String(product.lowStockThreshold),
      sizes:
        product.sizes?.length > 0
          ? product.sizes.map((s) => ({ size: s.size, stock: String(s.stock) }))
          : [],
    });
    setFormErrors({});
    setFormModalOpen(true);
  };

  const validateForm = () => {
    const errs = {};
    if (!form.name.trim()) errs.name = 'Product name is required.';
    if (!form.sku.trim()) errs.sku = 'SKU is required.';
    if (!form.category.trim()) errs.category = 'Category is required.';
    const priceNum = Number(form.price);
    if (!form.price || !Number.isFinite(priceNum) || priceNum < 0) {
      errs.price = 'Price must be a valid non-negative number.';
    }
    const threshNum = Number(form.lowStockThreshold);
    if (!Number.isFinite(threshNum) || threshNum < 0) {
      errs.lowStockThreshold = 'Threshold must be >= 0.';
    }
    for (const s of form.sizes) {
      if (s.size.trim() && (Number(s.stock) < 0 || !Number.isFinite(Number(s.stock)))) {
        errs.sizes = 'All size stock quantities must be >= 0.';
      }
    }
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSaving(true);
    try {
      const cleanSizes = form.sizes
        .filter((s) => s.size.trim())
        .map((s) => ({ size: s.size.trim(), stock: Math.floor(Number(s.stock || 0)) }));

      const payload = {
        name: form.name.trim(),
        sku: form.sku.trim().toUpperCase(),
        category: form.category.trim(),
        description: form.description.trim(),
        price: Number(form.price),
        imageUrl: form.imageUrl.trim(),
        lowStockThreshold: Math.floor(Number(form.lowStockThreshold || 10)),
        sizes: cleanSizes,
        stockQuantity:
          cleanSizes.length > 0
            ? cleanSizes.reduce((sum, s) => sum + s.stock, 0)
            : Math.floor(Number(form.stockQuantity || 0)),
      };

      if (editingProduct) {
        await api.put(`/products/${editingProduct._id}`, payload);
        showToast({ type: 'success', title: 'Product updated', description: payload.sku });
      } else {
        await api.post('/products', payload);
        showToast({ type: 'success', title: 'Product created', description: payload.sku });
      }
      setFormModalOpen(false);
      fetchProducts();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Save failed',
        description: getApiErrorMessage(err),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/products/${deleteTarget._id}`);
      showToast({
        type: 'success',
        title: 'Product deleted',
        description: `${deleteTarget.name} (${deleteTarget.sku})`,
      });
      setDeleteTarget(null);
      fetchProducts();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Delete failed',
        description: getApiErrorMessage(err),
      });
    } finally {
      setDeleting(false);
    }
  };

  const addSizeRow = () => {
    setForm((prev) => ({
      ...prev,
      sizes: [...prev.sizes, { size: '', stock: '0' }],
    }));
  };

  const removeSizeRow = (idx) => {
    setForm((prev) => ({
      ...prev,
      sizes: prev.sizes.filter((_, i) => i !== idx),
    }));
  };

  const updateSizeRow = (idx, field, value) => {
    setForm((prev) => ({
      ...prev,
      sizes: prev.sizes.map((row, i) => (i === idx ? { ...row, [field]: value } : row)),
    }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink-primary">
            Product Catalog
          </h1>
          <p className="text-xs text-ink-muted mt-0.5">
            Nike-inspired demonstration catalog across {categories.length} categories.
          </p>
        </div>
        {isAdmin && (
          <Button onClick={openAddModal}>
            <Plus className="h-4 w-4" />
            Add Product
          </Button>
        )}
      </div>

      {/* Filter bar */}
      <Card className="p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-ink-muted absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by product name or SKU..."
              className="w-full h-9 pl-9 pr-3 text-sm bg-white border border-line rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-950/15 focus:border-zinc-900"
            />
          </div>
          <div className="w-full sm:w-52">
            <Select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by category"
            >
              <option value="all">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </Card>

      {/* Products Table */}
      <Card>
        {loading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No products match your filter"
            description="Try adjusting your search term or category filter."
          />
        ) : (
          <>
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Product</TableHeaderCell>
                  <TableHeaderCell>SKU</TableHeaderCell>
                  <TableHeaderCell>Category</TableHeaderCell>
                  <TableHeaderCell className="text-right">Price</TableHeaderCell>
                  <TableHeaderCell className="text-right">Stock</TableHeaderCell>
                  <TableHeaderCell>Status</TableHeaderCell>
                  <TableHeaderCell className="text-right">Actions</TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {products.map((product) => (
                  <TableRow key={product._id}>
                    <TableCell>
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <ProductThumbnail
                          imageUrl={product.imageUrl}
                          name={product.name}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-ink-primary truncate max-w-[240px]">
                            {product.name}
                          </p>
                          <p className="text-[11px] text-ink-muted">
                            {product.sizes?.length || 0} size variant(s)
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-ink-secondary whitespace-nowrap">
                      {product.sku}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{product.category}</Badge>
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums whitespace-nowrap">
                      ${Number(product.price).toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums whitespace-nowrap">
                      {product.stockQuantity}
                    </TableCell>
                    <TableCell>
                      <StockStatusBadge
                        stockQuantity={product.stockQuantity}
                        lowStockThreshold={product.lowStockThreshold}
                      />
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailProduct(product)}
                          className="p-1.5 text-ink-muted hover:text-ink-primary hover:bg-zinc-100 rounded"
                          title="View product details"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(product)}
                              className="p-1.5 text-ink-muted hover:text-ink-primary hover:bg-zinc-100 rounded"
                              title="Edit product"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(product)}
                              className="p-1.5 text-ink-muted hover:text-red-700 hover:bg-red-50 rounded"
                              title="Delete product"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              total={pagination.total}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      {/* Add/Edit Product Modal */}
      <Modal
        open={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        title={editingProduct ? 'Edit Product' : 'Add New Product'}
        description="All changes persist directly to MongoDB."
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Product Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              error={formErrors.name}
              placeholder="e.g. Strider Pegasus 42"
            />
            <Input
              label="SKU"
              value={form.sku}
              onChange={(e) => setForm({ ...form, sku: e.target.value.toUpperCase() })}
              error={formErrors.sku}
              placeholder="e.g. DEMO-RUN-010"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Select
              label="Category"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              error={formErrors.category}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </Select>
            <Input
              label="Price ($)"
              type="number"
              step="0.01"
              min="0"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              error={formErrors.price}
            />
            <Input
              label="Low-Stock Threshold"
              type="number"
              min="0"
              value={form.lowStockThreshold}
              onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })}
              error={formErrors.lowStockThreshold}
            />
          </div>

          <Input
            label="Image URL (optional)"
            value={form.imageUrl}
            onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
            placeholder="https://..."
          />

          <Textarea
            label="Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Product specifications and materials..."
          />

          {/* Size Variants */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-ink-secondary">
                Size Variants (stock auto-sums from sizes)
              </span>
              <Button type="button" variant="secondary" size="sm" onClick={addSizeRow}>
                + Add Size
              </Button>
            </div>
            {formErrors.sizes && <p className="text-xs text-red-600">{formErrors.sizes}</p>}

            {form.sizes.length === 0 ? (
              <Input
                label="Total Stock Quantity (no size variants)"
                type="number"
                min="0"
                value={form.stockQuantity}
                onChange={(e) => setForm({ ...form, stockQuantity: e.target.value })}
              />
            ) : (
              <div className="space-y-2">
                {form.sizes.map((row, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={row.size}
                      onChange={(e) => updateSizeRow(idx, 'size', e.target.value)}
                      placeholder="Size (e.g. US 9)"
                      className="flex-1 h-9 px-3 text-sm border border-line rounded-md"
                    />
                    <input
                      type="number"
                      min="0"
                      value={row.stock}
                      onChange={(e) => updateSizeRow(idx, 'stock', e.target.value)}
                      placeholder="Stock"
                      className="w-28 h-9 px-3 text-sm border border-line rounded-md tabular-nums"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeSizeRow(idx)}
                    >
                      Remove
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-line flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setFormModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editingProduct ? 'Save Changes' : 'Create Product'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Product Detail Modal */}
      <Modal
        open={Boolean(detailProduct)}
        onClose={() => setDetailProduct(null)}
        title={detailProduct?.name || 'Product Details'}
        description={detailProduct ? `SKU: ${detailProduct.sku}` : ''}
      >
        {detailProduct && (
          <div className="space-y-4">
            <div className="flex items-start gap-4">
              <ProductThumbnail
                imageUrl={detailProduct.imageUrl}
                name={detailProduct.name}
                size="lg"
              />
              <div className="space-y-1.5 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline">{detailProduct.category}</Badge>
                  <StockStatusBadge
                    stockQuantity={detailProduct.stockQuantity}
                    lowStockThreshold={detailProduct.lowStockThreshold}
                  />
                  <Badge variant="neutral">
                    {detailProduct.sourceType === 'sourced' ? 'Sourced' : 'Demo Catalog'}
                  </Badge>
                </div>
                <p className="text-lg font-semibold tabular-nums">
                  ${Number(detailProduct.price).toFixed(2)}
                </p>
                <p className="text-xs text-ink-muted">
                  Total Stock: {detailProduct.stockQuantity} • Threshold:{' '}
                  {detailProduct.lowStockThreshold}
                </p>
              </div>
            </div>

            {detailProduct.description && (
              <p className="text-sm text-ink-secondary leading-relaxed">
                {detailProduct.description}
              </p>
            )}

            {detailProduct.sizes?.length > 0 && (
              <div>
                <p className="text-xs font-medium text-ink-secondary mb-2">
                  Size-Wise Inventory
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {detailProduct.sizes.map((s) => (
                    <div
                      key={s.size}
                      className="border border-line rounded-md px-3 py-2 flex items-center justify-between text-xs"
                    >
                      <span className="font-medium">{s.size}</span>
                      <span className="font-mono tabular-nums text-ink-secondary">
                        {s.stock}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Product"
        message={
          deleteTarget
            ? `Are you sure you want to permanently delete "${deleteTarget.name}" (${deleteTarget.sku})? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Product"
        loading={deleting}
      />
    </div>
  );
}
