// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IERC20 {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function balanceOf(address account) external view returns (uint256);
}

/// @title CrossVmLimitSwap
/// @notice Escrowed limit orders for Rome Hadrian testnet.
/// @dev Cross-VM by design: one Solidity deployment on Rome is reachable by
///      EVM wallets directly and by Solana wallets through their synthetic
///      EVM address (keccak256(solana_pubkey)[12:]). Value is taken as ERC-20
///      (canonical SPL wrappers such as wUSDC/wSOL on Rome), never msg.value,
///      so both lanes settle against the same order book state.
///      TESTNET ONLY. Not audited. Do not use with real funds.
contract CrossVmLimitSwap {
    struct Order {
        address maker;
        address tokenIn;   // escrowed by maker, paid to taker on fill
        address tokenOut;  // paid by taker to maker on fill
        uint256 amountIn;
        uint256 amountOut; // minimum acceptable (limit price = amountOut/amountIn)
        uint64 expiry;
        bool filled;
        bool cancelled;
    }

    Order[] public orders;
    uint256 private _lock = 1;

    event OrderCreated(uint256 indexed id, address indexed maker, address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOut, uint64 expiry);
    event OrderFilled(uint256 indexed id, address indexed taker, uint256 amountOutPaid);
    event OrderCancelled(uint256 indexed id);

    modifier nonReentrant() {
        require(_lock == 1, "reentrant");
        _lock = 2;
        _;
        _lock = 1;
    }

    function orderCount() external view returns (uint256) { return orders.length; }

    function getOrder(uint256 id) external view returns (Order memory) {
        require(id < orders.length, "no order");
        return orders[id];
    }

    /// @notice Create a limit order, escrowing `amountIn` of `tokenIn`.
    function createOrder(address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOut, uint64 expiry)
        external nonReentrant returns (uint256 id)
    {
        require(tokenIn != address(0) && tokenOut != address(0), "zero token");
        require(tokenIn != tokenOut, "same token");
        require(amountIn > 0 && amountOut > 0, "zero amount");
        require(expiry > block.timestamp, "expired");
        require(IERC20(tokenIn).transferFrom(msg.sender, address(this), amountIn), "escrow failed");
        id = orders.length;
        orders.push(Order(msg.sender, tokenIn, tokenOut, amountIn, amountOut, expiry, false, false));
        emit OrderCreated(id, msg.sender, tokenIn, tokenOut, amountIn, amountOut, expiry);
    }

    /// @notice Fill an order by paying at least `amountOut` of `tokenOut` to the maker.
    function fillOrder(uint256 id) external nonReentrant {
        require(id < orders.length, "no order");
        Order storage o = orders[id];
        require(!o.filled && !o.cancelled, "closed");
        require(block.timestamp <= o.expiry, "expired");
        require(msg.sender != o.maker, "self fill");
        o.filled = true;
        require(IERC20(o.tokenOut).transferFrom(msg.sender, o.maker, o.amountOut), "pay failed");
        require(IERC20(o.tokenIn).transfer(msg.sender, o.amountIn), "release failed");
        emit OrderFilled(id, msg.sender, o.amountOut);
    }

    /// @notice Maker cancels an open order and reclaims escrow.
    function cancelOrder(uint256 id) external nonReentrant {
        require(id < orders.length, "no order");
        Order storage o = orders[id];
        require(msg.sender == o.maker, "not maker");
        require(!o.filled && !o.cancelled, "closed");
        o.cancelled = true;
        require(IERC20(o.tokenIn).transfer(o.maker, o.amountIn), "refund failed");
        emit OrderCancelled(id);
    }

    /// @notice Constant-product quote helper (0.30% fee) for the UI swap panel.
    function quoteSwap(uint256 amountIn, uint256 reserveIn, uint256 reserveOut) public pure returns (uint256) {
        require(amountIn > 0 && reserveIn > 0 && reserveOut > 0, "zero");
        uint256 inWithFee = amountIn * 997;
        return (inWithFee * reserveOut) / (reserveIn * 1000 + inWithFee);
    }
}
