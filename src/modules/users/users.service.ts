import { currentUserId } from "../../shared/context.ts";
import { ForbiddenError, NotFoundError } from "../../shared/errors.ts";
import { findUserById, insertUser } from "./users.repo.ts";
import type { User } from "./users.types.ts";

export async function createUser(name: string): Promise<User> {
  return insertUser(name.trim());
}

export async function getUser(id: number): Promise<User> {
  // чужі профілі не віддаємо
  if (id !== currentUserId()) {
    throw new ForbiddenError();
  }
  const user = await findUserById(id);
  if (!user) {
    throw new NotFoundError("user");
  }
  return user;
}
