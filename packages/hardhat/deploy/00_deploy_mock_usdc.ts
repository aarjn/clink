import { deployScript, artifacts } from "../rocketh/deploy.js";

export default deployScript(
  async env => {
    const { deployer } = env.namedAccounts;

    await env.deploy("MockUSDC", {
      account: deployer,
      artifact: artifacts.MockUSDC,
      args: [],
    });

    console.log("💵 MockUSDC deployed");
  },
  { tags: ["MockUSDC"] },
);
