# QR code REST API

Use the [API guide](https://www.shefin.dev/qr/api) or import the [OpenAPI 3.1 document](https://www.shefin.dev/api/v1/qr/openapi.json) into your API client. The base URL is `https://www.shefin.dev/api/v1/qr`. For a local installation, use your frontend origin with the same path.

## Generate a public text PNG without a key

Open [https://www.shefin.dev/api/qr?text=Hello%20world](https://www.shefin.dev/api/qr?text=Hello%20world) in a browser or use the named parameter in a script.

```js
const url = 'https://www.shefin.dev/api/qr?text=' + encodeURIComponent('A + B & C #1');
```

`GET /api/qr`, `GET /api/v1/qr` and `GET /api/v1/qr/images` accept one non-blank value using either `?=...` or `?text=...`. Each returns an inline 512 × 512 PNG with the exact decoded text and creates no library entry. Use `?text=` when sharing links through services that strip unnamed parameters. Common tracking tags such as `utm_source` and `fbclid` are ignored. Encode the entire value, including any `&` (`%26`), `#` (`%23`), `+` (`%2B`) and spaces (`%20`). All three routes share a limit of 30 requests per minute per IP. Text is limited to 512 UTF-8 bytes. Keep secrets out of URLs because browsers and proxies can log them.

## Get a key for other requests

1. Sign into a verified portfolio account. Open **My account → Security → QR API keys → Create API key**. A social-only account needs to set a password first.
2. Name your integration and choose a lifetime of 7, 30 or 90 days. Select **Images only** for direct files. **Manage codes** also grants access to every online code in your account, including those created in the studio.
3. Confirm your password and, if enabled, your authenticator or recovery code. Save the key in your server's secret store as `QR_API_KEY`. It appears once. The service stores its hash.
4. Send `Authorization: Bearer <key>` over HTTPS. Keep the key out of public browser code, URLs, source control and logs. Cross-site browser calls are rejected. Portfolio and dashboard session cookies cannot authenticate these endpoints.

You can have five active keys. Rotate by issuing a new key, updating your integration and revoking the old key. Sign-out leaves integrations running. Password or two-factor changes invalidate old keys. Revocation blocks new requests and leaves previously generated codes intact.

## Download a direct file

```sh
base=https://www.shefin.dev/api/v1/qr
curl --fail --silent --show-error "$base/images" \
  -H "Authorization: Bearer $QR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"content":{"type":"url","url":"https://www.shefin.dev"},"size":512}' \
  --output qr.png
```

`POST /images` returns HTTP 200 and the raw image. The API generates it in memory and creates no library entry. The content is readable by anyone with the file. Direct codes have no expiry or revocation. A scanner may offer to search direct text. Use an online text code for a copyable message page.

## Create an online code

```sh
umask 077
curl --fail --silent --show-error "$base/codes" \
  -H "Authorization: Bearer $QR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "label": "Workshop resources",
    "content": {
      "type": "multi-link",
      "links": [
        {"label": "Blog", "url": "https://www.shefin.dev/blog"},
        {"label": "Projects", "url": "https://www.shefin.dev/projects"}
      ]
    },
    "limit": 100,
    "design": {"ink": "#15263d", "paper": "#ffffff", "pattern": "Dots"}
  }' --output code.json
```

`POST /codes` returns HTTP 201 with a Location header and JSON metadata plus **url** (the private scan link) and **image** (a base64 data URI). Save both securely. They cannot be fetched again. For example, to extract the default PNG using Node.js and keep the management ID in your shell, run the following commands in a private working directory.

```sh
node -e "const {image}=require('./code.json'); require('node:fs').writeFileSync('managed.png', Buffer.from(image.split(',')[1], 'base64'))"
id=$(node -p "require('./code.json').id")
```

Optional top-level fields for online codes include a non-sensitive `label` (up to 60 characters), `limit` (1 to 1,000,000 successful opens), `expires` (a future ISO 8601 UTC date and time ending in Z) and `password` (12–256 characters). Share the password separately. Labels and scan counts are stored in plain text. Use HTTPS for online destinations. API creation processes the submitted content, logo and any password on the server. Online content is encrypted before storage. Use the [studio](https://www.shefin.dev/qr) for browser-side encryption.

## Contents and appearance

Both creation endpoints require a JSON object with a `content` object. Use the exact field names below. All values inside content are strings except `hidden` and `links`.

| content.type | Required fields | Optional fields |
| --- | --- | --- |
| url | url | |
| text | text | |
| phone | phone with country code | |
| sms | phone | body |
| email | email | subject, body |
| contact | first or last | company, phone, email, url |
| location | place | |
| social | network and handle | Use Instagram, LinkedIn, GitHub, YouTube, X, Facebook or WhatsApp |
| wifi | ssid and password unless open | security (WPA by default, WEP or nopass), hidden (boolean) |
| multi-link | links (2–10 objects with label and HTTPS url) | Online codes only |

Choose `format` of `png` (default) or `svg`, and `size` of 512, 1024 (default) or 2048. The optional `design` object accepts the following fields.

| Field | Accepted values |
| --- | --- |
| ink, paper | Six-digit hex colours with a leading #. Use a dark foreground with at least 4.5 to 1 contrast |
| pattern | Square, Rounded, Dots or Diamond |
| corner | Square, Rounded or Circle |
| margin | Integer from 4 to 10 modules |
| level | Error correction M, Q (default) or H |
| logo | Inline PNG data URI up to 131,072 characters and 1,048,576 pixels. A logo forces H correction |

Image capacity depends on the content and design. Try a larger image or less text if rendering fails. Scan-test the final image before printing.

## Manage the library

| Request | Successful response |
| --- | --- |
| GET /codes?page=1 | 200 with page, items and more. Pages start at 1, newest first, ten entries per page |
| GET /codes/{id} | 200 with id, label, created, locked, paused, opens, remaining and expires |
| PATCH /codes/{id} | 204 with no body. Send label, paused or both |
| DELETE /codes/{id} | 204 with no body. Permanently disables the online code |

```sh
curl --fail "$base/codes/$id" -H "Authorization: Bearer $QR_API_KEY"
curl --fail -X PATCH "$base/codes/$id" \
  -H "Authorization: Bearer $QR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"paused":true}'
```

Use `false` to resume. The expiry clock continues while paused. A null remaining count or expiry means no limit of that kind. Only active and paused entries appear. Reading metadata consumes no scans. Create a new code to change content or access limits.

## Errors and limits

Send uncompressed UTF-8 JSON up to 160 KiB. Across all keys on an account, the service allows 120 requests per minute, including up to 30 direct image requests and 20 online creations. The wider site IP quota also applies. Failed requests can count toward quotas.

- 400, 413, 415 and 422 indicate invalid fields or JSON, oversized input, unsupported format and content or design errors respectively.
- 401 indicates a missing, invalid, expired or revoked key. 403 indicates insufficient permission or a blocked origin. 404 indicates an unavailable resource.
- For 429 or temporary 503 responses, respect `Retry-After`. For support, use the HTTP status, JSON `code` and `X-Request-Id`. Do not share your key, request body or scan link.
- Creating a code is not idempotent. If the connection drops, inspect the library and revoke any unwanted entry before creating another code.
