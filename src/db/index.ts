import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const databaseUrl = process.env.DATABASE_URL;

const globalForDb = globalThis as typeof globalThis & {
  __daftariPool?: Pool;
};

function createPool(): Pool {
  if (!databaseUrl) {
    // قيمة احتياطية أثناء مرحلة next build فقط حتى لا يتوقف جمع المسارات
    return new Pool({
      connectionString: "postgresql://postgres:postgres@127.0.0.1:5432/postgres",
    });
  }

  return new Pool({
    connectionString: databaseUrl,
    ssl: databaseUrl.includes("supabase.co") ? { rejectUnauthorized: false } : undefined,
  });
}

const pool = globalForDb.__daftariPool ?? createPool();

if (process.env.NODE_ENV !== "production") {
  globalForDb.__daftariPool = pool;
}

export const db = drizzle(pool);
