import { useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  Send,
  Paperclip,
  X,
  AlertTriangle,
  CheckCircle2,
  Download,
  Trash2,
  ShieldAlert,
  FileSpreadsheet,
} from 'lucide-react';
import api, {
  downloadAuthenticatedFile,
  getApiErrorMessage,
} from '../services/api';
import { useToast } from '../context/ToastContext';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge, StockStatusBadge } from '../components/ui/Badge';
import { DynamicDashboardRenderer } from '../components/ui/ChartContainer';
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell,
} from '../components/ui/Table';

const EXAMPLE_PROMPTS = [
  'Show monthly revenue for the last six months',
  'Compare sales across product categories',
  'Show the top five selling products',
  'Display products with critically low inventory',
  'Show inventory distribution by category',
  'Compare this month sales with the previous month',
  'Search products in Running category',
  'Export all inventory to Excel',
  'Export low-stock products to CSV',
  'Download sales report as Excel',
];

export function AiAssistantPage() {
  const { showToast } = useToast();
  const fileInputRef = useRef(null);
  const bottomRef = useRef(null);

  const [status, setStatus] = useState({ configured: true, model: 'gemini-3.5-flash-lite' });
  const [prompt, setPrompt] = useState('');
  const [attachedFile, setAttachedFile] = useState(null);
  const [messages, setMessages] = useState([]);
  const [sending, setSending] = useState(false);
  const [confirmingId, setConfirmingId] = useState(null);

  useEffect(() => {
    api
      .get('/assistant/status')
      .then((res) => setStatus(res.data.data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleFilePick = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachedFile(file);
  };

  const triggerDownload = async (downloadData) => {
    try {
      const savedName = await downloadAuthenticatedFile(
        downloadData.endpoint,
        downloadData.filename
      );
      showToast({
        type: 'success',
        title: 'Export downloaded',
        description: savedName,
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Export failed',
        description: getApiErrorMessage(err),
      });
    }
  };

  const sendPrompt = async (overridePrompt) => {
    const text = (overridePrompt ?? prompt).trim();
    if (!text || sending) return;

    const userMsgId = `u-${Date.now()}`;
    const userMessage = {
      id: userMsgId,
      role: 'user',
      text,
      attachmentName: attachedFile?.name || null,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    if (!overridePrompt) setPrompt('');
    const currentFile = attachedFile;
    setAttachedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';

    setSending(true);
    try {
      let res;
      if (currentFile) {
        const formData = new FormData();
        formData.append('prompt', text);
        formData.append('file', currentFile);
        res = await api.post('/assistant/prompt', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      } else {
        res = await api.post('/assistant/prompt', { prompt: text });
      }

      const payload = res.data.data;

      if (payload.resultType === 'download' && payload.data?.endpoint) {
        await triggerDownload(payload.data);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          ...payload,
          confirmationHandled: false,
          timestamp: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      const errMsg = getApiErrorMessage(err, 'Failed to process prompt.');
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          status: 'error',
          message: errMsg,
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleConfirm = async (msg) => {
    if (!msg.pendingAction || confirmingId) return;
    setConfirmingId(msg.id);
    try {
      const res = await api.post('/assistant/confirm', {
        operation: msg.pendingAction.operation,
        params: msg.pendingAction.params,
      });
      const payload = res.data.data;

      setMessages((prev) => [
        ...prev.map((m) =>
          m.id === msg.id ? { ...m, confirmationHandled: true } : m
        ),
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          ...payload,
          timestamp: new Date().toISOString(),
        },
      ]);
      showToast({ type: 'success', title: 'Confirmed operation executed' });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Execution failed',
        description: getApiErrorMessage(err),
      });
    } finally {
      setConfirmingId(null);
    }
  };

  const handleCancelConfirmation = (msgId) => {
    setMessages((prev) => [
      ...prev.map((m) => (m.id === msgId ? { ...m, confirmationHandled: true } : m)),
      {
        id: `c-${Date.now()}`,
        role: 'assistant',
        status: 'cancelled',
        message: 'Action cancelled by user. No database changes were made.',
        timestamp: new Date().toISOString(),
      },
    ]);
  };

  return (
    <div className="space-y-4 flex flex-col min-h-[calc(100vh-8.5rem)]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink-primary flex items-center gap-2">
            <Sparkles className="h-4 w-4" />
            AI Command Studio
          </h1>
          <p className="text-xs text-ink-muted mt-0.5">
            Gemini natural-language router with strict allowlisted operations, RBAC checks, and live MongoDB dashboards.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={status.configured ? 'dark' : 'warning'}>
            {status.configured ? `Gemini Ready (${status.model})` : 'Gemini Key Not Configured'}
          </Badge>
          {messages.length > 0 && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setMessages([])}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Session
            </Button>
          )}
        </div>
      </div>

      {/* Missing API Key Banner */}
      {!status.configured && (
        <div className="border border-amber-200 bg-amber-50 rounded-lg p-4 flex items-start gap-3">
          <AlertTriangle className="h-4 w-4 text-amber-800 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-900 space-y-1">
            <p className="font-semibold">Gemini API Key Required</p>
            <p>
              Set <code className="font-mono bg-amber-100 px-1 rounded">GEMINI_API_KEY</code> in{' '}
              <code className="font-mono bg-amber-100 px-1 rounded">backend/.env</code> and restart the backend server to enable natural-language command interpretation.
            </p>
          </div>
        </div>
      )}

      {/* Conversation Area */}
      <Card className="flex-1 flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {messages.length === 0 ? (
            <div className="max-w-2xl mx-auto py-8 space-y-6">
              <div className="text-center space-y-2">
                <div className="h-10 w-10 rounded-lg bg-zinc-950 text-white flex items-center justify-center mx-auto">
                  <Sparkles className="h-5 w-5" />
                </div>
                <h2 className="text-base font-semibold text-ink-primary">
                  Ask for live dashboards, inventory actions, or spreadsheet workflows
                </h2>
                <p className="text-xs text-ink-muted max-w-lg mx-auto">
                  Prompts are structured by Gemini and validated server-side against your user role before executing predefined MongoDB services.
                </p>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted mb-2.5 text-center">
                  Example Prompts
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {EXAMPLE_PROMPTS.map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => sendPrompt(ex)}
                      disabled={sending}
                      className="text-left text-xs px-3 py-1.5 rounded-md border border-line bg-zinc-50 hover:bg-zinc-100 hover:border-zinc-400 text-ink-secondary transition-colors"
                    >
                      {ex}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                {msg.role === 'user' ? (
                  <div className="max-w-xl rounded-lg bg-zinc-950 text-white px-4 py-2.5 text-sm space-y-1.5">
                    <p>{msg.text}</p>
                    {msg.attachmentName && (
                      <div className="inline-flex items-center gap-1.5 text-[11px] text-zinc-300 bg-zinc-900 px-2 py-0.5 rounded">
                        <FileSpreadsheet className="h-3 w-3" />
                        <span>{msg.attachmentName}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="w-full max-w-4xl space-y-3">
                    {/* Status / Summary Header */}
                    <div
                      className={`rounded-lg border p-4 ${
                        msg.status === 'error'
                          ? 'border-red-200 bg-red-50/70'
                          : 'border-line bg-zinc-50/60'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2">
                          {msg.interpreted?.operation && (
                            <Badge variant="dark">{msg.interpreted.operation}</Badge>
                          )}
                          {msg.status === 'error' && <Badge variant="danger">Error</Badge>}
                          {msg.status === 'confirmation_required' && (
                            <Badge variant="warning">Confirmation Required</Badge>
                          )}
                        </div>
                        <span className="text-[11px] text-ink-muted tabular-nums">
                          {new Date(msg.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                      <p
                        className={`text-sm ${
                          msg.status === 'error' ? 'text-red-800' : 'text-ink-primary'
                        }`}
                      >
                        {msg.message}
                      </p>

                      {/* Destructive / Consequential Confirmation Controls */}
                      {msg.status === 'confirmation_required' && !msg.confirmationHandled && (
                        <div className="mt-3 pt-3 border-t border-line flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2 text-xs text-amber-800">
                            <ShieldAlert className="h-4 w-4 shrink-0" />
                            <span>
                              Safety gate: confirm before modifying or deleting database records.
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => handleCancelConfirmation(msg.id)}
                              disabled={confirmingId === msg.id}
                            >
                              Cancel
                            </Button>
                            <Button
                              size="sm"
                              variant={
                                msg.operation === 'delete_product' ? 'danger' : 'primary'
                              }
                              loading={confirmingId === msg.id}
                              onClick={() => handleConfirm(msg)}
                            >
                              Confirm &amp; Execute
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Dynamic Dashboard */}
                    {msg.resultType === 'dashboard' && msg.data && (
                      <DynamicDashboardRenderer dashboard={msg.data} />
                    )}

                    {/* Products / Low Stock Table */}
                    {(msg.resultType === 'products' || msg.resultType === 'low_stock') &&
                      Array.isArray(msg.data) && (
                        <div className="border border-line rounded-lg overflow-hidden bg-white">
                          <Table>
                            <TableHead>
                              <TableRow>
                                <TableHeaderCell>Product</TableHeaderCell>
                                <TableHeaderCell>SKU</TableHeaderCell>
                                <TableHeaderCell>Category</TableHeaderCell>
                                <TableHeaderCell className="text-right">Price</TableHeaderCell>
                                <TableHeaderCell className="text-right">Stock</TableHeaderCell>
                                <TableHeaderCell>Status</TableHeaderCell>
                              </TableRow>
                            </TableHead>
                            <TableBody>
                              {msg.data.map((p) => (
                                <TableRow key={p._id}>
                                  <TableCell className="text-xs font-medium">{p.name}</TableCell>
                                  <TableCell className="font-mono text-xs">{p.sku}</TableCell>
                                  <TableCell className="text-xs">{p.category}</TableCell>
                                  <TableCell className="text-xs text-right tabular-nums">
                                    ${Number(p.price).toFixed(2)}
                                  </TableCell>
                                  <TableCell className="text-xs text-right tabular-nums">
                                    {p.stockQuantity}
                                  </TableCell>
                                  <TableCell>
                                    <StockStatusBadge
                                      stockQuantity={p.stockQuantity}
                                      lowStockThreshold={p.lowStockThreshold}
                                    />
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                      )}

                    {/* Inventory Check */}
                    {msg.resultType === 'inventory' && msg.data?.items && (
                      <div className="border border-line rounded-lg overflow-hidden bg-white">
                        <Table>
                          <TableHead>
                            <TableRow>
                              <TableHeaderCell>SKU</TableHeaderCell>
                              <TableHeaderCell>Product</TableHeaderCell>
                              <TableHeaderCell className="text-right">Stock</TableHeaderCell>
                              <TableHeaderCell>Status</TableHeaderCell>
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {msg.data.items.map((p) => (
                              <TableRow key={p._id}>
                                <TableCell className="font-mono text-xs">{p.sku}</TableCell>
                                <TableCell className="text-xs">{p.name}</TableCell>
                                <TableCell className="text-xs text-right tabular-nums font-medium">
                                  {p.stockQuantity}
                                </TableCell>
                                <TableCell>
                                  <StockStatusBadge
                                    stockQuantity={p.stockQuantity}
                                    lowStockThreshold={p.lowStockThreshold}
                                  />
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    )}

                    {/* Sales Summary */}
                    {msg.resultType === 'sales_summary' && msg.data && (
                      <div className="border border-line rounded-lg bg-white p-4 space-y-3">
                        <div className="grid grid-cols-3 gap-3">
                          <div>
                            <p className="text-[11px] text-ink-muted">Revenue</p>
                            <p className="text-base font-semibold tabular-nums">
                              ${Number(msg.data.totalRevenue || 0).toFixed(2)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] text-ink-muted">Orders</p>
                            <p className="text-base font-semibold tabular-nums">
                              {msg.data.totalOrders}
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] text-ink-muted">Units Sold</p>
                            <p className="text-base font-semibold tabular-nums">
                              {msg.data.totalUnitsSold}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Download Re-trigger */}
                    {msg.resultType === 'download' && msg.data && (
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => triggerDownload(msg.data)}
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download {msg.data.filename} again
                        </Button>
                      </div>
                    )}

                    {/* Import Result */}
                    {msg.resultType === 'import_result' && msg.data && (
                      <div className="border border-line rounded-lg bg-white p-4 space-y-2 text-xs">
                        <div className="flex items-center gap-4">
                          <span className="inline-flex items-center gap-1 font-medium">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Updated: {msg.data.successCount}
                          </span>
                          <span className="text-red-700 font-medium">
                            Failed: {msg.data.failureCount}
                          </span>
                        </div>
                        {msg.data.errors?.length > 0 && (
                          <div className="pt-2 border-t border-line space-y-1 text-red-700">
                            {msg.data.errors.map((e, i) => (
                              <p key={i}>
                                Row {e.row} ({e.sku || 'N/A'}): {e.message}
                              </p>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input Composer */}
        <div className="border-t border-line bg-zinc-50/70 p-3 sm:p-4">
          {attachedFile && (
            <div className="mb-2.5 flex items-center justify-between bg-white border border-line rounded-md px-3 py-1.5 text-xs">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-3.5 w-3.5 text-ink-secondary" />
                <span className="font-medium">{attachedFile.name}</span>
                <span className="text-ink-muted">
                  ({(attachedFile.size / 1024).toFixed(1)} KB)
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAttachedFile(null);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                className="text-ink-muted hover:text-ink-primary p-0.5"
                aria-label="Remove attached spreadsheet"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendPrompt();
            }}
            className="flex items-center gap-2"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFilePick}
              className="hidden"
              id="assistant-file-input"
            />
            <Button
              type="button"
              variant="secondary"
              onClick={() => fileInputRef.current?.click()}
              title="Attach .xlsx or .csv file for prompt-triggered upload"
            >
              <Paperclip className="h-4 w-4" />
              <span className="hidden sm:inline">Attach Sheet</span>
            </Button>

            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask for a dashboard, search products, adjust stock, or export/upload Excel..."
              className="flex-1 h-9 px-3.5 text-sm bg-white border border-line rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-950/15 focus:border-zinc-900"
            />

            <Button type="submit" loading={sending} disabled={!prompt.trim()}>
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Send</span>
            </Button>
          </form>
        </div>
      </Card>
    </div>
  );
}
