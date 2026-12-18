# Incident response plan template

> **Disclaimer:** This document reflects Lodgr's best-effort implementation of data
> privacy principles inspired by the Swiss Federal Act on Data Protection (FADP / nDSG,
> in force 1 September 2023) and the Kenya Data Protection Act 2019. It does not
> constitute formal legal compliance certification. Consult a qualified data protection
> lawyer for formal compliance assessment. Deployers are responsible for adapting this
> plan to their own jurisdiction and filling in the contacts below.

This is a template. It is not legal advice. The deployer confirms with a qualified data protection lawyer which notification duties and deadlines apply.

## Who owns this

The deployer is the **data controller** and owns all breach response obligations. The software writes logs and records some events. The deployer acts on them.

Incident response contact: **[name and email]**

Supervisory authority contact: see the jurisdiction guidance below.

## What to assess

A personal data breach is any event that leads to the accidental or unlawful destruction, loss, alteration, unauthorised disclosure of, or access to personal data.

Examples that require assessment:

| Event | Likely reportable? | What is exposed |
|---|---|---|
| Unauthorised login to the desk account | Yes. Assess scope of access | Everything the desk can read, including decrypted messages and notes |
| Database file copied or exfiltrated | Yes. All client data affected | Plain text fields: user names, ticket titles and descriptions, invoice fields, desk profile. Encrypted fields stay unreadable without `ENCRYPTION_PASSPHRASE` and `ENCRYPTION_SALT` |
| Server compromise (OS level), or the `.env` file and the database both copied | Yes. Full data exposure | All of the above, and the encrypted fields can be decrypted |
| Export file not deleted, accessed by unintended party | Yes. Decrypted plaintext | Decrypted message bodies, the client name and email, tickets, and invoices |
| `uploads/` copied | Yes. All attachments affected | All attachments, stored as plain files |
| A client's magic link URL leaked (for example through an email provider) | Possibly. Assess actual use | The ticket the link is for, and that client's invoices, until the token expires. The default lifetime of the link and of the token it yields is 24 hours each |
| Refresh token replay detected (all sessions wiped by the system) | Possibly. Assess if data was accessed | The server deletes all sessions of that user and logs a warning |
| Log files accessed by unauthorised party | Possibly. Contains IPs and event metadata | IP addresses, the desk email at startup, email addresses of failed sign-ins and of sign-ins to locked or archived accounts, user ids, and event messages |
| Accidental deletion or loss of data | Internal. Assess impact on data subject rights | The app's permanent delete needs an earlier export. Deleting the database file or losing the disk does not |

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
- The risk to the affected people, for example identity theft, harassment, or professional harm.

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

If the breach is likely to result in a high risk to the rights and freedoms of the affected individuals (for example identity theft, physical harm, or significant financial impact), notify each affected client directly. Include:

- What happened.
- What data was involved.
- Steps they should take, for example to watch for phishing or change passwords on other services.
- What you are doing about it.
- Whom to contact with questions.

### 5. Report to the supervisory authority

See the jurisdiction guidance below.

## Jurisdiction guidance

Legal references last checked 2026-12-19. Confirm before relying on them.

Deadlines and thresholds differ by jurisdiction. Ask your lawyer before the clock matters, not after.

### Switzerland

Supervisory authority: Federal Data Protection and Information Commissioner (FDPIC / EDÖB), https://www.edoeb.admin.ch.

Notification requirement: Art. 24(1) of the revised FADP requires you to notify the FDPIC as quickly as possible when a breach is likely to lead to a high risk to the personality or fundamental rights of the data subject. The Act sets no fixed number of hours.

### Kenya

Supervisory authority: Office of the Data Protection Commissioner (ODPC), https://odpc.go.ke.

Notification requirement: section 43 of the Data Protection Act 2019 requires you to notify the Data Commissioner without delay and within 72 hours of becoming aware of a breach, where there is a real risk of harm to the data subject. If you notify later than 72 hours, you give reasons for the delay. You tell the data subject in writing within a reasonably practical period.

### European Union and EEA

Supervisory authority: the national data protection authority of your member state, for example the CNIL for France or the BfDI for Germany.

Notification requirement: 72 hours from awareness under GDPR Art. 33.

### United Kingdom

The United Kingdom has its own regime and its own regulator, the Information Commissioner's Office (ICO). It is not covered by the EU section above. Check the current UK rules.

### Other jurisdictions

Consult local data protection law. When in doubt, notification is almost always the safer choice.

## After the incident

- Find the root cause.
- Update this plan.
- Make the technical or process change that prevents a repeat.
