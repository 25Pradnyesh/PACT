// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {PactEscrow} from "../PactEscrow.sol";

/// @dev Test helper: an underwriter contract with no receive(), so every HBAR payout to it fails.
contract Refuser {
    function underwrite(PactEscrow escrow, bytes32 id, uint256 fee) external payable {
        escrow.underwrite{value: msg.value}(id, fee);
    }
}
