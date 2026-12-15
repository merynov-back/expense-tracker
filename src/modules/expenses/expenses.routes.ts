import type { FastifyInstance } from "fastify";
import { createExpense, listExpenses, monthlyReport } from "./expenses.service.ts";
import type { NewExpense } from "./expenses.types.ts";

const monthQuery = {
  type: "object",
  required: ["month"],
  properties: { month: { type: "string", pattern: "^\\d{4}-(0[1-9]|1[0-2])$" } },
} as const;

const expenseItem = {
  type: "object",
  properties: {
    id: { type: "integer" },
    userId: { type: "integer" },
    categoryId: { type: "integer" },
    amount: { type: "integer" },
    spentAt: { type: "string" },
    note: { type: ["string", "null"] },
    categoryName: { type: "string" },
  },
} as const;

const reportItem = {
  type: "object",
  properties: {
    categoryId: { type: "integer" },
    categoryName: { type: "string" },
    total: { type: "integer" },
  },
} as const;

export async function expensesRoutes(app: FastifyInstance) {
  app.post<{ Body: NewExpense; Headers: { "idempotency-key"?: string } }>(
    "/expenses",
    {
      schema: {
        headers: {
          type: "object",
          properties: { "idempotency-key": { type: "string", minLength: 1, maxLength: 100 } },
        },
        body: {
          type: "object",
          required: ["categoryId", "amount", "spentAt"],
          additionalProperties: false,
          properties: {
            categoryId: { type: "integer", minimum: 1 },
            amount: { type: "integer", minimum: 1, maximum: 100000000 },
            spentAt: { type: "string", format: "date" },
            note: { type: "string", maxLength: 200 },
          },
        },
      },
    },
    async (req, reply) => {
      const key = req.headers["idempotency-key"] ?? null;
      const { expense, created } = await createExpense(req.body, key);
      return reply.status(created ? 201 : 200).send(expense);
    },
  );

  app.get<{ Querystring: { month: string } }>(
    "/expenses",
    {
      schema: { querystring: monthQuery, response: { 200: { type: "array", items: expenseItem } } },
    },
    async (req) => listExpenses(req.query.month),
  );

  app.get<{ Querystring: { month: string } }>(
    "/reports/monthly",
    {
      schema: { querystring: monthQuery, response: { 200: { type: "array", items: reportItem } } },
    },
    async (req) => monthlyReport(req.query.month),
  );
}
