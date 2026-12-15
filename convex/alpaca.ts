import { env } from "./_generated/server";

export async function fetchActiveEquities(): Promise<unknown> {
  if (!env.ALPACA_KEY || !env.ALPACA_SECRET) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(
      "https://paper-api.alpaca.markets/v2/assets?status=active&asset_class=us_equity",
      {
        signal: controller.signal,
        headers: {
          "APCA-API-KEY-ID": env.ALPACA_KEY,
          "APCA-API-SECRET-KEY": env.ALPACA_SECRET,
        },
      },
    );
    if (!response.ok) {
      console.warn("Alpaca asset request failed", response.status);
      return null;
    }
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}
