import { deployScript, artifacts } from "../rocketh/deploy.js";

export default deployScript(
  async env => {
    const { deployer } = env.namedAccounts;

    const mockUsdc = await env.get("MockUSDC");
    const arcToken = await env.get("ARCToken");
    const usdcVault = await env.get("MockYieldVaultUSDC");
    const arcVault = await env.get("MockYieldVaultARC");

    await env.deploy("CLinkPool", {
      account: deployer,
      artifact: artifacts.CLinkPool,
      args: [mockUsdc.address, arcToken.address, usdcVault.address, arcVault.address, deployer],
    });

    console.log("🎰 CLinkPool deployed");
  },
  { tags: ["CLinkPool"], dependencies: ["MockUSDC", "ARCToken", "YieldVaults"] },
);
