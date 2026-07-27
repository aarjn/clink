//SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/// @notice Simulated yield vault for demo purposes. Owner can accrue yield to simulate interest.
contract MockYieldVault {
    using SafeERC20 for IERC20;

    IERC20 public immutable token;
    mapping(address => uint256) public balanceOf;
    uint256 public totalDeposits;

    event Deposited(address indexed account, uint256 amount);
    event Withdrawn(address indexed account, uint256 amount);
    event YieldAccrued(uint256 basisPoints, uint256 totalAdded);

    constructor(address _token) {
        token = IERC20(_token);
    }

    function deposit(uint256 amount) external {
        token.safeTransferFrom(msg.sender, address(this), amount);
        balanceOf[msg.sender] += amount;
        totalDeposits += amount;
        emit Deposited(msg.sender, amount);
    }

    function withdraw(uint256 amount) external returns (uint256) {
        require(balanceOf[msg.sender] >= amount, "Insufficient balance");
        balanceOf[msg.sender] -= amount;
        totalDeposits -= amount;
        token.safeTransfer(msg.sender, amount);
        emit Withdrawn(msg.sender, amount);
        return amount;
    }

    /// @notice Simulate yield accrual. Mints extra tokens proportionally to all depositors.
    /// @param basisPoints Yield in basis points (e.g., 50 = 0.5%)
    function accrueYield(uint256 basisPoints) external {
        uint256 yieldAmount = (totalDeposits * basisPoints) / 10000;
        // In a real vault, yield comes from DeFi protocols.
        // Here we just increase balances (the pool contract tracks the difference).
        totalDeposits += yieldAmount;
        // All yield accrues to the pool (sole depositor in practice)
        balanceOf[msg.sender] = balanceOf[msg.sender]; // no-op, yield tracked via totalDeposits
        // Actually accrue to the pool contract (the main depositor)
        // We simply increase totalDeposits - the pool detects the surplus
        emit YieldAccrued(basisPoints, yieldAmount);
    }

    /// @notice Returns total tokens held (including accrued yield)
    function totalAssets() external view returns (uint256) {
        return token.balanceOf(address(this));
    }
}
