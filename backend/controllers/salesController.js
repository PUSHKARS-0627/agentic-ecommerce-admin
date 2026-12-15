import { asyncHandler } from '../middleware/errorHandler.js';
import {
  listSales,
  getDashboardAnalytics,
  getSalesSummary,
  queryDynamicDashboard,
} from '../services/salesService.js';

export const getSales = asyncHandler(async (req, res) => {
  const { search, startDate, endDate, category, page, limit } = req.query;
  const result = await listSales({
    search,
    startDate,
    endDate,
    category,
    page,
    limit,
  });
  res.json({ success: true, data: result });
});

export const getDashboard = asyncHandler(async (req, res) => {
  const data = await getDashboardAnalytics();
  res.json({ success: true, data });
});

export const getSummary = asyncHandler(async (req, res) => {
  const { days, category } = req.query;
  const data = await getSalesSummary({ days, category });
  res.json({ success: true, data });
});

export const runDynamicDashboard = asyncHandler(async (req, res) => {
  const { metric, chartType, dateRangeDays, limit, category, productQuery, title } =
    req.body || {};
  const data = await queryDynamicDashboard({
    metric,
    chartType,
    dateRangeDays,
    limit,
    category,
    productQuery,
    title,
  });
  res.json({ success: true, data });
});
