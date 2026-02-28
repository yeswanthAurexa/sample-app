# Step-by-Step Guide: Create a .NET Web API + Next.js Project

> **Two separate projects that talk to each other.**
> Backend: `D:\SampleApi` (.NET 8 Web API)
> Frontend: `D:\sample-app` (Next.js with TypeScript + Tailwind)

---

## Project Architecture

```
Browser (localhost:3000)          .NET API (localhost:5248)
┌──────────────────────┐         ┌──────────────────────┐
│   Next.js Frontend   │  HTTP   │   ASP.NET Core API   │
│   (React + TS)       │ ──────> │   (Controllers)      │
│                      │  JSON   │                      │
│   D:\sample-app      │ <────── │   D:\SampleApi       │
└──────────────────────┘         └──────────────────────┘
     Port 3000                        Port 5248
```

---

## Part 1: Create the .NET Web API (Backend)

### Step 1: Create the Project

Open a terminal and run:

```powershell
dotnet new webapi -n SampleApi -o D:\SampleApi --framework net8.0 --use-controllers
```

**What this does:**
- `dotnet new webapi` — creates an ASP.NET Core Web API project template
- `-n SampleApi` — project name
- `-o D:\SampleApi` — output folder
- `--framework net8.0` — targets .NET 8
- `--use-controllers` — uses controller-based pattern (not minimal APIs)

**What gets created:**

```
D:\SampleApi/
├── Controllers/
│   └── WeatherForecastController.cs   ← Sample controller (GET /WeatherForecast)
├── Models/                            ← (we'll add this)
├── Properties/
│   └── launchSettings.json            ← Ports & launch config
├── Program.cs                         ← Entry point (DI + middleware)
├── SampleApi.csproj                   ← Project file (like package.json)
├── SampleApi.http                     ← HTTP test file
├── WeatherForecast.cs                 ← Sample model
├── appsettings.json                   ← Configuration
└── appsettings.Development.json       ← Dev-specific config
```

### Step 2: Understand Program.cs

```csharp
// D:\SampleApi\Program.cs — This is your ENTIRE app setup

var builder = WebApplication.CreateBuilder(args);

// ── SERVICES (Dependency Injection Registration) ──
builder.Services.AddControllers();           // Register MVC controllers
builder.Services.AddEndpointsApiExplorer();  // Enable API documentation
builder.Services.AddSwaggerGen();            // Swagger UI for testing

var app = builder.Build();

// ── MIDDLEWARE PIPELINE (order matters!) ──
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();      // Enable /swagger endpoint
    app.UseSwaggerUI();    // Enable Swagger UI page
}

app.UseAuthorization();    // Authorization middleware
app.MapControllers();      // Map attribute-routed controllers

app.Run();                 // Start the server
```

### Step 3: Understand the Default Controller

```csharp
// D:\SampleApi\Controllers\WeatherForecastController.cs

[ApiController]                    // Enables automatic model validation
[Route("[controller]")]            // URL = /WeatherForecast
public class WeatherForecastController : ControllerBase
{
    [HttpGet]                      // GET /WeatherForecast
    public IEnumerable<WeatherForecast> Get()
    {
        // Returns 5 random weather forecasts
        return Enumerable.Range(1, 5).Select(index => new WeatherForecast
        {
            Date = DateOnly.FromDateTime(DateTime.Now.AddDays(index)),
            TemperatureC = Random.Shared.Next(-20, 55),
            Summary = Summaries[Random.Shared.Next(Summaries.Length)]
        }).ToArray();
    }
}
```

### Step 4: Add CORS (Allow Frontend to Call API)

By default, browsers block requests from `localhost:3000` (Next.js) to `localhost:5248` (API) due to **CORS** (Cross-Origin Resource Sharing). We need to explicitly allow it.

Edit `D:\SampleApi\Program.cs`:

