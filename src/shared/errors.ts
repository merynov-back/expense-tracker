export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export class NotFoundError extends AppError {
  constructor(what: string) {
    super(404, "NOT_FOUND", `${what} not found`);
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(409, "CONFLICT", message);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "X-User-Id header is required") {
    super(401, "UNAUTHORIZED", message);
  }
}

// заглушка до Завдання 2, поки немає БД
export class NotImplementedError extends AppError {
  constructor() {
    super(501, "NOT_IMPLEMENTED", "not implemented yet");
  }
}

export class ForbiddenError extends AppError {
  constructor() {
    super(403, "FORBIDDEN", "access denied");
  }
}

export class UnprocessableError extends AppError {
  constructor(message: string) {
    super(422, "UNPROCESSABLE", message);
  }
}

export class ServiceUnavailableError extends AppError {
  constructor() {
    super(503, "UNAVAILABLE", "database is unavailable, try later");
  }
}
