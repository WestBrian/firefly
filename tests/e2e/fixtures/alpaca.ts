export async function fetchActiveEquities() {
  return [
    { symbol: "AMDL", name: "Daily AMD Bull ETF" },
    { symbol: "AMD", name: "Advanced Micro Devices, Inc. Common Stock" },
    { symbol: "BRK.A", name: "Berkshire Hathaway Class A" },
    { symbol: "BRK.B", name: "Berkshire Hathaway Class B" },
    { symbol: "AAPL", name: "Apple Inc. Common Stock" },
    { symbol: "AMZN", name: "Amazon.com, Inc. Common Stock" },
    { symbol: "COST", name: "Costco Wholesale Corporation Common Stock" },
    { symbol: "DIS", name: "The Walt Disney Company" },
    { symbol: "GOOGL", name: "Alphabet Inc. Class A Common Stock" },
    { symbol: "KO", name: "The Coca-Cola Company" },
    { symbol: "META", name: "Meta Platforms, Inc. Class A Common Stock" },
    { symbol: "MSFT", name: "Microsoft Corporation Common Stock" },
    { symbol: "NFLX", name: "Netflix, Inc. Common Stock" },
    { symbol: "V", name: "Visa Inc. Class A Common Stock" },
    { symbol: "WMT", name: "Walmart Inc. Common Stock" },
    { symbol: "NVDA", name: "NVIDIA Corporation Common Stock" },
    { symbol: "TSLA", name: "Tesla, Inc. Common Stock" },
    { symbol: "SHOP", name: "Shopify Inc. Class A Subordinate Voting Shares" },
    ...Array.from({ length: 1000 }, (_, index) => ({
      symbol: `B${index}`,
      name: `Test company ${index}`,
    })),
  ];
}
