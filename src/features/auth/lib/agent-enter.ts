const LOOPBACK_HOSTNAMES = new Set(["127.0.0.1", "localhost"]);

export function isAgentEnterEnabled({
  convexUrl,
  nodeEnv,
}: {
  convexUrl: string;
  nodeEnv: string;
}): boolean {
  if (nodeEnv === "production") return false;
  const url = URL.parse(convexUrl);
  if (url === null) return false;
  return (
    (url.protocol === "http:" || url.protocol === "https:") &&
    LOOPBACK_HOSTNAMES.has(url.hostname)
  );
}
