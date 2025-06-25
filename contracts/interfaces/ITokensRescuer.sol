//SPDX-License-Identifier: MIT
pragma solidity =0.8.28;

/**
 * @title ITokensRescuer
 * @author ADI Foundation
 * @notice An interface that should be implemented to support the ETH and ERC-20
 *         tokens rescue functionality.
 * @custom:security-contact security@adi.foundation
 */
interface ITokensRescuer {
    /**
     * @notice Withdraws the ETH tokens that accidentally ended up on this
     *         contract and can't be used in any way. Can only be called by an
     *         account with the `DEFAULT_ADMIN_ROLE`.
     * @param receiver A wallet that will receive withdrawn ETH tokens.
     * @param amount A number of ETH tokens to withdraw from this contract.
     */
    function rescueNativeToken(address receiver, uint256 amount) external;

    /**
     * @notice Withdraws ERC-20 tokens that accidentally ended up on this
     *         contract and cannot be used in any way. Can only be called by an
     *         account with the `DEFAULT_ADMIN_ROLE`.
     * @param token An address of ERC-20 token to withdraw from this contract.
     * @param receiver A wallet that will receive withdrawn ERC-20 tokens.
     * @param amount A number of ERC-20 tokens to withdraw from this contract.
     */
    function rescueERC20Token(
        address token,
        address receiver,
        uint256 amount
    ) external;
}
