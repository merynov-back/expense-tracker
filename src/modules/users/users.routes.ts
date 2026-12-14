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
          properties: { name: { type: "string", minLength: 1, maxLength: 100 } },
        },
      },
    },
    async (req, reply) => {
      const user = await createUser(req.body.name);
      return reply.status(201).send(user);
    },
  );

  app.get<{ Params: { id: number } }>(
    "/users/:id",
    { schema: { params: { type: "object", properties: { id: { type: "integer" } } } } },
    async (req) => getUser(req.params.id),
  );
}
