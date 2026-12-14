import type { FastifyInstance } from "fastify";
import { createCategory, deleteCategory, listCategories } from "./categories.service.ts";

const idParams = {
  type: "object",
  required: ["id"],
  properties: { id: { type: "integer", minimum: 1 } },
} as const;

export async function categoriesRoutes(app: FastifyInstance) {
  app.get("/categories", async () => listCategories());

  app.post<{ Body: { name: string } }>(
    "/categories",
    {
      schema: {
        body: {
          type: "object",
          required: ["name"],
          additionalProperties: false,
          properties: { name: { type: "string", minLength: 1, maxLength: 50 } },
        },
      },
    },
    async (req, reply) => reply.status(201).send(await createCategory(req.body.name)),
  );

  app.delete<{ Params: { id: number } }>(
    "/categories/:id",
    { schema: { params: idParams } },
    async (req, reply) => {
      await deleteCategory(req.params.id);
      return reply.status(204).send();
    },
  );
}