```csharp
var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// ✅ ADD THIS — Allow Next.js (port 3000) to call this API
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowNextJs", policy =>
    {
        policy.WithOrigins("http://localhost:3000")
              .AllowAnyHeader()
              .AllowAnyMethod();
    });
});

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

// ✅ ADD THIS — Enable CORS (must be BEFORE UseAuthorization)
app.UseCors("AllowNextJs");

app.UseAuthorization();
app.MapControllers();
app.Run();
```

**Why CORS?** Browsers enforce a security policy: JavaScript on one domain cannot call APIs on a different domain/port unless the API explicitly allows it. Without CORS, your Next.js app would get `403 Forbidden` errors.

### Step 5: Create a Product Model

Create `D:\SampleApi\Models\Product.cs`:

```csharp
namespace SampleApi.Models;

public class Product
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public decimal Price { get; set; }
    public bool InStock { get; set; }
}
```

### Step 6: Create a Products Controller (Full CRUD)

Create `D:\SampleApi\Controllers\ProductsController.cs`:

```csharp
using Microsoft.AspNetCore.Mvc;
using SampleApi.Models;

namespace SampleApi.Controllers;

[ApiController]
[Route("api/[controller]")]     // URL = /api/products
public class ProductsController : ControllerBase
{
    // In-memory list (replaces a database for this sample)
    private static readonly List<Product> _products = new()
    {
        new Product { Id = 1, Name = "Laptop",     Category = "Electronics", Price = 999.99m, InStock = true },
        new Product { Id = 2, Name = "Headphones", Category = "Electronics", Price = 49.99m,  InStock = true },
        new Product { Id = 3, Name = "Desk Chair", Category = "Furniture",   Price = 299.00m, InStock = false },
        new Product { Id = 4, Name = "Notebook",   Category = "Stationery",  Price = 4.99m,   InStock = true },
        new Product { Id = 5, Name = "Monitor",    Category = "Electronics", Price = 349.99m, InStock = true },
    };

    private static int _nextId = 6;

    // GET api/products — returns all products
    [HttpGet]
    public ActionResult<IEnumerable<Product>> GetAll()
    {
        return Ok(_products);
    }

    // GET api/products/3 — returns one product by ID
    [HttpGet("{id}")]
    public ActionResult<Product> GetById(int id)
    {
        var product = _products.FirstOrDefault(p => p.Id == id);
        if (product is null)
            return NotFound(new { message = $"Product with Id {id} not found" });
        return Ok(product);
    }

    // POST api/products — creates a new product
    [HttpPost]
    public ActionResult<Product> Create([FromBody] Product product)
    {
        product.Id = _nextId++;
        _products.Add(product);
        return CreatedAtAction(nameof(GetById), new { id = product.Id }, product);
    }

    // PUT api/products/3 — updates an existing product
    [HttpPut("{id}")]
    public ActionResult<Product> Update(int id, [FromBody] Product updated)
    {
        var product = _products.FirstOrDefault(p => p.Id == id);
        if (product is null)
            return NotFound(new { message = $"Product with Id {id} not found" });

        product.Name = updated.Name;
        product.Category = updated.Category;
        product.Price = updated.Price;
        product.InStock = updated.InStock;
        return Ok(product);
    }

    // DELETE api/products/3 — deletes a product
    [HttpDelete("{id}")]
    public ActionResult Delete(int id)
    {
        var product = _products.FirstOrDefault(p => p.Id == id);
        if (product is null)
            return NotFound(new { message = $"Product with Id {id} not found" });

        _products.Remove(product);
        return NoContent();
    }
}
```

### Step 7: Run & Test the API

```powershell
cd D:\SampleApi
dotnet run
```

**Test in browser:** Go to `http://localhost:5248/swagger` — you'll see Swagger UI with all endpoints.

**Test via curl:**
```powershell
# Get all products
curl http://localhost:5248/api/products

# Get one product
curl http://localhost:5248/api/products/1

# Create a product
curl -X POST http://localhost:5248/api/products -H "Content-Type: application/json" -d '{"name":"Keyboard","category":"Electronics","price":79.99,"inStock":true}'

# Delete a product
curl -X DELETE http://localhost:5248/api/products/3
```

