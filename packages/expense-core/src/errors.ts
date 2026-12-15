export type ExpenseRuleReason = "FUTURE_DATE" | "IDEMPOTENCY_CONFLICT";

export class ExpenseRuleError extends Error {
  readonly reason: ExpenseRuleReason;

  constructor(reason: ExpenseRuleReason, message: string) {
    super(message);
    this.name = "ExpenseRuleError";
    this.reason = reason;
  }
}
