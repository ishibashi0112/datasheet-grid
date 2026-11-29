export const QUARTERS = ['q1', 'q2', 'q3', 'q4'] as const
export type Quarter = (typeof QUARTERS)[number]

export type AccountRow = {
  id: string
  kind: 'account'
  dept: string
  glCode: string
  account: string
  owner: string
  q1Budget: number | null
  q1Actual: number | null
  q2Budget: number | null
  q2Actual: number | null
  q3Budget: number | null
  q3Actual: number | null
  q4Budget: number | null
  q4Actual: number | null
  notes: string
}

export type DeptRow = {
  id: string
  kind: 'dept'
  dept: string
  label: string
}

export type Row = AccountRow | DeptRow

const DEPARTMENTS = [
  'Sales',
  'Marketing',
  'Engineering',
  'Customer Success',
  'Operations',
  'Finance',
  'Human Resources',
  'Legal',
  'IT',
  'Facilities',
]

const ACCOUNTS: [string, string, number][] = [
  ['6000', 'Salaries & Wages', 420000],
  ['6010', 'Payroll Taxes', 36000],
  ['6020', 'Employee Benefits', 54000],
  ['6100', 'Contractors', 80000],
  ['6200', 'Travel & Entertainment', 22000],
  ['6300', 'Software Subscriptions', 30000],
  ['6310', 'Hardware', 15000],
  ['6400', 'Training & Development', 9000],
  ['6500', 'Events & Conferences', 18000],
  ['6600', 'Rent', 45000],
  ['6700', 'Consulting Fees', 25000],
  ['6900', 'Other Expenses', 6000],
]

const OWNERS = ['A. Chen', 'B. Patel', 'C. Rossi', 'D. Kim', 'E. Novak', 'F. Okafor']

// Deterministic pseudo random so the demo looks the same on every load.
function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

export function makeRows(): Row[] {
  const rand = rng(42)
  const rows: Row[] = []
  DEPARTMENTS.forEach((dept, d) => {
    rows.push({ id: `dept-${d}`, kind: 'dept', dept, label: dept })
    ACCOUNTS.forEach(([gl, name, base], a) => {
      const scale = 0.5 + rand() * 1.5
      const q = (i: number) => Math.round((base * scale * (0.9 + i * 0.05)) / 100) * 100
      const act = (b: number) => Math.round((b * (0.82 + rand() * 0.36)) / 10) * 10
      const q1Budget = q(0)
      const q2Budget = q(1)
      const q3Budget = q(2)
      const q4Budget = q(3)
      rows.push({
        id: `${d}-${gl}`,
        kind: 'account',
        dept,
        glCode: gl,
        account: name,
        owner: OWNERS[(d + a) % OWNERS.length]!,
        q1Budget,
        q1Actual: act(q1Budget),
        q2Budget,
        q2Actual: act(q2Budget),
        q3Budget,
        q3Actual: act(q3Budget),
        q4Budget,
        // Q4 is still open: most actuals are not in yet.
        q4Actual: a % 3 === 0 ? act(q4Budget) : null,
        notes: a === 4 && d % 2 === 0 ? 'Offsite moved to Q3' : '',
      })
    })
  })
  return rows
}

export const isAccount = (row: Row): row is AccountRow => row.kind === 'account'

export function fyBudget(row: AccountRow): number {
  return QUARTERS.reduce((sum, q) => sum + (row[`${q}Budget`] ?? 0), 0)
}

export function fyActual(row: AccountRow): number {
  return QUARTERS.reduce((sum, q) => sum + (row[`${q}Actual`] ?? 0), 0)
}
