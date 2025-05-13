//SPDX-License-Identifier: MIT
pragma solidity =0.8.28;

import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/utils/Address.sol";

import "../interfaces/ITokensRescuer.sol";
import "./ZeroAddrChecker.sol";

abstract contract TokensRescuer is Initializable, ITokensRescuer {
    using SafeERC20 for IERC20;
    using ZeroAddrChecker for address;

    event NativeTokenRescue(address receiver, uint256 amount);
    event ERC20TokenRescue(address token, address receiver, uint256 amount);

    function __TokensRescuer_init_unchained() internal onlyInitializing {}

    function _rescueNativeToken(
        address receiver,
        uint256 amount
    ) internal {
        receiver.checkNonZeroAddress();

        Address.sendValue(payable(receiver), amount);
        emit NativeTokenRescue(receiver, amount);
    }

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
