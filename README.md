# Agentic E-Commerce Admin & Inventory Management System

A full-stack e-commerce admin, inventory control, AI command assistant, agent-ready JSON API, and TypeScript MCP server built with a minimal monochrome interface.

> **Catalog Disclaimer:** The seeded catalog uses representative Nike-inspired demonstration products (`sourceType: "demonstration"`). It is not an official Nike catalog.

---

## Technology Stack

- **Frontend:** React 18, Vite, Tailwind CSS, React Router, Axios, Recharts, Framer Motion, Lucide React
- **Backend:** Node.js, Express.js, MongoDB + Mongoose, JWT, bcrypt, Multer, SheetJS (`xlsx`), Zod
- **AI Integration:** Google Gemini API (`@google/genai`) with strict allowlisted JSON command routing
- **MCP Server:** TypeScript (`@modelcontextprotocol/sdk`) over Streamable HTTP transport

---

## Project Structure

```text
.
├── frontend/                 # React + Vite monochrome admin UI
│   ├── src/
│   │   ├── components/ui/    # Reusable design system (Button, Card, Table, Modal, Charts)
│   │   ├── context/          # AuthContext & ToastContext
│   │   ├── layouts/          # AdminLayout (charcoal sidebar + responsive topbar)
│   │   ├── pages/            # Dashboard, Products, Inventory, Sales, AI Assistant, Excel, Agents, Users, Settings
│   │   ├── services/         # Axios API client & authenticated file downloader
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── vercel.json
│   └── package.json
├── backend/                  # Express + Mongoose API
│   ├── config/               # Environment & MongoDB connection
│   ├── controllers/          # Auth, Products, Inventory, Sales, Excel, AI Assistant, Agents
│   ├── middleware/           # Human JWT/RBAC, Agent API-key auth, Multer upload, error handler
│   ├── models/               # User, Product, InventoryHistory, Sale, Agent
│   ├── routes/               # REST & /api/agent/* route definitions
│   ├── services/             # Shared business logic & Gemini structured router
│   ├── scripts/              # Database seed & sample spreadsheet generators
│   ├── server.js
│   └── package.json
├── mcp-server/               # Standalone TypeScript MCP server
│   ├── src/
│   │   ├── tools/inventoryTools.ts
│   │   ├── backendClient.ts
│   │   └── index.ts
│   ├── tsconfig.json
│   └── package.json
├── sample-data/
│   ├── inventory.xlsx        # Ready-to-upload sample inventory update sheet
│   └── sales.csv             # Sample sales CSV reference
├── docs/
│   ├── architecture.md       # System diagram & request flows
│   ├── auth-rbac.md          # Human & agent authentication/authorization spec
│   └── setup-prompt.md       # Reusable D2C brand onboarding prompt
├── render.yaml               # Render blueprint for backend + MCP server
├── .env.example
└── README.md
```

---

## Installation & Local Setup

### 1. Configure Environment Variables

Copy `.env.example` to `.env` (or create `.env` inside `backend/`, `mcp-server/`, and `frontend/`):

```bash
# Backend (.env)
MONGODB_URI=mongodb://127.0.0.1:27017/agentic_ecommerce
JWT_SECRET=replace_with_a_strong_random_secret_min_32_chars
GEMINI_API_KEY=your_google_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
PORT=5000
FRONTEND_URL=http://localhost:5173

# MCP Server (mcp-server/.env)
BACKEND_API_URL=http://localhost:5000
AGENT_API_KEY=paste_generated_agent_key_from_seed_or_ui
MCP_PORT=3001

# Frontend (frontend/.env — optional locally because Vite proxies /api)
VITE_API_URL=http://localhost:5000
```

### 2. Install Dependencies

```bash
cd backend && npm install
cd ../mcp-server && npm install
cd ../frontend && npm install
```

### 3. Seed MongoDB

Ensure MongoDB (local or MongoDB Atlas URI in `MONGODB_URI`) is reachable, then run:

```bash
cd backend
npm run seed
```

This inserts:
- **3 demo human accounts** (`admin`, `inventory_manager`, `analyst`)
- **22 demonstration products** across **5 categories** (`Running`, `Basketball`, `Training`, `Lifestyle`, `Apparel & Gear`) with size-wise stock
- **36 sales records** spanning the last 6 months
- **10 initial inventory audit history records**
- **2 sample AI agents** (printing their one-time API keys in the terminal)

---

## Running Locally

Start each service in its own terminal:

```bash
# Terminal 1 — Backend API (port 5000)
cd backend
npm run dev

# Terminal 2 — Frontend UI (port 5173)
cd frontend
npm run dev

# Terminal 3 — TypeScript MCP Server (port 3001)
cd mcp-server
npm run dev
```

---

## Demo Account Roles

Seeded accounts are created idempotently via `backend/scripts/seed.js` (credentials configured via `SEED_ADMIN_PASSWORD`, `SEED_INVENTORY_PASSWORD`, and `SEED_ANALYST_PASSWORD` during database seeding; passwords are omitted from this public repository):

