// коди помилок Postgres, які ми розбираємо руками
export const PG = {
  UNIQUE: "23505",
  FOREIGN_KEY: "23503",
  SERIALIZATION: "40001",
  DEADLOCK: "40P01",
} as const;

type PgLike = { code?: unknown; constraint_name?: unknown };

export function isPgError(err: unknown, code: string, constraint?: string): boolean {
  const e = err as PgLike | null;
  return (
    typeof e === "object" &&
    e !== null &&
    e.code === code &&
    (constraint === undefined || e.constraint_name === constraint)
  );
}

// помилки, після яких є сенс повторити транзакцію
export function isTransient(err: unknown): boolean {
  return isPgError(err, PG.SERIALIZATION) || isPgError(err, PG.DEADLOCK);
}

// БД не відповідає взагалі: нема з'єднання, таймаут, сервер перезапускається
export function isUnavailable(err: unknown): boolean {
  const code = (err as PgLike | null)?.code;
  return (
    typeof code === "string" &&
    (["ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "CONNECT_TIMEOUT", "CONNECTION_CLOSED"].includes(
      code,
    ) ||
      code.startsWith("08") ||
      code === "57P01" ||
      code === "57P03")
  );
}

// перетворює відомі порушення обмежень БД на помилки застосунку, решту кидає далі
export function mapConstraint(map: Record<string, () => Error>) {
  return (err: unknown): never => {
    const name = (err as PgLike | null)?.constraint_name;
    const make = typeof name === "string" ? map[name] : undefined;
    throw make ? make() : err;
  };
}
