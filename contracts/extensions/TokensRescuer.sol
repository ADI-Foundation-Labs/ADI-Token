//SPDX-License-Identifier: MIT
pragma solidity =0.8.28;

import {
    Initializable
} from "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import { IERC20 } from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import { Address } from "@openzeppelin/contracts/utils/Address.sol";
import {
    SafeERC20
} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

import { ITokensRescuer } from "../interfaces/ITokensRescuer.sol";
import { ZeroAddrChecker } from "./ZeroAddrChecker.sol";

/**
 * @title TokensRescuer
 * @author ADI Foundation
 * @notice An abstract TokensRescuer contract that contains internal
 *         implementations of methods for rescuing ETH and ERC-20 tokens that
 *         accidentally ended up on this contract and have no internal use.
 * @custom:security-contact security@adi.foundation
 */
abstract contract TokensRescuer is Initializable, ITokensRescuer {
    using SafeERC20 for IERC20;
    using ZeroAddrChecker for address;

    /**
     * @notice Event emmited when ETH token is rescued from this contract.
     * @param receiver A wallet that received withdrawn ETH tokens.
     * @param amount A number of ETH tokens that were withdraw from this contract.
     */
    event NativeTokenRescue(address indexed receiver, uint256 amount);

    /**
     * @notice Event emmited when ERC-20 token is rescued from this contract.
     * @param token An address of ERC-20 token that was withdrawn from this contract.
     * @param receiver A wallet that received withdrawn ERC-20 tokens.
     * @param amount A number of ERC-20 tokens that were withdrawn from this contract.
     */
    event ERC20TokenRescue(
        address indexed token,
        address indexed receiver,
        uint256 amount
    );

    /**
     * @notice Internally initializes this abstract contract.
     */
    function __TokensRescuer_init_unchained() internal onlyInitializing {}

    /**
     * @dev Withdraws the ETH tokens that accidentally ended up on this contract
     *      and can't be used in any way.
     * @param receiver A wallet that will receive withdrawn ETH tokens.
     * @param amount A number of ETH tokens to withdraw from this contract.
     */
    function _rescueNativeToken(address receiver, uint256 amount) internal {
        receiver.checkNonZeroAddress();
        Address.sendValue(payable(receiver), amount);

        emit NativeTokenRescue(receiver, amount);
    }

    /**
     * @dev Withdraws ERC-20 tokens that accidentally ended up on this contract
     *      and cannot be used in any way.
     * @param token An address of ERC-20 token to withdraw from this contract.
     * @param receiver A wallet that will receive withdrawn ERC-20 tokens.
     * @param amount A number of ERC-20 tokens to withdraw from this contract.
     */
    function _rescueERC20Token(
        address token,
        address receiver,
        uint256 amount
    ) internal virtual {
        token.checkNonZeroAddress();
        receiver.checkNonZeroAddress();
        IERC20(token).safeTransfer(receiver, amount);

        emit ERC20TokenRescue(token, receiver, amount);
    }

    uint256[50] private __gap;
}
