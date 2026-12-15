import type { CatalogStock, Stock } from "../types";

const LIMIT = 12;

export function searchStocks(catalog: Iterable<CatalogStock>, search: string) {
  const term = search.trim().toUpperCase();
  const exact: Stock[] = [];
  const tickers: Stock[] = [];
  const companies: Stock[] = [];
  const other: Stock[] = [];

  for (const stock of catalog) {
    const name = stock.name.toUpperCase();
    if (stock.symbol === term) exact.push(stock);
    else if (stock.symbol.startsWith(term)) tickers.push(stock);
    else if (name.startsWith(term)) companies.push(stock);
    else if (
      name.includes(term) ||
      stock.symbol.includes(term) ||
      stock.officialName?.toUpperCase().includes(term)
    ) {
      other.push(stock);
    }
  }
  return [...exact, ...tickers, ...companies, ...other].slice(0, LIMIT);
}
