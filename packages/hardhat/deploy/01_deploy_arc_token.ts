import { deployScript, artifacts } from "../rocketh/deploy.js";

export default deployScript(
  async env => {
    const { deployer } = env.namedAccounts;

    await env.deploy("ARCToken", {
      account: deployer,
      artifact: artifacts.ARCToken,
      args: [deployer],
    });

    console.log("🎯 ARCToken deployed");
  },
  { tags: ["ARCToken"] },
);
