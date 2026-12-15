import { useRef, useState } from 'react';
import {
  Upload,
  Download,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import api, {
  downloadAuthenticatedFile,
  getApiErrorMessage,
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell,
} from '../components/ui/Table';

export function ExcelPage() {
  const { hasRole } = useAuth();
  const { showToast } = useToast();
  const canUpload = hasRole('admin', 'inventory_manager');

  const fileInputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);
  const [downloadingKey, setDownloadingKey] = useState('');

  const handleUpload = async () => {
    if (!selectedFile) {
      showToast({ type: 'error', title: 'Please choose an .xlsx or .csv file first.' });
      return;
    }

    setUploading(true);
    setUploadResult(null);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      const res = await api.post('/excel/inventory/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setUploadResult(res.data.data);
      showToast({
        type: 'success',
        title: 'Spreadsheet processed',
        description: `${res.data.data.successCount} updated, ${res.data.data.failureCount} failed.`,
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Import failed',
        description: getApiErrorMessage(err),
      });
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (key, endpoint, fallbackName) => {
    setDownloadingKey(key);
    try {
      const filename = await downloadAuthenticatedFile(endpoint, fallbackName);
      showToast({ type: 'success', title: 'Download ready', description: filename });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Export failed',
        description: getApiErrorMessage(err),
      });
    } finally {
      setDownloadingKey('');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-ink-primary">
          Excel &amp; CSV Import / Export
        </h1>
        <p className="text-xs text-ink-muted mt-0.5">
          Bulk update product inventory from spreadsheets and export live MongoDB reports using SheetJS.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upload Card */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Bulk Inventory Upload</CardTitle>
              <CardDescription>
                Accepts .xlsx, .xls, or .csv with columns: SKU, StockQuantity, Reason (optional), Size (optional)
              </CardDescription>
            </div>
            <Badge variant={canUpload ? 'dark' : 'neutral'}>
              {canUpload ? 'Upload Enabled' : 'Read-Only Role'}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <div
              onClick={() => canUpload && fileInputRef.current?.click()}
              className={`border border-dashed rounded-lg p-8 text-center transition-colors ${
                canUpload
                  ? 'border-zinc-300 hover:border-zinc-900 hover:bg-zinc-50 cursor-pointer'
                  : 'border-line bg-zinc-50 opacity-60 cursor-not-allowed'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                disabled={!canUpload}
                onChange={(e) => {
                  setSelectedFile(e.target.files?.[0] || null);
                  setUploadResult(null);
                }}
                className="hidden"
              />
              <FileSpreadsheet className="h-8 w-8 text-ink-muted mx-auto mb-2.5" />
              {selectedFile ? (
                <div>
                  <p className="text-sm font-medium text-ink-primary">{selectedFile.name}</p>
                  <p className="text-xs text-ink-muted mt-0.5">
                    {(selectedFile.size / 1024).toFixed(1)} KB • Ready to validate &amp; import
                  </p>
                </div>
              ) : (
                <div>
                  <p className="text-sm font-medium text-ink-primary">
                    Click to select an Excel or CSV file
                  </p>
                  <p className="text-xs text-ink-muted mt-1">
                    Sample file available at <code className="font-mono">sample-data/inventory.xlsx</code>
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] text-ink-muted">
                Every valid row updates MongoDB and appends an audit record.
              </p>
              <Button
                onClick={handleUpload}
                disabled={!canUpload || !selectedFile}
                loading={uploading}
              >
                <Upload className="h-4 w-4" />
                Upload &amp; Process
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Export Card */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Export Live Reports</CardTitle>
              <CardDescription>
                Generate real-time Excel (.xlsx) or CSV files directly from MongoDB
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="border border-line rounded-md p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-ink-primary">Complete Product Inventory</p>
                <p className="text-xs text-ink-muted">
                  All SKUs, prices, total stock, thresholds, and size breakdown
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="primary"
                  loading={downloadingKey === 'inv-xlsx'}
                  onClick={() =>
                    handleDownload(
                      'inv-xlsx',
                      '/excel/inventory/export?format=xlsx',
                      'inventory-export.xlsx'
                    )
                  }
                >
                  <Download className="h-3.5 w-3.5" />
                  .XLSX
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  loading={downloadingKey === 'inv-csv'}
                  onClick={() =>
                    handleDownload(
                      'inv-csv',
                      '/excel/inventory/export?format=csv',
                      'inventory-export.csv'
                    )
                  }
                >
                  .CSV
                </Button>
              </div>
            </div>

            <div className="border border-line rounded-md p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-ink-primary">Low-Stock Replenishment List</p>
                <p className="text-xs text-ink-muted">
                  Filtered to products at or below low-stock threshold
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  loading={downloadingKey === 'low-xlsx'}
                  onClick={() =>
                    handleDownload(
                      'low-xlsx',
                      '/excel/inventory/export?format=xlsx&lowStockOnly=true',
                      'low-stock-inventory.xlsx'
                    )
                  }
                >
                  <Download className="h-3.5 w-3.5" />
                  .XLSX
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  loading={downloadingKey === 'low-csv'}
                  onClick={() =>
                    handleDownload(
                      'low-csv',
                      '/excel/inventory/export?format=csv&lowStockOnly=true',
                      'low-stock-inventory.csv'
                    )
                  }
                >
                  .CSV
                </Button>
              </div>
            </div>

            <div className="border border-line rounded-md p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-ink-primary">Sales Transactions Ledger</p>
                <p className="text-xs text-ink-muted">
                  All order IDs, SKUs, quantities, unit prices, and totals
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="primary"
                  loading={downloadingKey === 'sales-xlsx'}
                  onClick={() =>
                    handleDownload(
                      'sales-xlsx',
                      '/excel/sales/export?format=xlsx',
                      'sales-export.xlsx'
                    )
                  }
                >
                  <Download className="h-3.5 w-3.5" />
                  .XLSX
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  loading={downloadingKey === 'sales-csv'}
                  onClick={() =>
                    handleDownload(
                      'sales-csv',
                      '/excel/sales/export?format=csv',
                      'sales-export.csv'
                    )
                  }
                >
                  .CSV
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Upload Results Section */}
      {uploadResult && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Import Validation Report — {uploadResult.filename}</CardTitle>
              <CardDescription>
                Processed {uploadResult.totalRows} row(s)
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="dark">
                <CheckCircle2 className="h-3 w-3" />
                {uploadResult.successCount} Updated
              </Badge>
              {uploadResult.failureCount > 0 && (
                <Badge variant="danger">
                  <AlertCircle className="h-3 w-3" />
                  {uploadResult.failureCount} Failed
                </Badge>
              )}
            </div>
          </CardHeader>

          {uploadResult.errors?.length > 0 && (
            <div className="p-4 border-b border-line bg-red-50/60 space-y-1">
              <p className="text-xs font-semibold text-red-800">Row Validation Errors</p>
              {uploadResult.errors.map((err, i) => (
                <p key={i} className="text-xs text-red-700 font-mono">
                  Row {err.row} [{err.sku || 'NO_SKU'}]: {err.message}
                </p>
              ))}
            </div>
          )}

          {uploadResult.updatedProducts?.length > 0 && (
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Row</TableHeaderCell>
                  <TableHeaderCell>SKU</TableHeaderCell>
                  <TableHeaderCell>Product</TableHeaderCell>
                  <TableHeaderCell className="text-right">Previous</TableHeaderCell>
                  <TableHeaderCell className="text-right">Updated</TableHeaderCell>
                  <TableHeaderCell className="text-right">Delta</TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {uploadResult.updatedProducts.map((u) => (
                  <TableRow key={`${u.row}-${u.sku}`}>
                    <TableCell className="text-xs font-mono">{u.row}</TableCell>
                    <TableCell className="text-xs font-mono">{u.sku}</TableCell>
                    <TableCell className="text-xs font-medium">{u.name}</TableCell>
                    <TableCell className="text-xs text-right tabular-nums">
                      {u.previousStock}
                    </TableCell>
                    <TableCell className="text-xs text-right tabular-nums font-semibold">
                      {u.updatedStock}
                    </TableCell>
                    <TableCell className="text-xs text-right tabular-nums">
                      {u.changeAmount >= 0 ? `+${u.changeAmount}` : u.changeAmount}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      )}
    </div>
  );
}
