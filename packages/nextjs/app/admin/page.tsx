"use client";

import { useState } from "react";
import type { NextPage } from "next";
import { parseUnits } from "viem";
import { useAccount } from "wagmi";
import { useDeployedContractInfo, useScaffoldWriteContract } from "~~/hooks/scaffold-eth";

const Admin: NextPage = () => {
  const { address } = useAccount();
  const [mintAmount, setMintAmount] = useState("1000");
  const [seedAmount, setSeedAmount] = useState("100");
  const [yieldBps, setYieldBps] = useState("100");

  const { data: poolContract } = useDeployedContractInfo("CLinkPool");

  const { writeContractAsync: writeUsdc } = useScaffoldWriteContract({
    contractName: "MockUSDC",
  });

  const { writeContractAsync: writeArc } = useScaffoldWriteContract({
    contractName: "ARCToken",
  });

  const { writeContractAsync: writePool } = useScaffoldWriteContract({
    contractName: "CLinkPool",
  });

  const { writeContractAsync: writeUsdcVault } = useScaffoldWriteContract({
    contractName: "MockYieldVaultUSDC",
  });

  const { data: usdcContract } = useDeployedContractInfo("MockUSDC");

  const handleMintUsdc = async () => {
    if (!address) return;
    await writeUsdc({
      functionName: "mint",
      args: [address, parseUnits(mintAmount, 6)],
    });
  };

  const handleMintArc = async () => {
    if (!address) return;
    await writeArc({
      functionName: "mint",
      args: [address, parseUnits(mintAmount, 18)],
    });
  };

  const handleSeedPot = async () => {
    if (!poolContract || !usdcContract) return;
    // Mint to self, approve, then seed
    await writeUsdc({
      functionName: "mint",
      args: [address!, parseUnits(seedAmount, 6)],
    });
    await writeUsdc({
      functionName: "approve",
      args: [poolContract.address, parseUnits(seedAmount, 6)],
    });
    await writePool({
      functionName: "seedPot",
      args: [usdcContract.address, parseUnits(seedAmount, 6)],
    });
  };

  const handleAccrueYield = async () => {
    await writeUsdcVault({
      functionName: "accrueYield",
      args: [BigInt(yieldBps)],
    });
  };

  const handleHarvest = async () => {
    await writePool({
      functionName: "harvestYield",
    });
  };

  const handleDraw = async () => {
    await writePool({
      functionName: "draw",
    });
  };

  return (
    <div className="flex flex-col items-center pt-10 px-4">
      <div className="w-full max-w-2xl">
        <h1 className="text-3xl font-bold text-center mb-2">Admin Panel</h1>
        <p className="text-center opacity-60 mb-8">Demo controls for testing CLink locally</p>

        <div className="grid gap-4">
          {/* Mint Tokens */}
          <div className="card bg-base-100 border border-base-300">
            <div className="card-body">
              <h2 className="card-title">Mint Test Tokens</h2>
              <div className="form-control">
                <label className="label">
                  <span className="label-text">Amount</span>
                </label>
                <input
                  type="number"
                  className="input input-bordered"
                  value={mintAmount}
                  onChange={e => setMintAmount(e.target.value)}
                />
              </div>
              <div className="flex gap-2 mt-2">
                <button className="btn btn-primary flex-1" onClick={handleMintUsdc}>
                  Mint USDC
                </button>
                <button className="btn btn-secondary flex-1" onClick={handleMintArc}>
                  Mint ARC
                </button>
              </div>
            </div>
          </div>

          {/* Seed Pot */}
          <div className="card bg-base-100 border border-base-300">
            <div className="card-body">
              <h2 className="card-title">Seed House Pot</h2>
              <p className="text-sm opacity-60">Directly add USDC to the prize pot</p>
              <div className="form-control">
                <input
                  type="number"
                  className="input input-bordered"
                  value={seedAmount}
                  onChange={e => setSeedAmount(e.target.value)}
                  placeholder="USDC amount"
                />
              </div>
              <button className="btn btn-accent mt-2" onClick={handleSeedPot}>
                Seed Pot
              </button>
            </div>
          </div>

          {/* Yield Controls */}
          <div className="card bg-base-100 border border-base-300">
            <div className="card-body">
              <h2 className="card-title">Yield Simulation</h2>
              <div className="form-control">
                <label className="label">
                  <span className="label-text">Yield (basis points)</span>
                  <span className="label-text-alt">{Number(yieldBps) / 100}%</span>
                </label>
                <input
                  type="number"
                  className="input input-bordered"
                  value={yieldBps}
                  onChange={e => setYieldBps(e.target.value)}
                />
              </div>
              <div className="flex gap-2 mt-2">
                <button className="btn btn-warning flex-1" onClick={handleAccrueYield}>
                  Accrue Yield
                </button>
                <button className="btn btn-info flex-1" onClick={handleHarvest}>
                  Harvest to Pot
                </button>
              </div>
            </div>
          </div>

          {/* Draw */}
          <div className="card bg-base-100 border border-base-300">
            <div className="card-body">
              <h2 className="card-title">Prize Draw</h2>
              <p className="text-sm opacity-60">Execute a draw to award a random winner</p>
              <button className="btn btn-success mt-2" onClick={handleDraw}>
                Execute Draw
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Admin;
