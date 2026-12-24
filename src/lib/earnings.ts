export function earningsTotal(rows: Array<{ amount: number }>): number {
  return rows.reduce((sum, row) => sum + Math.max(0, Math.round(Number(row.amount) || 0)), 0);
}

export function monthIncome(salary: number, earnings: Array<{ amount: number }>): number {
  return Math.round(Number(salary) || 0) + earningsTotal(earnings);
}
