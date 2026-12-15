import { Sale } from '../models/Sale.js';
import { Product } from '../models/Product.js';
import { InventoryHistory } from '../models/InventoryHistory.js';
import { ApiError } from '../middleware/errorHandler.js';

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listSales({
  search = '',
  startDate = '',
  endDate = '',
  category = '',
  page = 1,
  limit = 50,
} = {}) {
  const filter = {};

  if (search && String(search).trim()) {
    const rx = new RegExp(escapeRegex(String(search).trim()), 'i');
    filter.$or = [{ orderId: rx }, { productName: rx }, { sku: rx }];
  }

  if (category && category !== 'all') {
    filter.category = category;
  }

  if (startDate || endDate) {
    filter.saleDate = {};
    if (startDate) {
      const start = new Date(startDate);
      if (Number.isNaN(start.getTime())) throw new ApiError(400, 'Invalid startDate.');
      filter.saleDate.$gte = start;
    }
    if (endDate) {
      const end = new Date(endDate);
      if (Number.isNaN(end.getTime())) throw new ApiError(400, 'Invalid endDate.');
      end.setHours(23, 59, 59, 999);
      filter.saleDate.$lte = end;
    }
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));
  const skip = (pageNum - 1) * limitNum;

  const [items, total, totalsAgg, productBreakdown] = await Promise.all([
    Sale.find(filter).sort({ saleDate: -1 }).skip(skip).limit(limitNum).lean(),
    Sale.countDocuments(filter),
    Sale.aggregate([
      { $match: filter },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: '$totalAmount' },
          totalQuantitySold: { $sum: '$quantitySold' },
          totalOrders: { $sum: 1 },
        },
      },
    ]),
    Sale.aggregate([
      { $match: filter },
      {
        $group: {
          _id: '$product',
          productName: { $first: '$productName' },
          sku: { $first: '$sku' },
          category: { $first: '$category' },
          totalQuantity: { $sum: '$quantitySold' },
          totalRevenue: { $sum: '$totalAmount' },
          orderCount: { $sum: 1 },
        },
      },
      { $sort: { totalRevenue: -1 } },
      { $limit: 15 },
    ]),
  ]);

  const totals = totalsAgg[0] || {
    totalRevenue: 0,
    totalQuantitySold: 0,
    totalOrders: 0,
  };

  return {
    items,
    summary: {
      totalRevenue: Number((totals.totalRevenue || 0).toFixed(2)),
      totalQuantitySold: totals.totalQuantitySold || 0,
      totalOrders: totals.totalOrders || 0,
    },
    productBreakdown: productBreakdown.map((item) => ({
      ...item,
      totalRevenue: Number((item.totalRevenue || 0).toFixed(2)),
    })),
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    },
  };
}

