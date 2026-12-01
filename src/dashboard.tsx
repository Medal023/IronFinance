import type { Entry } from './finance.mjs';
import { money } from './finance.mjs';

export function Dashboard({ rows, month }: { rows: Entry[]; month: string }) {
  const days = Array.from({ length: 5 }, (_, index) => {
    const start = index * 7 + 1;
    const end = Math.min(new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate(), start + 6);
    const week = rows.filter(row => {
      const day = Number(row.due_date.slice(8));
      return day >= start && day <= end && row.status === 'paid';
    });
    const sum = (kind: Entry['kind']) => week.filter(row => row.kind === kind).reduce((total, row) => total + row.amount_cents, 0);
    return { start, end, income: sum('income'), expense: sum('expense') };
  }).filter(week => week.start <= week.end);
  const maximum = Math.max(1, ...days.flatMap(week => [week.income, week.expense]));
  const categories = new Map<string, number>();
  for (const row of rows) {
    if (row.kind === 'expense' && row.status === 'paid') {
      categories.set(row.category, (categories.get(row.category) ?? 0) + row.amount_cents);
    }
  }
  const spending = [...categories].sort((first, second) => second[1] - first[1]);
  const expenseTotal = spending.reduce((total, [, amount]) => total + amount, 0);
  return <div className="insights">
    <section className="panel">
      <h2>Receitas e despesas</h2>
      <p className="muted caption">Lançamentos liquidados por semana</p>
      {maximum === 1 && !days.some(week => week.income || week.expense) ? <p className="empty">Sem movimentações liquidadas no período.</p> : <>
        <div className="legend"><span>Receitas</span><span>Despesas</span></div>
        <ul className="chart" aria-label="Receitas e despesas liquidadas por semana">
          {days.map(week => <li key={week.start} aria-label={`Dias ${week.start} a ${week.end}. Receitas ${money(week.income)}. Despesas ${money(week.expense)}.`}>
            <div className="chart-bars" aria-hidden="true">
              <div style={{height: `${week.income / maximum * 100}%`}} title={money(week.income)} />
              <div style={{height: `${week.expense / maximum * 100}%`}} title={money(week.expense)} />
            </div>
            <small>{week.start}–{week.end}</small>
          </li>)}
        </ul>
      </>}
    </section>
    <section className="panel">
      <h2>Despesas por categoria</h2>
      <p className="muted caption">Participação nos gastos pagos do mês</p>
      {!spending.length ? <p className="empty">Sem despesas pagas no período.</p> : <ul className="categories">
        {spending.map(([category, amount]) => <li key={category}>
          <div><span>{category}</span><strong>{money(amount)}</strong></div>
          <progress value={amount} max={expenseTotal} aria-label={`Participação de ${category}`} />
        </li>)}
      </ul>}
    </section>
  </div>;
}
