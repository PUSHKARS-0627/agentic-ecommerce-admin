# Authentication & Role-Based Access Control (RBAC)

The system enforces two independent authentication mechanisms: **Human JWT Authentication** for the Admin Dashboard and **Agent API Key Authentication** for programmatic `/api/agent/*` and MCP traffic.

---

## 1. Human Authentication

- **Password Storage**: Passwords are hashed using `bcrypt` (10 salt rounds) via `User.hashPassword()` and stored in `passwordHash` (`select: false`).
- **Login**: `POST /api/auth/login` verifies email, `isActive === true`, and bcrypt password match, returning a signed JWT (`sub`, `role`, `email`).
- **Session Verification**: `authenticateHuman` validates the `Authorization: Bearer <token>` header, fetches the live user record from MongoDB, and rejects deactivated accounts (`HTTP 403`).
- **Self-Role Protection**: `PATCH /api/auth/profile` permits updating only `name` and rejects any attempt to modify `role` or `isActive` (`HTTP 403`).

### Human Roles & Permission Matrix

| Capability | `admin` | `inventory_manager` | `analyst` |
| --- | :---: | :---: | :---: |
| View Dashboard, Products, Inventory, Sales | Yes | Yes | Yes |
| Export Inventory / Sales (`.xlsx` / `.csv`) | Yes | Yes | Yes |
| AI Assistant (Read & Dynamic Dashboards) | Yes | Yes | Yes |
| Adjust Stock (`POST /api/inventory/update`) | Yes | Yes | No |
| Upload Excel/CSV Inventory (`POST /api/excel/inventory/upload`) | Yes | Yes | No |
| AI Assistant (Stock Updates & Excel Uploads) | Yes | Yes | No |
| Create / Edit / Delete Products | Yes | No | No |
| AI Assistant (Product Add / Update / Delete) | Yes | No | No |
| Manage Users & Roles (`/api/auth/users`) | Yes | No | No |
| Register / Deactivate AI Agents (`/api/agents`) | Yes | No | No |

---

## 2. Agent Authentication & Granular Permissions

External agents and the MCP Server authenticate separately from human users.

- **Key Generation**: `Agent.generateApiKey()` creates a 24-byte cryptographic token prefixed with `agk_`. The raw key is displayed **once** to the Admin at creation or rotation.
- **Storage**: Only the `sha256` hash (`apiKeyHash`) and a non-secret display prefix (`keyPrefix`) are stored in MongoDB.
- **Validation (`authenticateAgent`)**:
  1. Extracts key from `X-API-Key` header (or `Authorization: Bearer agk_...`).
  2. Computes `sha256(key)` and looks up the matching `Agent` document.
  3. Verifies `agent.isActive === true` (deactivated agents receive `HTTP 403`).
  4. Updates `lastUsedAt` timestamp.
- **Permission Enforcement (`requireAgentPermission`)**:
  - `GET /api/agent/products` & `GET /api/agent/products/:id` → `read:products`
  - `GET /api/agent/inventory` & `GET /api/agent/inventory/low-stock` → `read:inventory`
  - `GET /api/agent/sales` → `read:sales`
  - `POST /api/agent/inventory/update` → `write:inventory`

### Built-in Agent Profiles

- **Inventory Reader**: `['read:products', 'read:inventory']`
- **Inventory Manager**: `['read:products', 'read:inventory', 'write:inventory']`
- **Sales Analyst**: `['read:products', 'read:sales']`
- **Full Read-Only**: `['read:products', 'read:inventory', 'read:sales']`

Any call outside an agent's granted permissions is rejected server-side with `HTTP 403`.
