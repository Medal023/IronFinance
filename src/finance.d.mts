export type Entry = {id:string; user_id?:string; description:string; kind:'income'|'expense'; category:string; amount_cents:number; due_date:string; status:'paid'|'pending'};
export function toCents(value: string): number;
export function totals(rows: Entry[]): {income:number;expense:number;balance:number;pending:number};
export function localDay(date?:Date):string;
export function inMonth(rows:Entry[],month:string):Entry[];
export function money(cents:number):string;
