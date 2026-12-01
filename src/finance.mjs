export function toCents(value) {
  const normalized = String(value).trim().replace(',', '.');
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(normalized)) throw new Error('Informe um valor positivo com até duas casas decimais.');
  const [whole, fraction=''] = normalized.split('.');
  const cents = Number(whole)*100+Number(fraction.padEnd(2,'0'));
  if (!Number.isSafeInteger(cents) || cents <= 0) throw new Error('Informe um valor maior que zero.');
  return cents;
}
export function totals(rows) {
  let income=0, expense=0, pending=0;
  for (const r of rows) {
    if (r.status !== 'paid') { if (r.kind==='expense') pending+=r.amount_cents; continue; }
    if (r.kind==='income') income+=r.amount_cents; else expense+=r.amount_cents;
  }
  return {income, expense, balance:income-expense, pending};
}
export function localDay(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
export function inMonth(rows, month) { return rows.filter(r=>r.due_date.slice(0,7)===month); }
export function money(cents) { return new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(cents/100); }
