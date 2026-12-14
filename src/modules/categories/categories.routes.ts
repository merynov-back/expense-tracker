import type { FastifyInstance } from "fastify";
import { getUserId } from "../../http/user-id.ts";
import { createCategory, deleteCategory, listCategories } from "./categories.service.ts";

export async function categoriesRoutes(app: FastifyInstance) {
  app.get("/categories", async (req) => listCategories(getUserId(req)));

  app.post<{ Body: { name: string } }>(
    "/categories",
    {
      schema: {
        body: {
          type: "object",
          required: ["name"],
          properties: { name: { type: "string", minLength: 1, maxLength: 50 } },
        },
      },
    },
    async (req, reply) => {
      const category = await createCategory(getUserId(req), req.body.name);
      return reply.status(201).send(category);
    },
  );

  app.delete<{ Params: { id: number } }>(
    "/categories/:id",
    { schema: { params: { type: "object", properties: { id: { type: "integer" } } } } },
    async (req, reply) => {
      await deleteCategory(getUserId(req), req.params.id);
      return reply.status(204).send();
    },
  );
}
