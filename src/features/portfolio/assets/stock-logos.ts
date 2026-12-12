import type { StaticImageData } from "next/image";
import type { starterStocks } from "../lib/constants";
import apple from "./aapl.png";
import amazon from "./amzn.png";
import costco from "./cost.png";
import disney from "./dis.png";
import alphabet from "./googl.png";
import jpmorgan from "./jpm.png";
import cocaCola from "./ko.png";
import meta from "./meta.png";
import microsoft from "./msft.png";
import netflix from "./nflx.png";
import nvidia from "./nvda.png";
import tesla from "./tsla.png";
import visa from "./v.png";
import walmart from "./wmt.png";

export const stockLogos = {
  AAPL: apple,
  AMZN: amazon,
  COST: costco,
  DIS: disney,
  GOOGL: alphabet,
  JPM: jpmorgan,
  KO: cocaCola,
  META: meta,
  MSFT: microsoft,
  NFLX: netflix,
  NVDA: nvidia,
  TSLA: tesla,
  V: visa,
  WMT: walmart,
} satisfies Record<(typeof starterStocks)[number]["symbol"], StaticImageData>;