---

## Part 2: Create the Next.js Frontend

### Step 1: Create the Project

```powershell
npx create-next-app@latest D:\sample-app --typescript --tailwind --eslint --app --src-dir --use-npm
```

**What this does:**
- `npx create-next-app@latest` — runs the latest Next.js project scaffolder
- `--typescript` — adds TypeScript support
- `--tailwind` — adds Tailwind CSS for styling
- `--eslint` — adds linting
- `--app` — uses App Router (the modern routing system)
- `--src-dir` — puts code inside `src/` folder for cleanliness
- `--use-npm` — uses npm instead of yarn/pnpm

**What gets created:**

```
D:\sample-app/
├── src/
│   └── app/
│       ├── layout.tsx      ← Root layout (wraps ALL pages — like _Layout.cshtml)
│       ├── page.tsx         ← Home page (URL: /)
│       └── globals.css     ← Global styles + Tailwind imports
├── public/                 ← Static files (images, icons)
├── package.json            ← Dependencies + scripts (like .csproj)
├── tsconfig.json           ← TypeScript configuration
├── next.config.ts          ← Next.js settings
├── postcss.config.mjs      ← PostCSS (used by Tailwind)
└── eslint.config.mjs       ← Linting rules
```

### Step 2: Understand the Key Files

#### layout.tsx — The Root Layout (like _Layout.cshtml or Program.cs middleware)

```tsx
// D:\sample-app\src\app\layout.tsx
// This wraps EVERY page. Like ASP.NET's _Layout.cshtml.

import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Create Next App",        // Browser tab title
  description: "Generated by create next app",
};

export default function RootLayout({
  children,                         // Whatever page is currently active
}: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}                  {/* Your page renders HERE */}
      </body>
    </html>
  );
}
```

#### page.tsx — The Home Page

```tsx
// D:\sample-app\src\app\page.tsx
// This is the "/" route — like [HttpGet("/")] in a Controller

export default function Home() {
  return (
    <div>
      <h1>Hello World</h1>
    </div>
  );
}
```

**Routing rule:** `src/app/page.tsx` → URL `/`. `src/app/products/page.tsx` → URL `/products`.

### Step 3: Create a Products Page (Server Component — Thin Wrapper)

Create `D:\sample-app\src\app\products\page.tsx`:

```tsx
// This is a SERVER component (the default). It's a thin wrapper.
// Just like a thin Controller in .NET — it delegates to the real component.

import ProductsClient from "./ProductsClient";

export default function ProductsPage() {
  return <ProductsClient />;
}
```

### Step 4: Create the Products Client Component (All the Logic)

Create `D:\sample-app\src\app\products\ProductsClient.tsx`:

