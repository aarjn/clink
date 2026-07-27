"use client";

import Link from "next/link";
import type { NextPage } from "next";
import { formatUnits } from "viem";
import { useAccount } from "wagmi";
import { useScaffoldReadContract } from "~~/hooks/scaffold-eth";

const Home: NextPage = () => {
  const { address: connectedAddress } = useAccount();

  const { data: housePotUsdc } = useScaffoldReadContract({
    contractName: "CLinkPool",
    functionName: "housePotUsdc",
  });

  const { data: totalActiveTickets } = useScaffoldReadContract({
    contractName: "CLinkPool",
    functionName: "totalActiveTickets",
  });

  const { data: activeLockCount } = useScaffoldReadContract({
    contractName: "CLinkPool",
    functionName: "getActiveLockCount",
  });

  const { data: drawHistoryLength } = useScaffoldReadContract({
    contractName: "CLinkPool",
    functionName: "getDrawHistoryLength",
  });

  return (
    <div className="flex items-center flex-col grow pt-10">
      <div className="px-5 w-full max-w-4xl">
        <div className="text-center mb-12">
          <h1 className="text-5xl font-bold mb-4">CLink</h1>
          <p className="text-xl opacity-80">No-Loss Prize Game</p>
          <p className="text-base opacity-60 mt-2 max-w-lg mx-auto">
            Lock your tokens, earn tickets, win from the pot. Your principal is always safe.
          </p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-12">
          <div className="stat bg-base-100 border border-base-300 rounded-box">
            <div className="stat-title">House Pot</div>
            <div className="stat-value text-primary text-2xl">${housePotUsdc ? formatUnits(housePotUsdc, 6) : "0"}</div>
            <div className="stat-desc">USDC prizes</div>
          </div>
          <div className="stat bg-base-100 border border-base-300 rounded-box">
            <div className="stat-title">Active Locks</div>
            <div className="stat-value text-2xl">{activeLockCount?.toString() || "0"}</div>
            <div className="stat-desc">Players in the game</div>
          </div>
          <div className="stat bg-base-100 border border-base-300 rounded-box">
            <div className="stat-title">Total Tickets</div>
            <div className="stat-value text-2xl">
              {totalActiveTickets ? (totalActiveTickets / BigInt(1e18)).toString() : "0"}
            </div>
            <div className="stat-desc">In circulation</div>
          </div>
          <div className="stat bg-base-100 border border-base-300 rounded-box">
            <div className="stat-title">Draws</div>
            <div className="stat-value text-2xl">{drawHistoryLength?.toString() || "0"}</div>
            <div className="stat-desc">Completed</div>
          </div>
        </div>

        {/* How it works */}
        <div className="mb-12">
          <h2 className="text-2xl font-bold text-center mb-6">How It Works</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="card bg-base-100 border border-base-300">
              <div className="card-body text-center">
                <div className="text-3xl mb-2">1</div>
                <h3 className="card-title justify-center">Lock Tokens</h3>
                <p className="opacity-70">Deposit USDC or ARC for 7-365 days. Longer locks = more tickets.</p>
              </div>
            </div>
            <div className="card bg-base-100 border border-base-300">
              <div className="card-body text-center">
                <div className="text-3xl mb-2">2</div>
                <h3 className="card-title justify-center">Yield Fills the Pot</h3>
                <p className="opacity-70">Your locked funds generate yield that flows into the prize pot.</p>
              </div>
            </div>
            <div className="card bg-base-100 border border-base-300">
              <div className="card-body text-center">
                <div className="text-3xl mb-2">3</div>
                <h3 className="card-title justify-center">Win Prizes</h3>
                <p className="opacity-70">
                  Random draws award pot shares. When your lock ends, withdraw 100% principal.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* CTA */}
        <div className="text-center">
          {connectedAddress ? (
            <Link href="/play" className="btn btn-primary btn-lg">
              Start Playing
            </Link>
          ) : (
            <p className="opacity-60">Connect your wallet to start playing</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default Home;
