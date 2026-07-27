import { deployScript, artifacts } from "../rocketh/deploy.js";

export default deployScript(
  async env => {
    const { deployer } = env.namedAccounts;

    const mockUsdc = await env.get("MockUSDC");
    const arcToken = await env.get("ARCToken");

    await env.deploy("MockYieldVaultUSDC", {
      account: deployer,
      artifact: artifacts.MockYieldVault,
      args: [mockUsdc.address],
    });

    await env.deploy("MockYieldVaultARC", {
      account: deployer,
      artifact: artifacts.MockYieldVault,
      args: [arcToken.address],
    });

    console.log("🏦 Yield vaults deployed");
  },
  { tags: ["YieldVaults"], dependencies: ["MockUSDC", "ARCToken"] },
);
