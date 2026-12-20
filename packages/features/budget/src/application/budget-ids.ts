export type BudgetClock = {
  nowMs(): number;
};

export type BudgetIds = {
  nextReservationId(): string;
};
