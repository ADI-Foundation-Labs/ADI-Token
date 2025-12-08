//SPDX-License-Identifier: MIT
pragma solidity =0.8.28;

import {
    AccessControlUpgradeable
} from "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";
import {
    ERC20Upgradeable
} from "@openzeppelin/contracts-upgradeable/token/ERC20/ERC20Upgradeable.sol";
import { UUPSUpgradeable } from "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import { TokensRescuer, ITokensRescuer } from "./extensions/TokensRescuer.sol";


/**
 * @title ADI ERC-20 token
 * @author ADI Foundation
 * @notice ADI ERC-20 token contract (V2 - without mint/burn).
 * @custom:security-contact security@adi.foundation
 */
contract ADI is ERC20Upgradeable, UUPSUpgradeable, TokensRescuer, AccessControlUpgradeable {
    /**
     * @notice Role identifier for accounts authorized to burn tokens.
     * @dev Booked storage slot (v1 version)
    */
    bytes32 public constant BURNER_ROLE = keccak256("BURNER_ROLE");

    /**
        * @notice Role identifier for accounts authorized to upgrade the contract.
        * @dev Used with AccessControlUpgradeable to restrict upgrade functionality to
        *      specific accounts via the UUPSUpgradeable pattern.
        */
    bytes32 public constant UPGRADER_ROLE = keccak256("UPGRADER_ROLE");

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    /**
     * @notice Initializes the ADI token with the name `ADI Token` and symbol
     *         `ADI`. Also grants the `DEFAULT_ADMIN_ROLE` to the `msg.sender`.
     */
    function initialize() external initializer {
        __ERC20_init_unchained("ADI Token", "ADI");

        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
    }

    /**
     * @notice Authorizes contract upgrades.
     * Only accounts with UPGRADER_ROLE can authorize upgrades.
     * This function is required by UUPSUpgradeable.
     *
     * @param newImplementation The address of the new implementation contract.
     */
    function _authorizeUpgrade(address newImplementation) internal override onlyRole(UPGRADER_ROLE) {
    }

    /// @inheritdoc ITokensRescuer
    function rescueNativeToken(
        address receiver,
        uint256 amount
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        _rescueNativeToken(receiver, amount);
    }

    /// @inheritdoc ITokensRescuer
    function rescueERC20Token(
        address token,
        address receiver,
        uint256 amount
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        _rescueERC20Token(token, receiver, amount);
    }
}
