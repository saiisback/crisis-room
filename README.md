# The Crisis Room

Three-round live event: treasure hunt, AI-judged crisis simulation, and sealed-bid investing on Monad testnet.

    bun install && bun run build && bun start      # http://localhost:4600

- `/` entry page, `/team` teams, `/judge` judges, `/admin` organisers, `/screen` big screen
- Copy `.env.example` to `.env` and set `PRIVY_APP_ID` for real sign-in (without it, browsers use throwaway test wallets) and either `CLAUDE_CLI=1` (the Claude account signed in on the server) or `ANTHROPIC_API_KEY` for AI scoring (with neither, score by hand).
- Organiser passcodes print when the server starts. Team and judge codes are in the Teams tab.
- `data/` holds the database and the relayer key that pays gas. Back it up, never commit it.
- Privy wallets need HTTPS or localhost. Put a TLS proxy in front to share it, and add the domain in the Privy dashboard.

Checks: `bun test test/rules.test.ts`, `bun run e2e` (whole event over HTTP on testnet), `bun test/ui.ts` (whole event in browsers).

How round 3 works on chain: each event deploys `contracts/EquityWars.sol` and mints non-transferable EC to every wallet. A bid is an EIP-712 signature over a salted commitment; the server relays it and pays gas. After the last window closes, every bid is opened and the contract re-checks the 30% cap, minimum and step.
