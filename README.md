# The Crisis Room

Three-round live event: treasure hunt, AI-judged crisis simulation, and sealed-bid investing on Monad testnet.

    bun install && bun run build && bun start      # http://localhost:4600

- `/` entry page, `/team` teams, `/judge` judges, `/admin` organisers, `/screen` big screen
- Copy `.env.example` to `.env` and set `PRIVY_APP_ID` for real sign-in (without it, browsers use throwaway test wallets) and either `CLAUDE_CLI=1` (the Claude account signed in on the server) or `ANTHROPIC_API_KEY` for AI scoring (with neither, score by hand).
- Organiser passcodes print when the server starts. Team and judge codes are in the Teams tab.
- `data/` holds the database and the relayer key that pays gas. Back it up, never commit it.
- One team code seats the whole team. The first account to use it holds the wallet and places the bids; teammates and extra devices follow along, and one device at a time answers.
- Round 3 budgets: the top 10 teams get 8,000 to 15,000 EC by score, any others 2,700 to 5,900. Settings can change the numbers. Bid amounts are visible to organisers as they arrive, and to teams and judges only after the last window closes.
- One event uses about 1 MON of testnet gas. Without it the event still runs and shows results; only the on-chain record waits.
- Starter questions are in `server/questions.ts` and starter clues in `server/seed.ts`. This repo is public, so change the clues in Settings before a real event.
- Privy wallets need HTTPS or localhost. Put a TLS proxy in front to share it, and add the domain in the Privy dashboard.

Checks: `bun test test/rules.test.ts`, `bun run e2e` (whole event over HTTP on testnet), `bun test/ui.ts` (whole event in browsers, after `bun run build`). To run them without testnet gas, start `anvil` and set `CHAIN_ID`, `RPC_URL` and `RELAYER_KEY`.

How round 3 works on chain: each event deploys `contracts/EquityWars.sol` and mints non-transferable EC to every wallet. A bid is an EIP-712 signature over a salted commitment; the server relays it and pays gas. When the last window closes the server shows the results straight away, then opens every bid on chain, where the contract re-checks the 30% cap, minimum and step. The organiser desk says when the totals match.
