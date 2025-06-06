// SPDX-License-Identifier: MIT
pragma solidity =0.8.28;

/**
 * @title ZeroAddrChecker
 * @author ADI Foundation
 * @notice A library that adds functionality for checking for a zero address.
 * @custom:security-contact security@adi.foundation
 */
library ZeroAddrChecker {
    /**
     * @notice Error thrown when a zero address was provided for validation.
     */
    error OnlyNonZeroAddress();

    /**
     * @notice Ensures the provided address is not a zero address.
     * @param addr The address to validate.
     */
    function checkNonZeroAddress(address addr) internal pure {
        if (addr == address(0)) {
            revert OnlyNonZeroAddress();
        }
    }
}
