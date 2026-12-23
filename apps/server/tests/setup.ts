import { memoryAdapter } from "better-auth/adapters/memory";
import { vi } from "vitest";

const authPrismaAdapter = await vi.hoisted(async () => {
  const { createRequire } = await import("node:module");
  return createRequire(import.meta.resolve("@EventsHub/auth")).resolve(
    "better-auth/adapters/prisma",
  );
});

vi.mock("@EventsHub/db", () => ({
  default: {
    event: {
      findMany: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    category: { findUnique: vi.fn(), findMany: vi.fn() },
    ticket: {
      create: vi.fn(),
      findUnique: vi.fn(),
      delete: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      updateMany: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      findFirst: vi.fn(),
      createMany: vi.fn(),
    },
    tariff: { count: vi.fn(), upsert: vi.fn(), findMany: vi.fn() },
    order: {
      create: vi.fn(),
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
    },
    user: {
      findMany: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    favorite: { upsert: vi.fn(), deleteMany: vi.fn(), findMany: vi.fn(), count: vi.fn() },
    session: { deleteMany: vi.fn() },
    $transaction: vi.fn(),
    $queryRaw: vi.fn(),
  },
}));
vi.mock(authPrismaAdapter, () => ({
  prismaAdapter: () =>
    memoryAdapter({ user: [], session: [], account: [], verification: [], jwks: [] }),
}));
