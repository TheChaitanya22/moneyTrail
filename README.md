# MoneyTrail 💸

> A local-first personal finance tracker tailored for the Indian banking and UPI ecosystem.

MoneyTrail imports bank statements (CSV/XLSX) from **ICICI Bank** and **Bank of India (BOI)** as the single source of truth, parses payment narrations (extracting UPI VPAs, reference numbers, and payee names), handles idempotent deduplication, applies a prioritized categorization engine, and renders interactive analytics across spend, payees, payment modes, and monthly trends.

---

## 🛠️ Tech Stack

- **Backend**: Java 25, Spring Boot 3.4.2, Maven, Spring Data JPA, Flyway, Validation
- **Database**: PostgreSQL 16 (via Docker Compose)
- **File Parsing**: Apache Commons CSV, Apache POI (`poi-ooxml`)
- **Tests**: JUnit 5, Testcontainers
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, TanStack Query, React Router, Recharts, Lucide React
- **Architecture**: Monorepo (`/backend` and `/frontend`), UUID primary keys, container-ready for self-hosting.

---

## 🚀 Quick Start (Local Development)

### Prerequisites
- **Java 25** (Oracle JDK or OpenJDK)
- **Node.js 26** (`node -v && npm -v`)
- **Maven 3.9+** (`mvn -v`)
- **Docker Desktop** (for PostgreSQL)

### 1. Start PostgreSQL
```bash
docker compose up -d
```
Verifies database running on `localhost:5432` with database `moneytrail`.

### 2. Run Backend
```bash
cd backend
mvn spring-boot:run
```
The backend starts at `http://127.0.0.1:8080`. Flyway automatically executes migrations (`V1__init_schema.sql`, `V2__seed_categories.sql`).

### 3. Run Frontend
```bash
cd frontend
npm run dev
```
The Vite dev server will start at `http://localhost:5173` with proxy configured to `/api`.

---

## 🔒 Security & Privacy
- **100% Local**: Backend binds strictly to `127.0.0.1`.
- **Zero Credential Storage**: No net-banking scraping, passwords, or credentials stored.
- **In-Memory Statement Processing**: Uploaded CSV/Excel files are processed and immediately deleted.
- **Git Hygiene**: Real statement files (`*.csv`, `*.xlsx`), `.env`, and database volumes are strictly git-ignored.