```tsx
"use client";  // ← REQUIRED: This component uses useState, useEffect, onClick

import { useEffect, useState } from "react";
import Link from "next/link";

// ── TypeScript interface (like a C# DTO) ──
interface Product {
  id: number;
  name: string;
  category: string;
  price: number;
  inStock: boolean;
}

const API_URL = "http://localhost:5248/api";

export default function ProductsClient() {
  // ── State (like private fields in a ViewModel) ──
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [newProduct, setNewProduct] = useState({
    name: "", category: "", price: 0, inStock: true,
  });

  // ── Fetch products on mount (like OnInitialized / constructor) ──
  useEffect(() => {
    fetchProducts();
  }, []);  // Empty array = run ONCE when component appears

  const fetchProducts = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(`${API_URL}/products`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data: Product[] = await response.json();
      setProducts(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch");
    } finally {
      setLoading(false);
    }
  };

  // ── Create product (POST to API) ──
  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();  // Prevent page refresh
    try {
      const response = await fetch(`${API_URL}/products`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newProduct),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      setShowForm(false);
      await fetchProducts();  // Refresh list
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create");
    }
  };

  // ── Delete product (DELETE from API) ──
  const handleDelete = async (id: number) => {
    const response = await fetch(`${API_URL}/products/${id}`, { method: "DELETE" });
    if (response.ok) await fetchProducts();
  };

  // ── Three states: Loading → Error → Data ──
  if (loading) return <div>Loading...</div>;
  if (error)   return <div>Error: {error}. Is the API running?</div>;

  return (
    <div>
      <h1>Products</h1>
      <button onClick={() => setShowForm(!showForm)}>+ Add Product</button>

      {/* Create Form */}
      {showForm && (
        <form onSubmit={handleCreate}>
          <input value={newProduct.name}
                 onChange={e => setNewProduct({...newProduct, name: e.target.value})}
                 placeholder="Name" required />
          <input value={newProduct.category}
                 onChange={e => setNewProduct({...newProduct, category: e.target.value})}
                 placeholder="Category" required />
          <input type="number" step="0.01" value={newProduct.price}
                 onChange={e => setNewProduct({...newProduct, price: parseFloat(e.target.value)})}
                 placeholder="Price" required />
          <button type="submit">Save</button>
        </form>
      )}

      {/* Products Table */}
      <table>
        <thead>
          <tr><th>ID</th><th>Name</th><th>Category</th><th>Price</th><th>Stock</th><th></th></tr>
        </thead>
        <tbody>
          {products.map(product => (       // Like @foreach in Razor
            <tr key={product.id}>          {/* key is REQUIRED for lists */}
              <td>{product.id}</td>
              <td>{product.name}</td>
              <td>{product.category}</td>
              <td>${product.price.toFixed(2)}</td>
              <td>{product.inStock ? "✅" : "❌"}</td>
              <td><button onClick={() => handleDelete(product.id)}>Delete</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
```

> **Note:** The actual file at `D:\sample-app\src\app\products\ProductsClient.tsx` has full Tailwind styling. The code above is simplified to focus on the concepts.

### Step 5: Run the Frontend

```powershell
cd D:\sample-app
npm run dev
```

Open `http://localhost:3000` in your browser. Click **"View Products"** to see data from the .NET API.

---

## Part 3: Running Both Together

### Terminal 1 — Start the .NET API:
```powershell
cd D:\SampleApi
dotnet run
```
Wait for: `Now listening on: http://localhost:5248`

### Terminal 2 — Start the Next.js Frontend:
```powershell
cd D:\sample-app
npm run dev
```
Wait for: `✓ Ready in Xs` → Open `http://localhost:3000`

### Verify the Full Flow:
1. Go to `http://localhost:3000` → See the home page
2. Click **"View Products"** → See the product list from the API
3. Click **"+ Add Product"** → Fill the form → Click **Save** → See it appear
4. Click **Delete** on a row → It disappears
5. Go to `http://localhost:5248/swagger` → Test API directly

---

## Concept Mapping: What You Just Built

| .NET Concept | What You Did | Next.js Equivalent |
|-------------|-------------|-------------------|
| `dotnet new webapi` | Created API project | `npx create-next-app` |
| `Program.cs` | DI + middleware setup | `layout.tsx` |
| `Controller` | `ProductsController.cs` | `page.tsx` (thin route) |
| `Model (DTO)` | `Product.cs` | `interface Product` in TypeScript |
| `[HttpGet]` | API endpoint | `fetch()` call from frontend |
| `appsettings.json` | Configuration | `const API_URL = "..."` |
| `AddCors()` | Accept cross-origin requests | N/A (browser security) |
| `[Route("api/[controller]")]` | URL routing | Folder structure (`/products/`) |
| `ActionResult<T>` | Typed API response | `Response` + `response.json()` |
| `DI registration` | `builder.Services.Add...` | `useState`, `useEffect` hooks |

---

## Key Takeaways

### 1. Two Separate Projects, Two Separate Servers
   - The API runs on port **5248** (configurable in `launchSettings.json`)
   - Next.js runs on port **3000** (default)
   - They communicate via HTTP (JSON)

### 2. CORS is Required
   - Without `AddCors()` on the API, the browser blocks frontend requests
   - This is a **browser security feature**, not a .NET issue

