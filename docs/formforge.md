# FormForge

Open [FormForge](http://localhost:3000/tools/formforge) with the web app, API and MongoDB running. Use the existing portfolio login and verify your email. The builder and preview work before sign-in. Choosing **Sign in to save** carries a draft through sign-in in the current tab. Confirm the draft with **Save draft** after returning.

## Build and publish

1. Choose a workshop, feedback, quiz or blank template. Every form starts with required full name and email fields. Add up to 30 more questions on up to eight pages.
2. Drag a question onto another question, or select it and use the arrows. Page boundaries stay in place. Use **Show when** to match a choice on an earlier question. A page with no visible questions is skipped, except for the contact page. Hidden answers are excluded from storage and grading.
3. Set a deadline in your local time, a response limit and a confirmation message. With duplicate prevention enabled, only one response per normalized email is accepted. Email addresses are self-reported. This does not verify identity.
4. Enable quiz mode and choose a correct answer for each graded single-choice or scale question. Each visible graded question is worth one point. At least one graded question must always be visible. For certificates, enter an issuer you represent and choose a pass percentage. Ungraded forms award completion certificates to all respondents when an issuer is set.
5. Preview, save, then publish. Share the public link, download its QR code, create an account-managed short link on the public HTTPS deployment or copy the embed snippet. Only the dedicated respondent route permits framing by HTTPS sites. Admin and editor pages remain protected.
6. Pause to edit. Existing responses lock the questions, title and grading information. Duplicate the form for a new edition. The copy starts without a banner, event, notifications, responses, collaborators or API token.

Event organizers can open **Create feedback form** from an open or paused EventForge event. An owner can also select an event in the builder. The public form links to EventForge for registration. Completing a form does not create a ticket or check anyone in.

## Free plan and data

- Each verified account can own 20 forms and add ten verified collaborators per form. Viewers can read responses, download attachments and export reports. Editors can also edit paused forms. Owners control publishing, integrations, permissions, tokens and deletion.
- Each form accepts up to 100 responses within 10,000,000 bytes of serialized response data, including base64 attachments. One PDF, PNG or JPEG up to 384 KiB is supported per response. Files stay in the form’s MongoDB record. File type checks are not malware scanning. Open only trusted attachments.
- Banners use the existing Cloudinary artwork configuration when available and local image data otherwise. Respondent uploads do not use public Cloudinary URLs.
- **Responses** refreshes every ten seconds while open. Choice charts use all responses. Search filters the roster and downloads. Excel and CSV contain answers, PDF summarizes the roster. Attachments are downloaded individually.
- Issued certificates have individual Certificate Studio verification links. Removing a response, its form or the owner account invalidates the associated verification records. Deletion cannot retrieve copies already downloaded.

## Integrations

Use **Team & API** to generate a read-only bearer token for one form. Save it on a trusted server. Rotating or revoking a token invalidates the previous value. The API stores a digest. Send credentials only over HTTPS.

```sh
curl --fail --header "Authorization: Bearer $FORM_TOKEN" \
  "$APP_ORIGIN/api/forms/v1/$FORM_ID/responses"
```

The JSON response contains `version`, `bytes`, `fields` (question IDs and labels) and `rows`. Each row includes its ID, submission time in UTC, respondent name, email, answers keyed by question ID, score, total and an optional certificate ID. File bytes are excluded. The endpoint allows 30 reads per minute per IP.

Owner notification email uses the existing Mailtrap settings. For webhooks configure these variables on the API server, restart it and enable the option in the form’s collection settings.

| Variable | Purpose |
| --- | --- |
| `FORMFORGE_WEBHOOK_OWNER` | Exact verified account email authorized to enable delivery |
| `FORMFORGE_WEBHOOK_URL` | Trusted HTTPS POST receiver, with redirects disabled |
| `FORMFORGE_WEBHOOK_SECRET` | High-entropy shared secret held by the server and receiver |

The receiver gets a JSON body with `event` set to `form.submitted`, `form` and `response` IDs, and `at` in UTC. Verify the hex HMAC-SHA256 of the raw body against `X-FormForge-Signature` using a constant-time comparison. Deduplicate by response ID. Notifications are best effort after the database commit. Reconcile missed events through the read API. No public respondent addresses are used as mail destinations.
