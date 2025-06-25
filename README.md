# ADI Smart Contract

## Overview
The ADI smart contract is designed for the issuance and management of the "ADI Token" (ADI). Leveraging OpenZeppelin's upgradeable contracts, ADI provides a scalable and secure framework for token minting, burning, and rescue operations, ensuring long-term operational flexibility and safety.

### Roles
- **DEFAULT_ADMIN_ROLE**: Assigned to the contract deployer, this role is responsible for minting tokens and rescuing tokens.
- **BURNER_ROLE**: This role is designated for addresses authorized to burn tokens from their balance, facilitating token lifecycle management and supply adjustment.
- **UPGRADER_ROLE**: This role is authorized to upgrade the contract implementation, ensuring the contract can be updated with new features or security patches while maintaining the proxy pattern.

### Features
- **Admin-controlled Minting**: Allows the admin (holder of DEFAULT_ADMIN_ROLE) to mint tokens to any address, controlling the token supply.
- **Token Burning**: Empowers holders with the BURNER_ROLE to decrease the circulating supply by burning tokens, enhancing token scarcity and value.
- **Token Rescue**: Facilitates the recovery of both ERC20 and native tokens that were sent to the contract by mistake, ensuring asset security.

### Inheritance
- **ERC20Upgradeable**: Inherits ERC20 standard functionalities, allowing basic token interactions such as transfers and balance queries, with upgradeability in mind.
- **TokensRescuer**: Integrates mechanisms for rescuing mistakenly sent tokens, adding a layer of protection for token holders and third-party assets.
- **AccessControlUpgradeable**: Utilizes role-based access control to manage permissions within the contract securely, ensuring actions such as minting and token rescue are executed by authorized roles.

# Development Environment Setup

Before all the steps described below, it is required to update your `.env` file like in `.env.example`. Choose one section (block) with the needed variables for your current goal and update them.

## Dependencies Installation

Development dependencies are used for contracts compilation, deployment, verification, and testing.

To install development dependencies, execute the following command in your command line (terminal):

```bash
npm i
```

Alternatively, you can use `yarn` to install development dependencies:

```bash
yarn
```

## Compilation

To execute a compilation, run the following command in your command line (terminal):

```bash
yarn compile
```

An ABI and bytecode will be generated as the result of command execution. See the `artifacts/contracts/` directory.

## Testing

All contracts are covered with unit tests.

To run tests, execute the following command in your command line (terminal):

```bash
yarn test
```

Before testing, update your `.env` file as shown in `.env.example`.