### 3. Server Components vs Client Components
   - `page.tsx` = Server Component (thin wrapper, no hooks)
   - `ProductsClient.tsx` = Client Component (`'use client'` — all interactivity)

### 4. The Three States Pattern
   Every component that fetches data must handle:
   - **Loading** → Show spinner
   - **Error** → Show error message + retry
   - **Data** → Show the actual content

### 5. File = Route
   - `src/app/page.tsx` → `/`
   - `src/app/products/page.tsx` → `/products`
   - No route configuration needed!

---

## Project Locations

| Project | Path | Run Command | URL |
|---------|------|-------------|-----|
| .NET API | `D:\SampleApi` | `dotnet run` | http://localhost:5248 |
| Next.js | `D:\sample-app` | `npm run dev` | http://localhost:3000 |
| Swagger | — | — | http://localhost:5248/swagger |

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| `CORS error` in browser console | Make sure `app.UseCors("AllowNextJs")` is in Program.cs BEFORE `UseAuthorization` |
| `Failed to fetch` in products page | Make sure the .NET API is running (`dotnet run` in `D:\SampleApi`) |
| Next.js won't start | Run `npm install` in `D:\sample-app` first |
| Port 5248 already in use | Stop other dotnet processes or change port in `launchSettings.json` |
| Port 3000 already in use | Stop other node processes or run `npm run dev -- -p 3001` |

---

## Next Steps (After You're Comfortable)

1. **Add a database** — Replace the in-memory list with EF Core + SQLite
2. **Add validation** — FluentValidation on backend, Zod on frontend
3. **Add Redux** — Move state management from `useState` to Redux Toolkit
4. **Add React Hook Form** — Replace manual form state with `useForm()`
5. **Add authentication** — JWT auth on API, ProtectedRoute on frontend
6. **Study QcMetric-App** — See how these exact patterns are used at enterprise scale

---

## Part 4: What Was Added — JWT Authentication

### How JWT Works in This Project

```
Frontend (Next.js)                          Backend (.NET API)
┌──────────────────────┐                    ┌──────────────────────┐
│ 1. User enters       │  POST /api/auth/   │ 2. Validate creds    │
│    username+password  │ ──────────────────>│    Hash password      │
│                       │                    │    Generate JWT token │
│ 3. Store token in     │  { token: "..." }  │                      │
│    localStorage       │ <──────────────────│                      │
│                       │                    │                      │
│ 4. Send token in      │  Authorization:    │ 5. [Authorize] attr  │
│    every request      │  Bearer <token>    │    validates token    │
│    header             │ ──────────────────>│    automatically      │
└──────────────────────┘                    └──────────────────────┘
```

### Backend Files Added

| File | Purpose |
|------|---------|
| `Models/LoginRequest.cs` | DTO for login form data |
| `Models/RegisterRequest.cs` | DTO for registration form data |
| `Models/AuthResponse.cs` | DTO returned after login (contains JWT token) |
| `Models/UserRecord.cs` | User entity (stored in-memory) |
| `Controllers/AuthController.cs` | `/api/auth/login` and `/api/auth/register` |
| `appsettings.json` | JWT Key, Issuer, Audience configuration |
| `Program.cs` | Added `AddAuthentication().AddJwtBearer()` + `UseAuthentication()` |

### Frontend Files Added

| File | Route | Purpose |
|------|-------|---------|
| `src/app/login/page.tsx` | `/login` | Server component wrapper |
| `src/app/login/LoginClient.tsx` | — | Login/Register form with JWT storage |
| `src/app/Navbar.tsx` | — | Responsive nav with auth status |

### Protected Endpoints

After adding JWT, these endpoints require `Authorization: Bearer <token>`:
- `POST /api/products` (create)
- `PUT /api/products/{id}` (update)
- `DELETE /api/products/{id}` (delete)
- `POST /api/files/upload` (upload)
- `DELETE /api/files/{name}` (delete file)

**Public endpoints** (no auth needed): `GET /api/products`, `GET /api/files`, `GET /api/files/{name}`

