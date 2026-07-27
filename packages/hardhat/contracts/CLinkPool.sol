//SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

interface IYieldVault {
    function deposit(uint256 amount) external;
    function withdraw(uint256 amount) external returns (uint256);
    function balanceOf(address account) external view returns (uint256);
}

/// @title CLinkPool - No-loss prize game
/// @notice Players lock USDC or ARC, yield goes to a prize pot, random draws award winners
contract CLinkPool is Ownable {
    using SafeERC20 for IERC20;

    struct Lock {
        address player;
        address token;
        uint256 principal;
        uint256 tickets;
        uint256 lockEnd;
        bool withdrawn;
    }

    struct DrawResult {
        uint256 drawId;
        address winner;
        uint256 prize;
        uint256 timestamp;
    }

    // Supported tokens
    IERC20 public immutable usdc;
    IERC20 public immutable arcToken;

    // Yield vaults (one per token)
    IYieldVault public usdcVault;
    IYieldVault public arcVault;

    // Locks
    mapping(uint256 => Lock) public locks;
    uint256 public nextLockId;
    uint256[] public activeLockIds;

    // Pot & tickets
    uint256 public housePotUsdc;
    uint256 public housePotArc;
    uint256 public totalActiveTickets;

    // Draw config
    uint256 public drawInterval = 1 hours;
    uint256 public lastDrawTime;
    uint256 public prizePercentBps = 1000; // 10% of pot per draw
    uint256 public arcBoostBps = 20000; // 2x multiplier for ARC (200%)

    // Draw history
    DrawResult[] public drawHistory;
    uint256 public nextDrawId;

    // Tracking deposits per vault
    uint256 public totalUsdcDeposited;
    uint256 public totalArcDeposited;

    // Events
    event Deposited(uint256 indexed lockId, address indexed player, address token, uint256 amount, uint256 durationDays, uint256 tickets);
    event Withdrawn(uint256 indexed lockId, address indexed player, uint256 amount);
    event YieldHarvested(address token, uint256 amount);
    event DrawCompleted(uint256 indexed drawId, address indexed winner, uint256 prize, address token);

    constructor(
        address _usdc,
        address _arcToken,
        address _usdcVault,
        address _arcVault,
        address _owner
    ) Ownable(_owner) {
        usdc = IERC20(_usdc);
        arcToken = IERC20(_arcToken);
        usdcVault = IYieldVault(_usdcVault);
        arcVault = IYieldVault(_arcVault);
        lastDrawTime = block.timestamp;
    }

    /// @notice Lock tokens for a duration to earn prize tickets
    /// @param token Address of token to lock (must be USDC or ARC)
    /// @param amount Amount to lock
    /// @param durationDays Lock duration in days (min 7, max 365)
    function deposit(address token, uint256 amount, uint256 durationDays) external {
        require(token == address(usdc) || token == address(arcToken), "Unsupported token");
        require(amount > 0, "Amount must be > 0");
        require(durationDays >= 7 && durationDays <= 365, "Duration: 7-365 days");

        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);

        // Deploy to yield vault
        IYieldVault vault = token == address(usdc) ? usdcVault : arcVault;
        IERC20(token).approve(address(vault), amount);
        vault.deposit(amount);

        if (token == address(usdc)) {
            totalUsdcDeposited += amount;
        } else {
            totalArcDeposited += amount;
        }

        // Calculate tickets: normalize amounts then multiply by duration
        uint256 tickets = _calculateTickets(token, amount, durationDays);

        uint256 lockId = nextLockId++;
        locks[lockId] = Lock({
            player: msg.sender,
            token: token,
            principal: amount,
            tickets: tickets,
            lockEnd: block.timestamp + (durationDays * 1 days),
            withdrawn: false
        });
        activeLockIds.push(lockId);
        totalActiveTickets += tickets;

        emit Deposited(lockId, msg.sender, token, amount, durationDays, tickets);
    }

    /// @notice Withdraw principal after lock period ends
    function withdraw(uint256 lockId) external {
        Lock storage lock = locks[lockId];
        require(msg.sender == lock.player, "Not your lock");
        require(block.timestamp >= lock.lockEnd, "Lock not expired");
        require(!lock.withdrawn, "Already withdrawn");

        lock.withdrawn = true;
        totalActiveTickets -= lock.tickets;

        // Pull from yield vault
        IYieldVault vault = lock.token == address(usdc) ? usdcVault : arcVault;
        vault.withdraw(lock.principal);

        if (lock.token == address(usdc)) {
            totalUsdcDeposited -= lock.principal;
        } else {
            totalArcDeposited -= lock.principal;
        }

        // Return principal to player
        IERC20(lock.token).safeTransfer(lock.player, lock.principal);

        // Remove from active locks
        _removeActiveLock(lockId);

        emit Withdrawn(lockId, lock.player, lock.principal);
    }

    /// @notice Harvest yield from vaults into the house pot
    function harvestYield() external {
        // USDC yield
        uint256 usdcBalance = usdcVault.balanceOf(address(this));
        if (usdcBalance > totalUsdcDeposited) {
            uint256 usdcYield = usdcBalance - totalUsdcDeposited;
            usdcVault.withdraw(usdcYield);
            housePotUsdc += usdcYield;
            emit YieldHarvested(address(usdc), usdcYield);
        }

        // ARC yield
        uint256 arcBalance = arcVault.balanceOf(address(this));
        if (arcBalance > totalArcDeposited) {
            uint256 arcYield = arcBalance - totalArcDeposited;
            arcVault.withdraw(arcYield);
            housePotArc += arcYield;
            emit YieldHarvested(address(arcToken), arcYield);
        }
    }

    /// @notice Execute a prize draw (owner only for demo)
    function draw() external onlyOwner returns (address winner, uint256 prize) {
        require(block.timestamp >= lastDrawTime + drawInterval, "Too soon");
        require(activeLockIds.length > 0, "No active locks");
        require(housePotUsdc > 0 || housePotArc > 0, "Pot is empty");

        lastDrawTime = block.timestamp;

        // Pick winner weighted by tickets
        winner = _pickWinner();

        // Award prize (USDC first, then ARC if no USDC)
        address prizeToken;
        if (housePotUsdc > 0) {
            prize = (housePotUsdc * prizePercentBps) / 10000;
            housePotUsdc -= prize;
            usdc.safeTransfer(winner, prize);
            prizeToken = address(usdc);
        } else {
            prize = (housePotArc * prizePercentBps) / 10000;
            housePotArc -= prize;
            arcToken.safeTransfer(winner, prize);
            prizeToken = address(arcToken);
        }

        drawHistory.push(DrawResult({
            drawId: nextDrawId,
            winner: winner,
            prize: prize,
            timestamp: block.timestamp
        }));

        emit DrawCompleted(nextDrawId, winner, prize, prizeToken);
        nextDrawId++;
    }

    /// @notice Seed the pot directly (for demo/testing)
    function seedPot(address token, uint256 amount) external {
        require(token == address(usdc) || token == address(arcToken), "Unsupported token");
        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);
        if (token == address(usdc)) {
            housePotUsdc += amount;
        } else {
            housePotArc += amount;
        }
    }

    // View functions

    function getActiveLockCount() external view returns (uint256) {
        return activeLockIds.length;
    }

    function getPlayerLocks(address player) external view returns (uint256[] memory) {
        uint256 count = 0;
        for (uint256 i = 0; i < activeLockIds.length; i++) {
            if (locks[activeLockIds[i]].player == player) count++;
        }
        uint256[] memory result = new uint256[](count);
        uint256 idx = 0;
        for (uint256 i = 0; i < activeLockIds.length; i++) {
            if (locks[activeLockIds[i]].player == player) {
                result[idx++] = activeLockIds[i];
            }
        }
        return result;
    }

    function getDrawHistory() external view returns (DrawResult[] memory) {
        return drawHistory;
    }

    function getDrawHistoryLength() external view returns (uint256) {
        return drawHistory.length;
    }

    function timeUntilNextDraw() external view returns (uint256) {
        uint256 nextDraw = lastDrawTime + drawInterval;
        if (block.timestamp >= nextDraw) return 0;
        return nextDraw - block.timestamp;
    }

    // Owner functions

    function setDrawInterval(uint256 _interval) external onlyOwner {
        drawInterval = _interval;
    }

    function setPrizePercent(uint256 _bps) external onlyOwner {
        require(_bps <= 5000, "Max 50%");
        prizePercentBps = _bps;
    }

    function setArcBoost(uint256 _bps) external onlyOwner {
        arcBoostBps = _bps;
    }

    // Internal functions

    function _calculateTickets(address token, uint256 amount, uint256 durationDays) internal view returns (uint256) {
        // Normalize USDC (6 decimals) to 18 decimals for fair comparison
        uint256 normalized = token == address(usdc) ? amount * 1e12 : amount;
        uint256 base = normalized * durationDays;
        // ARC gets a boost multiplier
        if (token == address(arcToken)) {
            base = (base * arcBoostBps) / 10000;
        }
        return base;
    }

    function _pickWinner() internal view returns (address) {
        uint256 random = uint256(keccak256(abi.encodePacked(
            block.timestamp,
            block.prevrandao,
            msg.sender,
            activeLockIds.length
        )));

        uint256 target = random % totalActiveTickets;
        uint256 cumulative = 0;

        for (uint256 i = 0; i < activeLockIds.length; i++) {
            Lock storage lock = locks[activeLockIds[i]];
            cumulative += lock.tickets;
            if (cumulative > target) {
                return lock.player;
            }
        }

        // Fallback (should never reach)
        return locks[activeLockIds[0]].player;
    }

    function _removeActiveLock(uint256 lockId) internal {
        for (uint256 i = 0; i < activeLockIds.length; i++) {
            if (activeLockIds[i] == lockId) {
                activeLockIds[i] = activeLockIds[activeLockIds.length - 1];
                activeLockIds.pop();
                break;
            }
        }
    }
}
