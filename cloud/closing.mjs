// Cash flow uses settlement dates. Open obligations use their due dates.
export function annualClose(entries, year) {
  const months = Array.from({length:12}, (_, i) => ({
    month:year+'-'+String(i+1).padStart(2,'0'), income:0, expense:0,
    openIncome:0, openExpense:0, settled:0, open:0, categories:new Map(), pending:[]
  }));
  for (const entry of entries) {
    const date = entry.paid || entry.due;
    if (date.slice(0,4)!==String(year)) continue;
    const row = months[Number(date.slice(5,7))-1];
    if (entry.paid) {
      row[entry.kind]+=entry.amount;
      row.settled++;
      if (entry.kind==='expense') row.categories.set(entry.category,(row.categories.get(entry.category)||0)+entry.amount);
    } else {
      row[entry.kind==='expense'?'openExpense':'openIncome']+=entry.amount;
      row.open++;
      row.pending.push(entry);
    }
  }
  return months.map(row=>({...row,net:row.income-row.expense,
    categories:[...row.categories].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'pt-BR')),
    pending:row.pending.sort((a,b)=>a.due.localeCompare(b.due)||a.desc.localeCompare(b.desc,'pt-BR'))
  }));
}
