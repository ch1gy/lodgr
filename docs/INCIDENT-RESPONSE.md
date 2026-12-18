# Incident response plan template

This is a template. The deployer fills in the contacts and adapts the text to the law that applies to them. It is not legal advice. Ask a qualified data protection lawyer which notification duties and deadlines apply.

## Who owns this

The deployer owns breach response. The software writes logs and records some events. The deployer acts on them.

Incident response contact: **[name and email]**

## What to assess

A personal data breach is an event that destroys, loses, alters, discloses, or gives access to personal data without authorization.

| Event | What is exposed |
|---|---|
| Someone signs in to the desk account | Everything the desk can read, including decrypted messages and notes |
| The database file is copied | Plain text fields: user names, ticket titles and descriptions, invoice fields, desk profile. Encrypted fields stay unreadable without `ENCRYPTION_PASSPHRASE` and `ENCRYPTION_SALT` |
| The `.env` file and the database are both copied | All of the above, and the encrypted fields can be decrypted |
| An export file is read | Decrypted message bodies, the client name and email, tickets, and invoices |
| `uploads/` is copied | All attachments, stored as plain files |
| A magic link leaks | The data that link reaches, until it expires. The default lifetime of the link and of the token it yields is 24 hours each |
| A log file is read | IP addresses, email addresses of failed sign-ins, user ids, and event messages |
| A refresh token is replayed | The server deletes all sessions of that user and logs a warning |

## Response steps

### 1. Contain

- Delete a client's sessions and revoke its magic-link tokens with `DELETE /admin/clients/:id/sessions`.
- Change the desk password. The server then deletes all sessions of the desk account.
- Replace `JWT_SECRET` in `.env` and restart. Access tokens signed with the old secret stop validating. Refresh sessions stay in the database, so also change the desk password and delete client sessions.
- Replace `ENCRYPTION_PASSPHRASE` or `ENCRYPTION_SALT` only if you accept that every encrypted field becomes unreadable. The server cannot decrypt existing values with a different key.
- Take the server offline if the scope is unknown.

### 2. Assess

- Which data was affected: accounts, tickets, messages, notes, attachments, exports, logs.
- How many people are affected.
- Whether the data was encrypted. See the table above for which fields are plain text.
- How it happened, and whether it is still happening.

Where to look:

- Log files in the `logs/` folder of the data directory. They contain failed sign-ins with email and IP address, successful sign-ins with user id and IP address, and the lines "client export executed" and "client hard-deleted" with the desk user id and client id.
- The warning "refresh token reuse detected — all sessions revoked".
- Failed sign-in lines and the lines about locked accounts.
- The `auth_events` table, which holds event type and time for sign-ins, sign-outs, and magic link use.

### 3. Document

Record:

- when you found the breach and when it probably began
- how you found it
- what data, and about how many records and people
- what you did and when
- whether the data was encrypted

Keep this record even if you do not notify anyone.

### 4. Notify affected clients

If the breach is likely to harm the people affected, tell each of them directly. Say what happened, what data was involved, what they should do, what you are doing, and whom to contact.

### 5. Notify the authority

Deadlines and thresholds differ by jurisdiction. Ask your lawyer before the clock matters, not after.

| Jurisdiction | Authority | Website |
|---|---|---|
| Switzerland | Federal Data Protection and Information Commissioner | https://www.edoeb.admin.ch |
| Kenya | Office of the Data Protection Commissioner | https://odpc.go.ke |
| Elsewhere | The data protection authority of your jurisdiction | |

## After the incident

- Find the root cause.
- Update this plan.
- Make the technical or process change that prevents a repeat.
