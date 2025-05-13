// SPDX-License-Identifier: MIT
pragma solidity =0.8.28;

library ZeroAddrChecker {
    error OnlyNonZeroAddress();

    /**
     * @dev Ensures the provided address is not the zero address.
     * @param addr The address to validate.
     */
    function checkNonZeroAddress(address addr) internal pure {
        if (addr == address(0)) {
            revert OnlyNonZeroAddress();
        }
    }
}