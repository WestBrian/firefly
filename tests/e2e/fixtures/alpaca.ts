export async function fetchActiveEquities() {
  const equities = [
    { symbol: "AMDL", name: "Daily AMD Bull ETF" },
    { symbol: "AMD", name: "Advanced Micro Devices, Inc. Common Stock" },
    { symbol: "BRK.A", name: "Berkshire Hathaway Class A" },
    { symbol: "BRK.B", name: "Berkshire Hathaway Class B" },
    { symbol: "AAPL", name: "Apple Inc. Common Stock" },
    ...Array.from({ length: 1000 }, (_, index) => ({
      symbol: `B${index}`,
      name: `Test company ${index}`,
    })),
  ];
  return [
    ...equities.map((stock) => ({
      ...stock,
      class: "us_equity",
      status: "active",
    })),
    {
      symbol: "OLD",
      name: "Old company",
      class: "us_equity",
      status: "inactive",
    },
    { symbol: "BTC/USD", name: "Bitcoin", class: "crypto", status: "active" },
  ];
}
