//SPDX-License-Identifier: MIT
pragma solidity =0.8.28;

interface ITokensRescuer {
    /**
     * @dev withdraws an ETH token that accidentally ended up
     *      on this contract and cannot be used in any way.
     *      Can only be called by the current owner.
     * @param receiver - a wallet that will receive withdrawing tokens.
     * @param amount - a number of tokens to withdraw from this contract.
     */
    function rescueNativeToken(address receiver, uint256 amount) external;

    /**
     * @dev withdraws an ERC-20 token that accidentally ended up
     *      on this contract and cannot be used in any way.
     *      Can only be called by the current owner.
     * @param token - a number of tokens to withdraw from this contract.
     * @param receiver - a wallet that will receive withdrawing tokens.
     * @param amount - a number of tokens to withdraw from this contract.
     */
    function rescueERC20Token(
        address token,
        address receiver,
        uint256 amount
    ) external;
}