### Demo Credentials
- **Username:** `demo`
- **Password:** `password123`

---

## Part 5: What Was Added — File Upload

### Backend: FilesController

| Endpoint | Method | Auth? | Description |
|----------|--------|-------|-------------|
| `/api/files` | GET | No | List all uploaded files |
| `/api/files/upload` | POST | Yes | Upload files (multipart/form-data) |
| `/api/files/{name}` | GET | No | Download a file |
| `/api/files/{name}` | DELETE | Yes | Delete a file |

**Files are stored in:** `D:\SampleApi\Uploads\` (created automatically)

**Security features:**
- Max 10 MB per file
- Only allowed extensions: `.jpg`, `.jpeg`, `.png`, `.gif`, `.pdf`, `.txt`, `.csv`, `.xlsx`, `.docx`, `.zip`
- Path traversal prevention (sanitized filenames)
- Unique timestamped filenames prevent overwrites

### Frontend: Upload Page

| File | Route | Purpose |
|------|-------|---------|
| `src/app/upload/page.tsx` | `/upload` | Server component wrapper |
| `src/app/upload/UploadClient.tsx` | — | Drag-and-drop upload + file list |

### Files Added

| File | Purpose |
|------|---------|
| `Models/FileUploadResponse.cs` | DTO for upload result |
| `Controllers/FilesController.cs` | Upload/download/list/delete endpoints |

---

## Part 6: Responsive Design — Tailwind CSS

### How Responsive Design Works

Tailwind uses **mobile-first** breakpoints. Classes apply to the stated breakpoint **and up**:

| Breakpoint | Tailwind Prefix | Screen Width | Typical Device |
|-----------|----------------|-------------|---------------|
| Default | (none) | 0px+ | Mobile phones |
| `sm:` | Small | 640px+ | Large phones |
| `md:` | Medium | 768px+ | Tablets |
| `lg:` | Large | 1024px+ | Laptops |
| `xl:` | Extra Large | 1280px+ | Desktops |

### Responsive Patterns Used in This Project

**1. Responsive Navbar (hamburger on mobile):**
```tsx
{/* Desktop nav — hidden on mobile */}
<div className="hidden md:flex">...</div>

{/* Hamburger button — visible only on mobile */}
<button className="md:hidden">☰</button>
```

**2. Table → Card view on mobile:**
```tsx
{/* Desktop: table layout */}
<div className="hidden md:block">
  <table>...</table>
</div>

{/* Mobile: card layout */}
<div className="md:hidden space-y-3">
  {products.map(p => <div className="rounded-lg border p-4">...</div>)}
</div>
```

**3. Responsive grid columns:**
```tsx
{/* 1 column on mobile, 2 on sm+, 3 on md+ */}
<div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
```

**4. Responsive spacing/sizing:**
```tsx
<div className="p-4 sm:p-6 lg:p-8">           {/* Padding scales up */}
<h1 className="text-xl sm:text-2xl lg:text-3xl"> {/* Font scales up */}
```

### Tailwind vs Bootstrap — Comparison

| Feature | Tailwind CSS | Bootstrap |
|---------|-------------|-----------|
| Approach | Utility-first (compose classes) | Component-based (pre-built) |
| Responsive | `sm:`, `md:`, `lg:` prefixes | `col-sm-6`, `d-md-flex` |
| Hide/Show | `hidden md:block` | `d-none d-md-block` |
| Grid | `grid grid-cols-3` | `row` + `col-4` |
| Customization | Fully custom in CSS | Limited to theme variables |
| Bundle Size | Only used classes shipped | Full CSS unless tree-shaken |
| Learning Curve | Steeper (many utilities) | Easier (familiar components) |

**Example — Same layout in both:**
```
Tailwind:  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
Bootstrap: <div className="row">
             <div className="col-12 col-md-6 col-lg-4">
