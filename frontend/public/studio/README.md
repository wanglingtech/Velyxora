# Isolated preview runtime

This directory is the only place for the Web Studio sandbox document:

- `frame.html` — markup only; no inline CSS or JavaScript.
- `frame.css` — neutral host styles that do not override the prototype.
- `frame.js` — handshake, console bridge, temporary storage and source injection.

The application embeds `/studio/frame.html` with `sandbox="allow-scripts"`.
Its restrictive CSP is defined in `frontend/vercel.json` and
`backend/src/app.ts`; it is not the policy of the main VELYXORA page.
