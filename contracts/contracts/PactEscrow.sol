// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title PactEscrow — coalition escrow with underwriter collateral (PACT, PRD §3–4)
/// @notice Holds native currency only (HBAR on Hedera; inside the EVM `msg.value` is in tinybars).
///         Three buyers fund shares, one underwriter posts collateral, the treasury executes the
///         purchase off-chain, the supplier commits a delivery hash, buyers confirm by hash.
///         Success → underwriter gets collateral + fee. Breach → collateral + fee to buyers pro rata.
///         Expiry before execution → full refunds. Every transition happens at most once.
contract PactEscrow is ReentrancyGuard {
    /// @dev Order MUST match `CoalitionState` in packages/core/src/types.ts.
    enum State {
        None,
        Proposed,
        Ready,
        Executing,
        Delivered,
        Settled,
        Breached,
        Expired
    }

    uint8 internal constant N = 3;
    uint8 internal constant MAJORITY = 2;

    struct Coalition {
        State state;
        address orchestrator;
        address supplier;
        address underwriter;
        address treasury;
        uint64 fundingDeadline;
        uint64 deliveryDeadline;
        uint256 minCollateral;
        uint256 maxFee;
        uint256 collateral;
        uint256 fee;
        bytes32 deliveryHash;
        address[3] buyers;
        uint256[3] shares;
        bool[3] deposited;
        bool[3] confirmed;
        uint8 depositCount;
        uint8 receiptCount;
        bool supplierPaid;
    }

    struct CreateParams {
        address[3] buyers;
        uint256[3] shares;
        address supplier;
        address underwriter;
        address treasury;
        uint64 fundingDeadline;
        uint64 deliveryDeadline;
        uint256 minCollateral;
        uint256 maxFee;
    }

    mapping(bytes32 => Coalition) internal _coalitions;
    /// @notice Payouts an address refused (e.g. a contract without receive); claim with withdraw().
    mapping(address => uint256) public owed;

    // ── events ──────────────────────────────────────────────────────────
    event CoalitionCreated(bytes32 indexed id, address indexed orchestrator, uint256 totalShares);
    event Deposited(bytes32 indexed id, address indexed buyer, uint256 amount);
    event Underwritten(bytes32 indexed id, address indexed underwriter, uint256 collateral, uint256 fee);
    event Ready(bytes32 indexed id);
    event Executed(bytes32 indexed id, address indexed treasury, uint256 amount);
    event DeliveryCommitted(bytes32 indexed id, bytes32 hash);
    event ReceiptConfirmed(bytes32 indexed id, address indexed buyer);
    event Settled(bytes32 indexed id, address indexed underwriter, uint256 payout);
    event SupplierPaid(bytes32 indexed id, bytes32 paymentRef);
    event Breached(bytes32 indexed id, uint256 slashed);
    event Expired(bytes32 indexed id, uint256 refunded);
    event ExecutionAborted(bytes32 indexed id, uint256 collateralReturned, uint256 feeRefunded);
    event PaymentDeferred(address indexed to, uint256 amount);

    // ── errors ──────────────────────────────────────────────────────────
    error AlreadyExists();
    error BadParams();
    error WrongState(State expected, State actual);
    error NotAuthorized();
    error WrongAmount();
    error AlreadyDone();
    error DeadlinePassed();
    error DeadlineNotPassed();
    error HashMismatch();
    error TransferFailed();

    // ── views ───────────────────────────────────────────────────────────
    function getCoalition(bytes32 id) external view returns (Coalition memory) {
        return _coalitions[id];
    }

    function totalShares(bytes32 id) public view returns (uint256 t) {
        Coalition storage c = _coalitions[id];
        for (uint8 i = 0; i < N; i++) t += c.shares[i];
    }

    // ── lifecycle ───────────────────────────────────────────────────────
    function createCoalition(bytes32 id, CreateParams calldata p) external {
        Coalition storage c = _coalitions[id];
        if (c.state != State.None) revert AlreadyExists();
        if (id == bytes32(0)) revert BadParams();
        if (p.supplier == address(0) || p.underwriter == address(0) || p.treasury == address(0)) revert BadParams();
        if (!(block.timestamp < p.fundingDeadline && p.fundingDeadline < p.deliveryDeadline)) revert BadParams();
        if (p.minCollateral == 0) revert BadParams();

        uint256 total;
        for (uint8 i = 0; i < N; i++) {
            if (p.buyers[i] == address(0) || p.shares[i] == 0) revert BadParams();
            for (uint8 j = 0; j < i; j++) if (p.buyers[j] == p.buyers[i]) revert BadParams();
            total += p.shares[i];
        }
        if (p.maxFee > total) revert BadParams();

        c.state = State.Proposed;
        c.orchestrator = msg.sender;
        c.supplier = p.supplier;
        c.underwriter = p.underwriter;
        c.treasury = p.treasury;
        c.fundingDeadline = p.fundingDeadline;
        c.deliveryDeadline = p.deliveryDeadline;
        c.minCollateral = p.minCollateral;
        c.maxFee = p.maxFee;
        c.buyers = p.buyers;
        c.shares = p.shares;

        emit CoalitionCreated(id, msg.sender, total);
    }

    function deposit(bytes32 id) external payable nonReentrant {
        Coalition storage c = _requireState(id, State.Proposed);
        if (block.timestamp > c.fundingDeadline) revert DeadlinePassed();
        uint8 i = _buyerIndex(c, msg.sender);
        if (c.deposited[i]) revert AlreadyDone();
        if (msg.value != c.shares[i]) revert WrongAmount();

        c.deposited[i] = true;
        c.depositCount++;
        emit Deposited(id, msg.sender, msg.value);
        _maybeReady(id, c);
    }

    function underwrite(bytes32 id, uint256 fee) external payable nonReentrant {
        Coalition storage c = _requireState(id, State.Proposed);
        if (block.timestamp > c.fundingDeadline) revert DeadlinePassed();
        if (msg.sender != c.underwriter) revert NotAuthorized();
        if (c.collateral != 0) revert AlreadyDone();
        if (msg.value < c.minCollateral) revert WrongAmount();
        if (fee > c.maxFee) revert WrongAmount();

        c.collateral = msg.value;
        c.fee = fee;
        emit Underwritten(id, msg.sender, msg.value, fee);
        _maybeReady(id, c);
    }

    /// @notice Treasury pulls the pooled buyer funds (minus the underwriter fee) to buy from the supplier.
    function execute(bytes32 id) external nonReentrant {
        Coalition storage c = _requireState(id, State.Ready);
        if (msg.sender != c.treasury) revert NotAuthorized();
        if (block.timestamp > c.deliveryDeadline) revert DeadlinePassed();

        uint256 amount = totalShares(id) - c.fee;
        c.state = State.Executing;
        emit Executed(id, c.treasury, amount);
        _send(c.treasury, amount);
    }

    /// @notice Treasury attests it paid the supplier (off-chain HTS transfer; `paymentRef` = hash of the Hedera tx id).
    ///         Only after this does the underwriter's guarantee of supplier delivery become slashable.
    function confirmSupplierPaid(bytes32 id, bytes32 paymentRef) external {
        Coalition storage c = _requireState(id, State.Executing);
        if (msg.sender != c.treasury) revert NotAuthorized();
        if (c.supplierPaid) revert AlreadyDone();
        c.supplierPaid = true;
        emit SupplierPaid(id, paymentRef);
    }

    function commitDelivery(bytes32 id, bytes32 hash) external {
        Coalition storage c = _requireState(id, State.Executing);
        if (msg.sender != c.supplier) revert NotAuthorized();
        if (!c.supplierPaid) revert WrongState(State.Executing, c.state);
        if (block.timestamp > c.deliveryDeadline) revert DeadlinePassed();
        if (hash == bytes32(0)) revert BadParams();

        c.deliveryHash = hash;
        c.state = State.Delivered;
        emit DeliveryCommitted(id, hash);
    }

    /// @notice Buyer confirms it received bytes whose hash equals the committed hash.
    ///         The third confirmation settles the coalition.
    function confirmReceipt(bytes32 id, bytes32 hash) external nonReentrant {
        Coalition storage c = _requireState(id, State.Delivered);
        if (block.timestamp > c.deliveryDeadline) revert DeadlinePassed();
        uint8 i = _buyerIndex(c, msg.sender);
        if (c.confirmed[i]) revert AlreadyDone();
        if (hash != c.deliveryHash) revert HashMismatch();

        c.confirmed[i] = true;
        c.receiptCount++;
        emit ReceiptConfirmed(id, msg.sender);

        if (c.receiptCount == N) _settle(id, c);
    }

    /// @notice After the delivery deadline without all receipts: collateral + fee go to buyers pro rata.
    ///         If a majority (2 of 3) already confirmed the committed hash, the delivery counts and the
    ///         underwriter is paid instead, so one silent buyer cannot slash it.
    function claimBreach(bytes32 id) external nonReentrant {
        Coalition storage c = _coalitions[id];
        if (c.state != State.Executing && c.state != State.Delivered) revert WrongState(State.Executing, c.state);
        if (!c.supplierPaid) revert WrongState(State.Executing, c.state); // unpaid supplier ⇒ abortExecution, not breach
        if (block.timestamp <= c.deliveryDeadline) revert DeadlineNotPassed();
        if (c.state == State.Delivered && c.receiptCount >= MAJORITY) {
            _settle(id, c);
            return;
        }

        uint256 pot = c.collateral + c.fee;
        uint256[3] memory parts = _proRata(id, pot);
        c.state = State.Breached;
        emit Breached(id, pot);
        for (uint8 i = 0; i < N; i++) _send(c.buyers[i], parts[i]);
    }

    /// @notice Treasury took the funds but never confirmed paying the supplier by the delivery deadline.
    ///         The underwriter did not insure the treasury, so its collateral is returned; the unearned
    ///         fee goes back to buyers pro rata. (Treasury returns pooled HBAR off-chain — see agents/scenario.ts.)
    function abortExecution(bytes32 id) external nonReentrant {
        Coalition storage c = _requireState(id, State.Executing);
        if (c.supplierPaid) revert AlreadyDone();
        if (block.timestamp <= c.deliveryDeadline) revert DeadlineNotPassed();

        uint256 collateral = c.collateral;
        uint256 fee = c.fee;
        uint256[3] memory parts = _proRata(id, fee);
        c.state = State.Expired;
        emit ExecutionAborted(id, collateral, fee);
        _send(c.underwriter, collateral);
        for (uint8 i = 0; i < N; i++) _send(c.buyers[i], parts[i]);
    }

    /// @notice Before execution, after the funding deadline: refund every deposit and the collateral.
    function expire(bytes32 id) external nonReentrant {
        Coalition storage c = _coalitions[id];
        if (c.state != State.Proposed && c.state != State.Ready) revert WrongState(State.Proposed, c.state);
        if (block.timestamp <= c.fundingDeadline) revert DeadlineNotPassed();

        c.state = State.Expired;
        uint256 refunded;
        uint256 collateral = c.collateral;
        for (uint8 i = 0; i < N; i++) if (c.deposited[i]) refunded += c.shares[i];
        emit Expired(id, refunded + collateral);

        for (uint8 i = 0; i < N; i++) if (c.deposited[i]) _send(c.buyers[i], c.shares[i]);
        if (collateral > 0) _send(c.underwriter, collateral);
    }

    /// @notice Claim payouts that were deferred because the push transfer failed.
    function withdraw() external nonReentrant {
        uint256 amount = owed[msg.sender];
        if (amount == 0) revert WrongAmount();
        owed[msg.sender] = 0;
        (bool ok, ) = payable(msg.sender).call{value: amount}("");
        if (!ok) revert TransferFailed();
    }

    // ── internals ───────────────────────────────────────────────────────
    function _settle(bytes32 id, Coalition storage c) internal {
        uint256 payout = c.collateral + c.fee;
        c.state = State.Settled;
        emit Settled(id, c.underwriter, payout);
        _send(c.underwriter, payout);
    }

    function _requireState(bytes32 id, State s) internal view returns (Coalition storage c) {
        c = _coalitions[id];
        if (c.state != s) revert WrongState(s, c.state);
    }

    function _buyerIndex(Coalition storage c, address who) internal view returns (uint8) {
        for (uint8 i = 0; i < N; i++) if (c.buyers[i] == who) return i;
        revert NotAuthorized();
    }

    /// @dev Pro rata by shares; remainder to lowest index first — matches allocate() in packages/core.
    function _proRata(bytes32 id, uint256 pot) internal view returns (uint256[3] memory parts) {
        Coalition storage c = _coalitions[id];
        uint256 total = totalShares(id);
        uint256 sum;
        for (uint8 i = 0; i < N; i++) {
            parts[i] = (pot * c.shares[i]) / total;
            sum += parts[i];
        }
        uint256 rem = pot - sum;
        for (uint8 i = 0; rem > 0; i = (i + 1) % N) {
            parts[i] += 1;
            rem--;
        }
    }

    function _maybeReady(bytes32 id, Coalition storage c) internal {
        if (c.depositCount == N && c.collateral != 0) {
            c.state = State.Ready;
            emit Ready(id);
        }
    }

    function _send(address to, uint256 amount) internal {
        if (amount == 0) return;
        // A refusing recipient must not block everyone else's payout: credit it for withdraw() instead.
        (bool ok, ) = payable(to).call{value: amount}("");
        if (!ok) {
            owed[to] += amount;
            emit PaymentDeferred(to, amount);
        }
    }
}
