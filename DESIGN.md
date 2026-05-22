# You Are Absolutely Wrong Design

The app is a compact chat interface styled like an arcade fighting game cabinet.

## Visual Direction

- Font: `Press Start 2P` for display text, system UI fonts for readable message bodies.
- Palette: dark cabinet surfaces with neon yellow, magenta, cyan, and red accents.
- Shape language: square panels, thick borders, hard shadows, pixelated avatars.
- Bot persona: smug fighting-game rival, always disagreeing without personal insults.

## Main UI

- Header: title, small round prompt, clear-conversation control.
- Message list: user bubbles on the right, bot bubbles on the left with generated pixel fighter avatar.
- Empty state: a short challenger taunt.
- Input: sticky arcade command area with a fight/send button.

## Accessibility

- The chat input is reachable by skip link.
- Messages use accessible labels for user and bot roles.
- Motion respects `prefers-reduced-motion`.
- Body text uses non-pixel fonts to keep longer replies readable.
