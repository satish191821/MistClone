import type { NextConfig } from "next";

const config: NextConfig = {
  agentRules: false,
  experimental: { agentUpgrade: false },
  devIndicators: false,
  logging: { incomingRequests: { ignore: [/^\/(?:api\/)?(?:runs|reports)\//] } },
};

export default config;
