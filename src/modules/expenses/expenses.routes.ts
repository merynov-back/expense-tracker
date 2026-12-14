import type { FastifyInstance } from "fastify";
import { getUserId } from "../../http/user-id.ts";
import { createExpense, listExpenses, monthlyReport } from "./expenses.service.ts";
import type { NewExpense } from "./expenses.types.ts";

const monthQuery = {
  type: "object",
  required: ["month"],
  properties: { month: { type: "string", pattern: "^\\d{4}-(0[1-9]|1[0-2])$" } },
} as const;

export async function expensesRoutes(app: FastifyInstance) {
  app.post<{ Body: NewExpense }>(
    "/expenses",
    {
      schema: {
        body: {
          type: "object",
          required: ["categoryId", "amount", "spentAt"],
          properties: {
            categoryId: { type: "integer" },
            amount: { type: "integer", minimum: 1 },
            spentAt: { type: "string", format: "date" },
            note: { type: "string", maxLength: 200 },
          },
        },
      },
    },
    async (req, reply) => {
      const expense = await createExpense(getUserId(req), req.body);
      return reply.status(201).send(expense);
    },
  );

  app.get<{ Querystring: { month: string } }>(
    "/expenses",
    { schema: { querystring: monthQuery } },
    async (req) => listExpenses(getUserId(req), req.query.month),
  );

  app.get<{ Querystring: { month: string } }>(
    "/reports/monthly",
    { schema: { querystring: monthQuery } },
    async (req) => monthlyReport(getUserId(req), req.query.month),
  );
}
