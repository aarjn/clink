"use client";

import { Address } from "@scaffold-ui/components";
import type { NextPage } from "next";
import { formatUnits } from "viem";
import { useScaffoldReadContract } from "~~/hooks/scaffold-eth";
import { useTargetNetwork } from "~~/hooks/scaffold-eth";

const Pot: NextPage = () => {
  const { targetNetwork } = useTargetNetwork();

  const { data: housePotUsdc } = useScaffoldReadContract({
    contractName: "CLinkPool",
    functionName: "housePotUsdc",
  });

  const { data: housePotArc } = useScaffoldReadContract({
    contractName: "CLinkPool",
    functionName: "housePotArc",
  });

  const { data: timeUntilDraw } = useScaffoldReadContract({
    contractName: "CLinkPool",
    functionName: "timeUntilNextDraw",
  });

  const { data: prizePercent } = useScaffoldReadContract({
    contractName: "CLinkPool",
    functionName: "prizePercentBps",
  });

  const { data: drawHistory } = useScaffoldReadContract({
    contractName: "CLinkPool",
    functionName: "getDrawHistory",
  });

  const nextPrize = housePotUsdc ? (housePotUsdc * BigInt(prizePercent || 1000)) / BigInt(10000) : BigInt(0);

  return (
    <div className="flex flex-col items-center pt-10 px-4">
      <div className="w-full max-w-3xl">
        <h1 className="text-3xl font-bold text-center mb-8">The House Pot</h1>

        {/* Pot stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <div className="stat bg-primary/10 border border-primary/20 rounded-box">
            <div className="stat-title">USDC in Pot</div>
            <div className="stat-value text-primary text-2xl">${housePotUsdc ? formatUnits(housePotUsdc, 6) : "0"}</div>
          </div>
          <div className="stat bg-secondary/10 border border-secondary/20 rounded-box">
            <div className="stat-title">ARC in Pot</div>
            <div className="stat-value text-secondary text-2xl">{housePotArc ? formatUnits(housePotArc, 18) : "0"}</div>
          </div>
          <div className="stat bg-accent/10 border border-accent/20 rounded-box">
            <div className="stat-title">Next Prize</div>
            <div className="stat-value text-accent text-2xl">${formatUnits(nextPrize, 6)}</div>
            <div className="stat-desc">{prizePercent ? Number(prizePercent) / 100 : 10}% of pot</div>
          </div>
        </div>

        {/* Countdown */}
        <div className="card bg-base-100 border border-base-300 mb-8">
          <div className="card-body text-center">
            <h2 className="card-title justify-center">Next Draw</h2>
            <p className="text-4xl font-mono">
              {timeUntilDraw === BigInt(0) || !timeUntilDraw
                ? "Ready!"
                : `${Math.floor(Number(timeUntilDraw) / 60)}m ${Number(timeUntilDraw) % 60}s`}
            </p>
          </div>
        </div>

        {/* Draw History */}
        <div className="card bg-base-100 border border-base-300">
          <div className="card-body">
            <h2 className="card-title">Draw History</h2>
            {!drawHistory || drawHistory.length === 0 ? (
              <p className="opacity-60">No draws yet. The pot is building up!</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Draw</th>
                      <th>Winner</th>
                      <th>Prize</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...drawHistory].reverse().map(draw => (
                      <tr key={draw.drawId.toString()}>
                        <td>#{draw.drawId.toString()}</td>
                        <td>
                          <Address address={draw.winner} chain={targetNetwork} />
                        </td>
                        <td>${formatUnits(draw.prize, 6)}</td>
                        <td>{new Date(Number(draw.timestamp) * 1000).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Pot;