```

This project uses **Tailwind** because it's the default in Next.js, more flexible, and produces smaller bundles. Bootstrap is better for rapid prototyping when you want pre-styled components out of the box.

---

## Part 7: Detailed Next Steps

### Step 1: Local SQL Server Integration

Replace the in-memory lists with a real database using Entity Framework Core + SQL Server.

#### 1a. Install EF Core packages

```powershell
cd D:\SampleApi
dotnet add package Microsoft.EntityFrameworkCore.SqlServer
dotnet add package Microsoft.EntityFrameworkCore.Tools
dotnet add package Microsoft.EntityFrameworkCore.Design
```

#### 1b. Create a DbContext

Create `D:\SampleApi\Data\AppDbContext.cs`:

```csharp
using Microsoft.EntityFrameworkCore;
using SampleApi.Models;

namespace SampleApi.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<Product> Products { get; set; }
    public DbSet<UserRecord> Users { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // Seed initial data (like the in-memory list)
        modelBuilder.Entity<Product>().HasData(
            new Product { Id = 1, Name = "Laptop",     Category = "Electronics", Price = 999.99m, InStock = true },
            new Product { Id = 2, Name = "Headphones", Category = "Electronics", Price = 49.99m,  InStock = true },
            new Product { Id = 3, Name = "Desk Chair", Category = "Furniture",   Price = 299.00m, InStock = false }
        );
    }
}
```

#### 1c. Add connection string to appsettings.json

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Server=localhost;Database=SampleApiDb;Trusted_Connection=True;TrustServerCertificate=True;"
  }
}
```

#### 1d. Register in Program.cs

```csharp
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("DefaultConnection")));
```

#### 1e. Create and run migrations

```powershell
dotnet ef migrations add InitialCreate
dotnet ef database update
```

#### 1f. Update ProductsController to use DbContext

```csharp
public class ProductsController : ControllerBase
{
    private readonly AppDbContext _db;

    public ProductsController(AppDbContext db) { _db = db; }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<Product>>> GetAll()
        => Ok(await _db.Products.ToListAsync());

    [HttpPost]
    [Authorize]
    public async Task<ActionResult<Product>> Create(Product product)
    {
        _db.Products.Add(product);
        await _db.SaveChangesAsync();
        return CreatedAtAction(nameof(GetById), new { id = product.Id }, product);
    }
}
```

---

### Step 2: Redux Toolkit (Frontend State Management)

Replace `useState` with centralized state using Redux Toolkit.

#### 2a. Install packages

```powershell
cd D:\sample-app
npm install @reduxjs/toolkit react-redux
```

#### 2b. Create a Redux store

Create `src/store/store.ts`:

```typescript
import { configureStore } from "@reduxjs/toolkit";
import productsReducer from "./productsSlice";
import authReducer from "./authSlice";

export const store = configureStore({
  reducer: {
    products: productsReducer,
    auth: authReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
```

#### 2c. Create a products slice

Create `src/store/productsSlice.ts`:

```typescript
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";

interface Product {
  id: number; name: string; category: string; price: number; inStock: boolean;
}

interface ProductsState {
  items: Product[];
  loading: boolean;
  error: string | null;
}

// Async thunk — like a service method that dispatches loading/success/error
export const fetchProducts = createAsyncThunk("products/fetchAll", async () => {
  const res = await fetch("http://localhost:5248/api/products");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as Product[];
});

const productsSlice = createSlice({
  name: "products",
  initialState: { items: [], loading: false, error: null } as ProductsState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchProducts.pending,   (state) => { state.loading = true; })
      .addCase(fetchProducts.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
      })
      .addCase(fetchProducts.rejected,  (state, action) => {
        state.loading = false;
        state.error = action.error.message ?? "Failed";
      });
  },
});

export default productsSlice.reducer;
```

#### 2d. Use in components

```tsx
import { useSelector, useDispatch } from "react-redux";
import { fetchProducts } from "@/store/productsSlice";
import type { RootState, AppDispatch } from "@/store/store";

export default function ProductsClient() {
  const dispatch = useDispatch<AppDispatch>();
  const { items, loading, error } = useSelector((state: RootState) => state.products);

  useEffect(() => { dispatch(fetchProducts()); }, [dispatch]);
  // ... render using items, loading, error
}
```

