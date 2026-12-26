export const currentSite = process.env.NEXT_PUBLIC_DOCUMENT_SITE === 'developers' ? 'developers' : 'docs';
export const otherSite = currentSite === 'developers' ? 'docs' : 'developers';
export const sites = {
  home: process.env.NEXT_PUBLIC_HOME_URL || "https://bombyx.network",
  ecosystem: process.env.NEXT_PUBLIC_ECOSYSTEM_URL || "https://ecosystem.bombyx.network",
  docs: new URL(process.env.NEXT_PUBLIC_DOCS_URL || "https://docs.bombyx.network").origin,
  explorer: process.env.NEXT_PUBLIC_EXPLORER_URL || "https://explorer.devnet.bombyx.network",
  wallet: process.env.NEXT_PUBLIC_WALLET_URL || "https://wallet.devnet.bombyx.network",
  console: process.env.NEXT_PUBLIC_CONSOLE_URL || "https://console.devnet.bombyx.network",
  provider: process.env.NEXT_PUBLIC_PROVIDER_URL || "https://provider.devnet.bombyx.network",
  faucet: process.env.NEXT_PUBLIC_FAUCET_URL || "https://faucet.devnet.bombyx.network",
  status: process.env.NEXT_PUBLIC_STATUS_URL || "https://status.devnet.bombyx.network",
  developers: new URL(process.env.NEXT_PUBLIC_DEVELOPERS_URL || "https://developers.bombyx.network").origin,
  github: process.env.NEXT_PUBLIC_GITHUB_URL || "https://github.com/BombyxNetwork",
  discord: process.env.NEXT_PUBLIC_DISCORD_URL || "https://discord.gg/DXY59GGCNB",
};
