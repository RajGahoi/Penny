# Apple Shortcuts, SMS and the quick-add API

Penny never needs a Shortcut-specific backend; the local quick-add API and the SMS bot already cover
the same actions. Keep tokens out of a shared Shortcut.

## Quick add from Shortcuts

1. In Shortcuts, add **Get Contents of URL**.
2. URL: `http://<penny-host>:<port>/api/quick-add`
3. Method: `POST`
4. Headers: `Content-Type: application/json`, `Origin: http://<penny-host>:<port>`
5. Request body (JSON):
   ```json
   { "text": "Coffee 18" }
   ```
   The text parser understands amount, merchant, date and a category keyword. Use the same text you
   would send to the bot.
6. When Penny runs behind the access gate, add the device token or the app-lock session cookie; a
   Shortcut must not store the household password.

A Shortcut can also open a deep link: `penny://add?text=Coffee%2018` on desktop, or
`https://<host>/transactions?add=1` in a browser.

## SMS

The SMS bot accepts the same commands as Telegram: `123 Coffee`, `today`, `budget`, `ask -`,
`undo`. The number is the one configured in Settings ? Telegram & SMS. SMS is opt-in and the
provider credentials stay on the server.

## Safety

- Read-only shortcuts should call GET endpoints only.
- Do not put API tokens in a Shortcut shared with another person.
- A Shortcut that deletes or moves money is intentionally unsupported; use the app with its
  confirmation.
