import { NotImplementedError } from "../../shared/errors.ts";
import type { User } from "./users.types.ts";

export async function createUser(_name: string): Promise<User> {
  throw new NotImplementedError();
}

export async function getUser(_id: number): Promise<User> {
  throw new NotImplementedError();
}

export async function assertUserExists(id: number): Promise<void> {
  await getUser(id);
}
