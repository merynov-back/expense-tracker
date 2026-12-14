import { NotImplementedError } from "../../shared/errors.ts";
import { assertUserExists } from "../users/index.ts";
import type { Category } from "./categories.types.ts";

export async function listCategories(_userId: number): Promise<Category[]> {
  throw new NotImplementedError();
}

export async function createCategory(userId: number, _name: string): Promise<Category> {
  await assertUserExists(userId);
  throw new NotImplementedError();
}

export async function deleteCategory(userId: number, categoryId: number): Promise<void> {
  await assertCategoryOwned(userId, categoryId);
  // про витрати цей модуль не знає: видалення заборонить FK ON DELETE RESTRICT,
  // а помилку FK репозиторій перетворить на ConflictError (Завдання 2)
  throw new NotImplementedError();
}

export async function assertCategoryOwned(_userId: number, _categoryId: number): Promise<void> {
  throw new NotImplementedError();
}