export async function getDashboardAnalytics() {
  const [
    productStatsAgg,
    salesStatsAgg,
    lowStockProducts,
    recentSales,
    monthlySalesAgg,
    topSellingProducts,
    categorySalesAgg,
  ] = await Promise.all([
    Product.aggregate([
      {
        $group: {
          _id: null,
          totalProducts: { $sum: 1 },
          totalStockUnits: { $sum: '$stockQuantity' },
          lowStockCount: {
            $sum: {
              $cond: [{ $lte: ['$stockQuantity', '$lowStockThreshold'] }, 1, 0],
            },
          },
          outOfStockCount: {
            $sum: { $cond: [{ $eq: ['$stockQuantity', 0] }, 1, 0] },
          },
        },
      },
    ]),
    Sale.aggregate([
      {
        $group: {
          _id: null,
          totalSales: { $sum: 1 },
          totalUnitsSold: { $sum: '$quantitySold' },
          totalRevenue: { $sum: '$totalAmount' },
        },
      },
    ]),
    Product.find({ $expr: { $lte: ['$stockQuantity', '$lowStockThreshold'] } })
      .sort({ stockQuantity: 1 })
      .limit(8)
      .lean(),
    Sale.find().sort({ saleDate: -1 }).limit(8).lean(),
    Sale.aggregate([
      {
        $group: {
          _id: {
            year: { $year: '$saleDate' },
            month: { $month: '$saleDate' },
          },
          revenue: { $sum: '$totalAmount' },
          units: { $sum: '$quantitySold' },
          orders: { $sum: 1 },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]),
    Sale.aggregate([
      {
        $group: {
          _id: '$product',
          productName: { $first: '$productName' },
          sku: { $first: '$sku' },
          category: { $first: '$category' },
          unitsSold: { $sum: '$quantitySold' },
          revenue: { $sum: '$totalAmount' },
        },
      },
      { $sort: { revenue: -1 } },
      { $limit: 5 },
    ]),
    Sale.aggregate([
      {
        $group: {
          _id: '$category',
          revenue: { $sum: '$totalAmount' },
          unitsSold: { $sum: '$quantitySold' },
        },
      },
      { $sort: { revenue: -1 } },
    ]),
  ]);

  const pStats = productStatsAgg[0] || {
    totalProducts: 0,
    totalStockUnits: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
  };
  const sStats = salesStatsAgg[0] || {
    totalSales: 0,
    totalUnitsSold: 0,
    totalRevenue: 0,
  };

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const salesChart = monthlySalesAgg.map((m) => ({
    period: `${monthNames[(m._id.month || 1) - 1]} ${m._id.year}`,
    revenue: Number((m.revenue || 0).toFixed(2)),
    units: m.units,
    orders: m.orders,
  }));

  return {
    summary: {
      totalProducts: pStats.totalProducts,
      totalStockUnits: pStats.totalStockUnits,
      lowStockCount: pStats.lowStockCount,
      outOfStockCount: pStats.outOfStockCount,
      totalSales: sStats.totalSales,
      totalUnitsSold: sStats.totalUnitsSold,
      totalRevenue: Number((sStats.totalRevenue || 0).toFixed(2)),
    },
    lowStockProducts,
    recentSales,
    salesChart,
    topSellingProducts: topSellingProducts.map((item) => ({
      ...item,
      revenue: Number((item.revenue || 0).toFixed(2)),
    })),
    categoryBreakdown: categorySalesAgg.map((item) => ({
      category: item._id,
      revenue: Number((item.revenue || 0).toFixed(2)),
      unitsSold: item.unitsSold,
    })),
  };
}

export async function getSalesSummary({ days = 90, category = '' } = {}) {
  const daysNum = Math.min(3650, Math.max(1, parseInt(days, 10) || 90));
  const since = new Date();
  since.setDate(since.getDate() - daysNum);

  const match = { saleDate: { $gte: since } };
  if (category && category !== 'all') {
    match.category = category;
  }

  const [totalsAgg, topProducts, byCategory] = await Promise.all([
    Sale.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          totalOrders: { $sum: 1 },
          totalUnitsSold: { $sum: '$quantitySold' },
          totalRevenue: { $sum: '$totalAmount' },
        },
      },
    ]),
    Sale.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$product',
          productName: { $first: '$productName' },
          sku: { $first: '$sku' },
          unitsSold: { $sum: '$quantitySold' },
          revenue: { $sum: '$totalAmount' },
        },
      },
      { $sort: { revenue: -1 } },
      { $limit: 5 },
    ]),
    Sale.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$category',
          orders: { $sum: 1 },
          unitsSold: { $sum: '$quantitySold' },
          revenue: { $sum: '$totalAmount' },
        },
      },
      { $sort: { revenue: -1 } },
    ]),
  ]);

  const totals = totalsAgg[0] || {
    totalOrders: 0,
    totalUnitsSold: 0,
    totalRevenue: 0,
  };

  return {
    periodDays: daysNum,
    since: since.toISOString(),
    totalOrders: totals.totalOrders,
    totalUnitsSold: totals.totalUnitsSold,
    totalRevenue: Number((totals.totalRevenue || 0).toFixed(2)),
    topProducts: topProducts.map((p) => ({
      ...p,
      revenue: Number((p.revenue || 0).toFixed(2)),
    })),
    byCategory: byCategory.map((c) => ({
      category: c._id,
      orders: c.orders,
      unitsSold: c.unitsSold,
      revenue: Number((c.revenue || 0).toFixed(2)),
    })),
  };
}

