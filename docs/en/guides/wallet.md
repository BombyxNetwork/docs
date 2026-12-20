# Wallet

Bombyx Wallet is a browser extension for holding and sending BOMX and tokens and for connecting to sites.

## Install

Open [Bombyx Wallet](https://chromewebstore.google.com/detail/bombyx-wallet/bpaooofancemenbpfpoelajbpoffmgip) in the Chrome Web Store and select **Add to Chrome**. The setup page opens after installation.

- Select **Create a new wallet** to generate 24 recovery words. Write them down in order and keep them offline. Enter the requested words to check your backup.
- Select **Import a wallet** to restore an existing wallet. Enter your 24 recovery words in order on the setup page.

Set a password to unlock the wallet on this device. You’ll need the recovery words to restore it on another device.

## Accounts and transfers

You can add and name several accounts from the same recovery words. Select an account to see its BOMX balance and BRC-1 tokens.

- To receive funds, select **Receive** and share the account’s address or QR code with the sender.
- To send funds, select **Send**, choose BOMX or a token, then enter the recipient’s address and amount. Check the full address, amount and network fee before confirming. If the recipient needs an account for that token, the wallet creates it first.
- Open **Activity** to check recent transfers and contract calls. You can also look up a transaction by ID in the [explorer](https://explorer.devnet.bombyx.network).

## Site access

When a site such as the [faucet](https://faucet.devnet.bombyx.network) asks to connect, choose one account. The site sees only that account’s address. You approve each signature, payment and contract call separately. Before you approve a contract call, review the simulated changes to your token balances. The wallet blocks calls that fail in simulation.

To add wallet support to your own site, see [Wallet integration](../developers/wallet-integration.md).

## Settings

In **Settings**, open **Connected sites** to review or disconnect a site. Use **Auto-lock** to set how long the wallet stays unlocked without activity. To change your password, select **Change password** and enter your current and new passwords.

Before you select **Reset wallet**, make sure you have all 24 recovery words. A reset removes the encrypted wallet, accounts and site connections from this browser. Your funds stay on the blockchain. Import the wallet with your recovery words to regain access.

## Other wallets

- [Command-line wallet](cli-wallet.md): wallet files, scripting and a local web interface
- [Multisig](multisig.md): addresses that need m of n signatures