---

### Step 3: React Hook Form + Zod Validation

Replace manual form state with React Hook Form and add schema validation.

#### 3a. Install packages

```powershell
cd D:\sample-app
npm install react-hook-form @hookform/resolvers zod
```

#### 3b. Define a Zod schema

```typescript
import { z } from "zod";

export const productSchema = z.object({
  name:     z.string().min(1, "Name is required"),
  category: z.string().min(1, "Category is required"),
  price:    z.number().min(0.01, "Price must be positive"),
  inStock:  z.boolean(),
});

export type ProductFormData = z.infer<typeof productSchema>;
```

#### 3c. Use in a form component

```tsx
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { productSchema, ProductFormData } from "./schemas";

function AddProductForm() {
  const { register, handleSubmit, formState: { errors } } = useForm<ProductFormData>({
    resolver: zodResolver(productSchema),
  });

  const onSubmit = (data: ProductFormData) => {
    fetch("/api/products", { method: "POST", body: JSON.stringify(data) });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <input {...register("name")} />
      {errors.name && <span>{errors.name.message}</span>}
      {/* ... */}
    </form>
  );
}
```

---

### Step 4: Backend Validation with FluentValidation

#### 4a. Install

```powershell
cd D:\SampleApi
dotnet add package FluentValidation.AspNetCore
```

#### 4b. Create a validator

```csharp
using FluentValidation;
using SampleApi.Models;

public class ProductValidator : AbstractValidator<Product>
{
    public ProductValidator()
    {
        RuleFor(p => p.Name).NotEmpty().MaximumLength(100);
        RuleFor(p => p.Category).NotEmpty();
        RuleFor(p => p.Price).GreaterThan(0);
    }
}
```

#### 4c. Register in Program.cs

```csharp
builder.Services.AddFluentValidationAutoValidation();
builder.Services.AddValidatorsFromAssemblyContaining<ProductValidator>();
```

---

### Step 5: Protected Routes (Frontend)

Create a higher-order component to protect pages that require login:

```tsx
// src/components/ProtectedRoute.tsx
"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("jwt_token");
    if (!token) {
      router.push("/login");
    } else {
      setChecked(true);
    }
  }, [router]);

  if (!checked) return <div>Checking auth...</div>;
  return <>{children}</>;
}

// Usage in a page:
// import ProtectedRoute from "@/components/ProtectedRoute";
// export default function AdminPage() {
//   return <ProtectedRoute><AdminDashboard /></ProtectedRoute>;
// }
```

---

### Step 6: Environment Variables

Instead of hardcoding `http://localhost:5248/api`, use environment variables:

**Frontend** — Create `D:\sample-app\.env.local`:
```
NEXT_PUBLIC_API_URL=http://localhost:5248/api
```

Use in code:
```tsx
const API_URL = process.env.NEXT_PUBLIC_API_URL;
```

---

### Learning Roadmap

```
You are here ──────────────────────────────────────────────────>

 ✅ CRUD API       ✅ JWT Auth      → EF Core + SQL Server
 ✅ Next.js UI     ✅ File Upload   → Redux Toolkit
 ✅ Responsive     ✅ CORS          → React Hook Form + Zod
                                    → FluentValidation
                                    → Protected Routes
                                    → Environment Variables
                                    → Deployment (Azure/Vercel)
```

| Priority | What to Learn | Why |
|----------|--------------|-----|
| 1 | EF Core + SQL Server | Real apps need persistent data |
| 2 | Redux Toolkit | Central state management for complex UIs |
| 3 | React Hook Form + Zod | Professional form handling + validation |
| 4 | FluentValidation | Server-side validation (never trust the client!) |
| 5 | Protected Routes | Proper frontend auth guards |
| 6 | Environment Variables | Don't hardcode URLs/secrets |
| 7 | Deployment | Azure App Service (API) + Vercel (Next.js) |