export async function queryDynamicDashboard({
  metric = 'monthly_revenue',
  chartType = 'bar',
  dateRangeDays = 180,
  limit = 5,
  category = '',
  productQuery = '',
  title = '',
} = {}) {
  const daysNum = Math.min(3650, Math.max(7, parseInt(dateRangeDays, 10) || 180));
  const limitNum = Math.min(25, Math.max(1, parseInt(limit, 10) || 5));
  const since = new Date();
  since.setDate(since.getDate() - daysNum);

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  if (metric === 'monthly_revenue') {
    const match = { saleDate: { $gte: since } };
    if (category && category !== 'all') match.category = category;

    const rows = await Sale.aggregate([
      { $match: match },
      {
        $group: {
          _id: { year: { $year: '$saleDate' }, month: { $month: '$saleDate' } },
          revenue: { $sum: '$totalAmount' },
          units: { $sum: '$quantitySold' },
          orders: { $sum: 1 },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]);

    const data = rows.map((r) => ({
      label: `${monthNames[(r._id.month || 1) - 1]} ${r._id.year}`,
      revenue: Number((r.revenue || 0).toFixed(2)),
      units: r.units,
      orders: r.orders,
    }));

    const totalRevenue = data.reduce((s, d) => s + d.revenue, 0);
    const totalOrders = data.reduce((s, d) => s + d.orders, 0);

    return {
      title: title || `Monthly Revenue (Last ${daysNum} Days)`,
      metric,
      chartType: chartType === 'line' ? 'line' : 'bar',
      dateRangeLabel: `Last ${daysNum} days`,
      xKey: 'label',
      series: [{ key: 'revenue', label: 'Revenue ($)' }],
      summaryCards: [
        { label: 'Total Revenue', value: `$${totalRevenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
        { label: 'Total Orders', value: String(totalOrders) },
        { label: 'Months Covered', value: String(data.length) },
      ],
      data,
    };
  }

  if (metric === 'sales_by_category') {
    const match = { saleDate: { $gte: since } };
    const rows = await Sale.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$category',
          revenue: { $sum: '$totalAmount' },
          units: { $sum: '$quantitySold' },
          orders: { $sum: 1 },
        },
      },
      { $sort: { revenue: -1 } },
    ]);

    const data = rows.map((r) => ({
      label: r._id,
      revenue: Number((r.revenue || 0).toFixed(2)),
      units: r.units,
      orders: r.orders,
    }));

    return {
      title: title || 'Sales Comparison by Category',
      metric,
      chartType: chartType === 'table' ? 'table' : 'bar',
      dateRangeLabel: `Last ${daysNum} days`,
      xKey: 'label',
      series: [
        { key: 'revenue', label: 'Revenue ($)' },
        { key: 'units', label: 'Units Sold' },
      ],
      summaryCards: [
        { label: 'Categories', value: String(data.length) },
        { label: 'Top Category', value: data[0]?.label || 'N/A' },
        { label: 'Total Revenue', value: `$${data.reduce((s, d) => s + d.revenue, 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
      ],
      data,
    };
  }

  if (metric === 'top_selling_products') {
    const match = { saleDate: { $gte: since } };
    if (category && category !== 'all') match.category = category;

    const rows = await Sale.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$product',
          label: { $first: '$productName' },
          sku: { $first: '$sku' },
          units: { $sum: '$quantitySold' },
          revenue: { $sum: '$totalAmount' },
        },
      },
      { $sort: { units: -1, revenue: -1 } },
      { $limit: limitNum },
    ]);

    const data = rows.map((r) => ({
      label: r.label,
      sku: r.sku,
      units: r.units,
      revenue: Number((r.revenue || 0).toFixed(2)),
    }));

    return {
      title: title || `Top ${limitNum} Selling Products`,
      metric,
      chartType: chartType === 'table' ? 'table' : 'bar',
      dateRangeLabel: `Last ${daysNum} days`,
      xKey: 'label',
      series: [
        { key: 'revenue', label: 'Revenue ($)' },
        { key: 'units', label: 'Units Sold' },
      ],
      summaryCards: [
        { label: 'Products Ranked', value: String(data.length) },
        { label: 'Leader', value: data[0]?.label || 'N/A' },
        { label: 'Top Units', value: String(data[0]?.units || 0) },
      ],
      data,
    };
  }

  if (metric === 'low_stock_products') {
    const rows = await Product.find({
      $expr: { $lte: ['$stockQuantity', '$lowStockThreshold'] },
    })
      .sort({ stockQuantity: 1 })
      .limit(limitNum > 5 ? limitNum : 12)
      .lean();

    const data = rows.map((p) => ({
      label: p.name,
      sku: p.sku,
      category: p.category,
      stock: p.stockQuantity,
      threshold: p.lowStockThreshold,
    }));

    return {
      title: title || 'Critically Low & Out-of-Stock Inventory',
      metric,
      chartType: chartType === 'bar' ? 'bar' : 'table',
      dateRangeLabel: 'Current Snapshot',
      xKey: 'label',
      series: [
        { key: 'stock', label: 'Current Stock' },
        { key: 'threshold', label: 'Threshold' },
      ],
      summaryCards: [
        { label: 'Flagged Products', value: String(data.length) },
        { label: 'Out of Stock', value: String(data.filter((d) => d.stock === 0).length) },
        { label: 'Lowest SKU', value: data[0]?.sku || 'None' },
      ],
      data,
    };
  }

  if (metric === 'inventory_by_category') {
    const rows = await Product.aggregate([
      {
        $group: {
          _id: '$category',
          units: { $sum: '$stockQuantity' },
          products: { $sum: 1 },
          value: { $sum: { $multiply: ['$stockQuantity', '$price'] } },
        },
      },
      { $sort: { units: -1 } },
    ]);

    const data = rows.map((r) => ({
      label: r._id,
      units: r.units,
      products: r.products,
      value: Number((r.value || 0).toFixed(2)),
    }));

    return {
      title: title || 'Inventory Distribution by Category',
      metric,
      chartType: chartType === 'table' ? 'table' : 'bar',
      dateRangeLabel: 'Current Snapshot',
      xKey: 'label',
      series: [{ key: 'units', label: 'Stock Units' }],
      summaryCards: [
        { label: 'Categories', value: String(data.length) },
        { label: 'Total Units', value: String(data.reduce((s, d) => s + d.units, 0)) },
        { label: 'Total Value', value: `$${data.reduce((s, d) => s + d.value, 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
      ],
      data,
    };
  }

  if (metric === 'month_over_month_sales') {
    const now = new Date();
    const startOfCurrent = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfPrev = new Date(now.getFullYear(), now.getMonth() - 1, 1);

    const [currAgg, prevAgg] = await Promise.all([
      Sale.aggregate([
        { $match: { saleDate: { $gte: startOfCurrent } } },
        {
          $group: {
            _id: null,
            revenue: { $sum: '$totalAmount' },
            units: { $sum: '$quantitySold' },
            orders: { $sum: 1 },
          },
        },
      ]),
      Sale.aggregate([
        { $match: { saleDate: { $gte: startOfPrev, $lt: startOfCurrent } } },
        {
          $group: {
            _id: null,
            revenue: { $sum: '$totalAmount' },
            units: { $sum: '$quantitySold' },
            orders: { $sum: 1 },
          },
        },
      ]),
    ]);

    const curr = currAgg[0] || { revenue: 0, units: 0, orders: 0 };
    const prev = prevAgg[0] || { revenue: 0, units: 0, orders: 0 };
    const deltaPct =
      prev.revenue > 0
        ? (((curr.revenue - prev.revenue) / prev.revenue) * 100).toFixed(1)
        : 'N/A';

    const data = [
      {
        label: `${monthNames[startOfPrev.getMonth()]} ${startOfPrev.getFullYear()}`,
        revenue: Number((prev.revenue || 0).toFixed(2)),
        units: prev.units,
        orders: prev.orders,
      },
      {
        label: `${monthNames[startOfCurrent.getMonth()]} ${startOfCurrent.getFullYear()}`,
        revenue: Number((curr.revenue || 0).toFixed(2)),
        units: curr.units,
        orders: curr.orders,
      },
    ];

    return {
      title: title || 'Month-over-Month Sales Comparison',
      metric,
      chartType: 'bar',
      dateRangeLabel: 'Current vs Previous Month',
      xKey: 'label',
      series: [{ key: 'revenue', label: 'Revenue ($)' }],
      summaryCards: [
        { label: 'Current Month', value: `$${Number(curr.revenue || 0).toFixed(2)}` },
        { label: 'Previous Month', value: `$${Number(prev.revenue || 0).toFixed(2)}` },
        { label: 'Change', value: deltaPct === 'N/A' ? 'N/A' : `${Number(deltaPct) >= 0 ? '+' : ''}${deltaPct}%` },
      ],
      data,
    };
  }

  // product_stock_movement
  const historyFilter = {};
  if (productQuery && String(productQuery).trim()) {
    const rx = new RegExp(escapeRegex(String(productQuery).trim()), 'i');
    historyFilter.$or = [{ productName: rx }, { sku: rx }];
  }

  const historyRows = await InventoryHistory.find(historyFilter)
    .sort({ createdAt: 1 })
    .limit(30)
    .lean();

  const data = historyRows.map((h) => ({
    label: new Date(h.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    productName: h.productName,
    sku: h.sku,
    stock: h.updatedStock,
    change: h.changeAmount,
    reason: h.reason,
  }));

  return {
    title: title || `Stock Movement${productQuery ? `: ${productQuery}` : ''}`,
    metric: 'product_stock_movement',
    chartType: chartType === 'table' ? 'table' : 'line',
    dateRangeLabel: `Latest ${data.length} movements`,
    xKey: 'label',
    series: [{ key: 'stock', label: 'Stock Level' }],
    summaryCards: [
      { label: 'Movements', value: String(data.length) },
      { label: 'Latest Stock', value: data.length ? String(data[data.length - 1].stock) : 'N/A' },
      { label: 'Product', value: data[0]?.sku || productQuery || 'All' },
    ],
    data,
  };
}
