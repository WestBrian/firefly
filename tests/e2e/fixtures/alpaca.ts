import { Alpaca } from "@alpacahq/alpaca-trade-api/rest";

export function getAlpacaData() {
  const equities = [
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
  ];
  const assets = [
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
  const client = new Alpaca({
    keyId: "test",
    secret: "test",
    paper: true,
    fetchApi: async () => Response.json(assets),
  });
  return { assets: client.trading.assets, marketData: client.marketData };
}
