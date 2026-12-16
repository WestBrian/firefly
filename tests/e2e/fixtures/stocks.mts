export const testStocks = Object.fromEntries(
  [
    { symbol: "AMDL", name: "Daily AMD Bull ETF" },
    { symbol: "AMD", name: "Advanced Micro Devices, Inc. Common Stock" },
    { symbol: "BRK.A", name: "Berkshire Hathaway Class A" },
    { symbol: "BRK.B", name: "Berkshire Hathaway Class B" },
    { symbol: "AAPL", name: "Apple Inc. Common Stock" },
    { symbol: "MSFT", name: "Microsoft Corporation Common Stock" },
    { symbol: "V", name: "Visa Inc. Class A Common Stock" },
    { symbol: "WMT", name: "Walmart Inc. Common Stock" },
    { symbol: "NVDA", name: "NVIDIA Corporation Common Stock" },
    { symbol: "SHOP", name: "Shopify Inc. Class A Subordinate Voting Shares" },
    ...Array.from({ length: 1000 }, (_, index) => ({
      symbol: `B${index}`,
      name: `Test company ${index}`,
    })),
  ].map(({ symbol, name }) => [symbol, name]),
);
