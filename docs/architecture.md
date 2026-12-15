# System Architecture

## Overview

The **Agentic E-Commerce Admin & Inventory Management System** is structured as three cleanly separated Node.js/React applications backed by MongoDB:

1. **Frontend (`frontend/`)**: React 18 + Vite + Tailwind CSS + Recharts + Framer Motion monochrome admin workspace. Communicates exclusively with the Express REST API over HTTPS using JWT bearer tokens.
2. **Backend (`backend/`)**: Express.js + Mongoose REST API implementing human RBAC, catalog CRUD, size-wise inventory tracking with audit history, SheetJS Excel/CSV processing, Google Gemini natural-language command routing, and Agent-facing JSON endpoints.
3. **MCP Server (`mcp-server/`)**: Standalone TypeScript server built with `@modelcontextprotocol/sdk` using Streamable HTTP transport (`POST /mcp`). Translates external MCP client tool calls into authenticated HTTP requests against `/api/agent/*`.

## Architecture Diagram

```mermaid
flowchart LR
    subgraph Clients
        UI[Admin Web App<br/>React + Vite + Recharts]
        MCPClient[External AI / MCP Client]
        RestAgent[Direct Agent Client]
    end

    subgraph Services
        API[Express Backend API<br/>backend/server.js]
        MCP[TypeScript MCP Server<br/>mcp-server/src/index.ts]
    end

    subgraph External & Data
        DB[(MongoDB Atlas / Local)]
        Gemini[Google Gemini API<br/>@google/genai]
    end

    UI -->|JWT Bearer + HTTPS| API
    MCPClient -->|Streamable HTTP POST /mcp| MCP
    MCP -->|X-API-Key + HTTPS| API
    RestAgent -->|X-API-Key + HTTPS| API
    API -->|Mongoose ODM| DB
    API -->|Structured JSON Intent| Gemini
```

## Request & Security Flows

### 1. Human Admin & AI Assistant Flow
1. User logs in via `POST /api/auth/login` and receives a signed JWT.
2. Protected routes validate the JWT (`authenticateHuman`) and check role permissions (`requireRole`).
3. On the **AI Assistant** page, prompts are sent to `POST /api/assistant/prompt`.
4. The backend sends the prompt + strict allowlisted operation schema to **Google Gemini** (`@google/genai`).
5. Gemini returns structured JSON (`operation`, `params`, `requiresConfirmation`). It **never** generates database queries or executable code.
6. The backend validates the JSON with Zod, checks the human user's RBAC permissions, gates destructive/consequential actions behind explicit confirmation, executes the existing backend service, and returns structured results or dynamic dashboard datasets from MongoDB.

### 2. Agent JSON API & MCP Flow
1. An Admin registers an Agent in `/agents` and receives a one-time API key (`agk_...`). Only the SHA-256 hash is stored in MongoDB.
2. An external client connects to the MCP Server (`POST /mcp`) or calls `/api/agent/*` directly.
3. Every tool in `mcp-server/src/tools/inventoryTools.ts` calls the backend's `/api/agent/*` endpoints with `X-API-Key`.
4. The backend middleware (`authenticateAgent` + `requireAgentPermission`) verifies the key hash, checks `isActive`, enforces `read:products`, `read:inventory`, `write:inventory`, or `read:sales`, and logs any stock mutations to `InventoryHistory`.
