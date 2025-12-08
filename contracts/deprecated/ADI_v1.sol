//SPDX-License-Identifier: MIT
pragma solidity =0.8.28;

import {
    AccessControlUpgradeable
} from "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";
import {
    ERC20Upgradeable
} from "@openzeppelin/contracts-upgradeable/token/ERC20/ERC20Upgradeable.sol";
import { UUPSUpgradeable } from "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import { TokensRescuer, ITokensRescuer } from "../extensions/TokensRescuer.sol";


/**
 * @title ADI ERC-20 token (V1 - Deprecated)
 * @author ADI Foundation
 * @notice ADI ERC-20 token contract which supports minting and burning
 *         functionality.
 * @custom:security-contact security@adi.foundation
 * @dev This is the original V1 contract with mint/burn functionality.
 *      Kept for reference and testing purposes.
 */
contract ADI_v1 is ERC20Upgradeable, UUPSUpgradeable, TokensRescuer, AccessControlUpgradeable {
    /**
     * @notice Role identifier for accounts authorized to burn tokens.
     * @dev Used with AccessControlUpgradeable to restrict burn functionality to
     *      specific accounts.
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

     /**
     * @notice Mints ADI tokens to the specified address.
     *         This function can only be called by an account with the
     *         `DEFAULT_ADMIN_ROLE`.
     * @param to The address to mint tokens to.
     * @param amount The amount of tokens to mint.
     */
    function mint(
        address to,
        uint256 amount
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        _mint(to, amount);
    }

    /**
     * @notice Burns a specific amount of tokens from the caller's account.
     *         Can only be called by an account with the `BURNER_ROLE`.
     * @param amount The amount of tokens to burn.
    */
    function burn(uint256 amount) external onlyRole(BURNER_ROLE) {
        _burn(msg.sender, amount);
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