| Role | Email | Permissions |
| --- | --- | --- |
| Admin | `admin@athleticdemo.com` | Full access (CRUD, inventory, sales, users, AI agents) |
| Inventory Manager | `inventory@athleticdemo.com` | View catalog/sales, adjust stock, upload/download Excel |
| Analyst | `analyst@athleticdemo.com` | Read-only dashboards, products, sales, and exports |

---

## Example AI Assistant Prompts

- `"Show monthly revenue for the last six months"` *(renders live Recharts line/bar dashboard)*
- `"Compare sales across product categories"`
- `"Show the top five selling products"`
- `"Display products with critically low inventory"`
- `"Show inventory distribution by category"`
- `"Compare this month's sales with the previous month"`
- `"Search products in Running category"`
- `"Increase stock of DEMO-RUN-002 by 10"`
- `"Delete product DEMO-LFS-004"` *(triggers confirmation gate before execution)*
- `"Export all inventory to Excel"` / `"Export low-stock products to CSV"`
- Attach `sample-data/inventory.xlsx` and prompt: `"Upload the attached inventory spreadsheet"`

---

## Agent-Ready JSON Endpoints

All `/api/agent/*` routes require `X-API-Key: agk_...` (or `Authorization: Bearer agk_...`).

| Method & Path | Required Permission | Description |
| --- | --- | --- |
| `GET /api/agent/products` | `read:products` | Paginated product list (`?search`, `?category`, `?page`, `?limit`) |
| `GET /api/agent/products/:id` | `read:products` | Single product by ID or SKU |
| `GET /api/agent/inventory` | `read:inventory` | Inventory summary + paginated items |
| `GET /api/agent/inventory/low-stock` | `read:inventory` | Low & out-of-stock products |
| `GET /api/agent/sales` | `read:sales` | Sales records + revenue summary |
| `POST /api/agent/inventory/update` | `write:inventory` | Adjust stock (`{ sku, size, mode, quantity, reason }`) |

```bash
curl -H "X-API-Key: agk_your_key" http://localhost:5000/api/agent/inventory/low-stock
```

---

## MCP Server & Client Configuration

- **Transport:** Streamable HTTP (`POST /mcp`)
- **Health Check:** `GET /health`
- **Registered Tools:** `get_products`, `get_inventory`, `get_low_stock_products`, `get_sales_summary`, `update_inventory`

### Sample MCP Client Configuration

```json
{
  "mcpServers": {
    "agentic-ecommerce": {
      "type": "streamable-http",
      "url": "https://agentic-ecommerce-mcp-ak8z.onrender.com/mcp",
      "headers": {
        "X-API-Key": "agk_your_agent_api_key_here"
      }
    }
  }
}
```

---

## Deployment Instructions

### 1. MongoDB Atlas
1. Create a free M0 cluster in MongoDB Atlas and whitelist Render outbound IPs (`0.0.0.0/0` for university demo).
2. Copy the connection string into `MONGODB_URI` and run `npm run seed` once against Atlas.

### 2. Backend & MCP Server (Render)
Use the included `render.yaml` Blueprint or create two Web Services:
- **Backend Web Service:** Root Directory `backend`, Build `npm install`, Start `npm start`, Health Check `/api/health`. Set `MONGODB_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, `FRONTEND_URL`.
- **MCP Web Service:** Root Directory `mcp-server`, Build `npm install && npm run build`, Start `npm start`, Health Check `/health`. Set `BACKEND_API_URL` (your Render backend URL) and `AGENT_API_KEY`.

### 3. Frontend (Vercel)
1. Import the GitHub repository into Vercel with Root Directory `frontend`.
2. Framework preset: `Vite`. Build command: `npm run build`. Output directory: `dist`. (`frontend/vercel.json` handles SPA routing.)
3. Set environment variable `VITE_API_URL` to your deployed Render backend URL.

### Live Deployment URLs
- **Admin Application (Vercel):** https://agentic-ecommerce-admin-nu.vercel.app
- **Backend API (Render):** https://agentic-ecommerce-backend-qulf.onrender.com
- **Backend Health:** https://agentic-ecommerce-backend-qulf.onrender.com/api/health
- **Agent JSON API Base:** https://agentic-ecommerce-backend-qulf.onrender.com/api/agent
- **MCP Server (Render):** https://agentic-ecommerce-mcp-ak8z.onrender.com/mcp
- **MCP Health:** https://agentic-ecommerce-mcp-ak8z.onrender.com/health

---

## 5-Minute Demo Video Walkthrough Checklist

1. **0:00 – 1:00 (Auth & Dashboard):** Log in as Admin, show monochrome dashboard KPIs and Recharts visualizations; briefly demonstrate Analyst read-only restrictions.
2. **1:00 – 2:00 (Catalog, Inventory & Excel):** Create/edit a product, adjust size-wise stock and show `InventoryHistory`, upload `sample-data/inventory.xlsx` and export `.xlsx`/`.csv`.
3. **2:00 – 3:30 (AI Assistant & Dynamic Dashboards):** Run natural-language dashboard prompts (monthly revenue, category comparison), trigger confirmation gate on delete, and trigger Excel export via prompt.
4. **3:30 – 5:00 (AI Agents & MCP Server):** Register an agent, copy its one-time API key, invoke MCP tools (`get_inventory`, `update_inventory`), and demonstrate a read-only agent key being rejected with HTTP 403 on write.
