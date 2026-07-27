"use client";

import { useEffect, useState } from "react";
import type { NextPage } from "next";
import { formatUnits, parseUnits } from "viem";
import { useAccount } from "wagmi";
import { useScaffoldReadContract, useScaffoldWriteContract } from "~~/hooks/scaffold-eth";
import { useDeployedContractInfo } from "~~/hooks/scaffold-eth";

const Play: NextPage = () => {
  const { address } = useAccount();
  const [token, setToken] = useState<"usdc" | "arc">("usdc");
  const [amount, setAmount] = useState("");
  const [duration, setDuration] = useState(30);

  const { data: usdcContract } = useDeployedContractInfo("MockUSDC");
  const { data: arcContract } = useDeployedContractInfo("ARCToken");
  const { data: poolContract } = useDeployedContractInfo("CLinkPool");

  const { data: playerLocks } = useScaffoldReadContract({
    contractName: "CLinkPool",
    functionName: "getPlayerLocks",
    args: [address],
  });

  const { writeContractAsync: writePool, isPending: isDepositing } = useScaffoldWriteContract({
    contractName: "CLinkPool",
  });

  const { writeContractAsync: writeUsdc } = useScaffoldWriteContract({
    contractName: "MockUSDC",
  });

  const { writeContractAsync: writeArc } = useScaffoldWriteContract({
    contractName: "ARCToken",
  });

  const tokenDecimals = token === "usdc" ? 6 : 18;
  const parsedAmount = amount ? parseUnits(amount, tokenDecimals) : BigInt(0);
  const tickets =
    parsedAmount * BigInt(token === "usdc" ? 1e12 : 1) * BigInt(duration) * BigInt(token === "arc" ? 2 : 1);

  const handleDeposit = async () => {
    if (!poolContract || !amount) return;

    const tokenAddress = token === "usdc" ? usdcContract?.address : arcContract?.address;
    if (!tokenAddress) return;

    // Approve
    if (token === "usdc") {
      await writeUsdc({
        functionName: "approve",
        args: [poolContract.address, parsedAmount],
      });
    } else {
      await writeArc({
        functionName: "approve",
        args: [poolContract.address, parsedAmount],
      });
    }

    // Deposit
    await writePool({
      functionName: "deposit",
      args: [tokenAddress, parsedAmount, BigInt(duration)],
    });

    setAmount("");
  };

  const handleWithdraw = async (lockId: bigint) => {
    await writePool({
      functionName: "withdraw",
      args: [lockId],
    });
  };

  return (
    <div className="flex flex-col items-center pt-10 px-4">
      <div className="w-full max-w-2xl">
        <h1 className="text-3xl font-bold text-center mb-8">Play CLink</h1>

        {/* Deposit Form */}
        <div className="card bg-base-100 border border-base-300 mb-8">
          <div className="card-body">
            <h2 className="card-title">Lock Tokens</h2>

            {/* Token selector */}
            <div className="form-control">
              <label className="label">
                <span className="label-text">Token</span>
              </label>
              <div className="btn-group w-full">
                <button
                  className={`btn flex-1 ${token === "usdc" ? "btn-active" : ""}`}
                  onClick={() => setToken("usdc")}
                >
                  USDC
                </button>
                <button className={`btn flex-1 ${token === "arc" ? "btn-active" : ""}`} onClick={() => setToken("arc")}>
                  ARC (2x boost)
                </button>
              </div>
            </div>

            {/* Amount */}
            <div className="form-control">
              <label className="label">
                <span className="label-text">Amount</span>
              </label>
              <input
                type="number"
                placeholder={token === "usdc" ? "100" : "1000"}
                className="input input-bordered"
                value={amount}
                onChange={e => setAmount(e.target.value)}
              />
            </div>

            {/* Duration slider */}
            <div className="form-control">
              <label className="label">
                <span className="label-text">Lock Duration</span>
                <span className="label-text-alt font-bold">{duration} days</span>
              </label>
              <input
                type="range"
                min={7}
                max={365}
                value={duration}
                onChange={e => setDuration(Number(e.target.value))}
                className="range range-primary"
              />
              <div className="flex justify-between text-xs opacity-50 mt-1">
                <span>7d</span>
                <span>90d</span>
                <span>180d</span>
                <span>365d</span>
              </div>
            </div>

            {/* Ticket preview */}
            {amount && (
              <div className="alert mt-4">
                <span>
                  You&apos;ll earn <strong>{(tickets / BigInt(1e18)).toString()}</strong> tickets
                </span>
              </div>
            )}

            <button
              className="btn btn-primary mt-4"
              onClick={handleDeposit}
              disabled={!address || !amount || isDepositing}
            >
              {isDepositing ? "Locking..." : "Lock & Play"}
            </button>
          </div>
        </div>

        {/* Active Locks */}
        <div className="card bg-base-100 border border-base-300">
          <div className="card-body">
            <h2 className="card-title">Your Locks</h2>
            {!playerLocks || playerLocks.length === 0 ? (
              <p className="opacity-60">No active locks. Deposit to start earning tickets!</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Amount</th>
                      <th>Tickets</th>
                      <th>Expires</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {playerLocks.map((lockId: bigint) => (
                      <LockRow key={lockId.toString()} lockId={lockId} onWithdraw={handleWithdraw} />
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

function LockRow({ lockId, onWithdraw }: { lockId: bigint; onWithdraw: (id: bigint) => void }) {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  const { data: lock } = useScaffoldReadContract({
    contractName: "CLinkPool",
    functionName: "locks",
    args: [lockId],
  });

  useEffect(() => {
    const interval = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 30000);
    return () => clearInterval(interval);
  }, []);

  if (!lock) return null;

  const [, , principal, tickets, lockEnd, withdrawn] = lock;
  if (withdrawn) return null;

  const expiryDate = new Date(Number(lockEnd) * 1000);
  const isExpired = now >= Number(lockEnd);

  return (
    <tr>
      <td>#{lockId.toString()}</td>
      <td>{formatUnits(principal, 6)}</td>
      <td>{(tickets / BigInt(1e18)).toString()}</td>
      <td className={isExpired ? "text-success" : ""}>{isExpired ? "Unlocked!" : expiryDate.toLocaleDateString()}</td>
      <td>
        <button className="btn btn-sm btn-success" disabled={!isExpired} onClick={() => onWithdraw(lockId)}>
          Withdraw
        </button>
      </td>
    </tr>
  );
}

export default Play;
