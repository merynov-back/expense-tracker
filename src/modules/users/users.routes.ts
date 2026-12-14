import type { FastifyInstance } from "fastify";
import { createUser, getUser } from "./users.service.ts";

export async function usersRoutes(app: FastifyInstance) {
  app.post<{ Body: { name: string } }>(
    "/users",
    {
      schema: {
        body: {
          type: "object",
          required: ["name"],
          additionalProperties: false,
          properties: { name: { type: "string", minLength: 1, maxLength: 100 } },
        },
      },
    },
    async (req, reply) => reply.status(201).send(await createUser(req.body.name)),
  );

  app.get<{ Params: { id: number } }>(
    "/users/:id",
    {
      schema: {
        params: {
          type: "object",
          required: ["id"],
          properties: { id: { type: "integer", minimum: 1 } },
        },
      },
    },
    async (req) => getUser(req.params.id),
  );
}
