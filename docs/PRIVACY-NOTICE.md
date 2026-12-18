# Privacy notice template

> **Disclaimer:** This document reflects Lodgr's best-effort implementation of data
> privacy principles inspired by the Swiss Federal Act on Data Protection (FADP / nDSG,
> in force 1 September 2023) and the Kenya Data Protection Act 2019. It does not
> constitute formal legal compliance certification. Consult a qualified data protection
> lawyer for formal compliance assessment. Deployers are responsible for adapting this
> notice to their own jurisdiction and filling in the contact details below.

This is a template. It is not legal advice. The operator confirms the text with a qualified data protection lawyer before relying on it.

Legal references last checked 2026-12-19. Confirm before relying on them.

## Who runs this system

This support desk is operated by **[deployer name]**. The operator is the data controller for all personal data processed by Lodgr and decides why and how it is processed.

Contact for questions and requests about your data: **[contact email or address]**.

## What the system stores about you

| Data | Purpose | Stored as |
|---|---|---|
| Name | Address you and identify your account | Plain text |
| Email address | Sign in, notifications, access links | Encrypted, plus an Argon2id hash for lookups |
| Account creation date | Administrative record | Plain text |
| Address, PIN number, contact person, phone | Prepare and address invoices | Encrypted |
| Tickets: title, description, status, priority, category, dates | Handle your requests | Plain text |
| Messages on a ticket | Your conversation with the desk | Encrypted |
| Internal notes the desk writes on your tickets | Desk work, never shown to you | Encrypted |
| File attachments | Documents sent with a ticket | Plain files on the server |
| Invoices: billed-to name, role, address, PIN, email, phone, line items, amounts, dates | Statutory bookkeeping records required by applicable law | Plain text |
| Sessions | Keep you signed in | The server stores a SHA-256 hash of the token |
| Sign-in log lines | Security monitoring | Plain text in log files: IP address, and the email address for failed attempts, including attempts on locked or archived accounts |
| Sign-in events | Record of logins, logouts, and magic link use | Event type and time, linked to your account |

The database has no columns for dates of birth or payment cards.

## How long data is kept

| Data | Retention |
|---|---|
| Your account, tickets, messages, notes, and sub-clients | Kept until the desk deletes your account. Archiving starts a 30-day recovery window. After that, the account is deleted automatically only if the operator turned on `AUTO_PURGE_ARCHIVED_CLIENTS`. Otherwise the desk deletes it by hand. |
| Attachments | Deleted with the account. |
| Draft invoices | Deleted with the account. |
| Invoices that are not drafts | Kept after the account is deleted, with no link to a login account. The software has no job that deletes them. They are kept for the statutory bookkeeping period: 10 years (Swiss Code of Obligations, Art. 958f) or 5 years (Kenya Tax Procedures Act), on the legal basis of statutory record-keeping obligations. The operator confirms the period that applies. |
| Sessions | Expired and revoked sessions are deleted daily. |
| Log files | Deleted by a daily job once they have not changed for 30 days. |
| Export files | Deleted after download. An hourly job deletes export files older than 24 hours. |

## Who can see your data

- You, through your own sign-in or a magic link. A magic link for one ticket gives a limited session, scoped for tickets: the ticket routes accept only that ticket. Today the same session can also list and open your invoices and download their PDFs.
- The desk operator, who can see and manage all tickets, notes, invoices, and profiles, and can create tickets for you and export your data.
- The email server the operator configured in `SMTP_HOST`, for the emails listed below.

The software contains no analytics and no third-party scripts. The PDF worker blocks every network request while it renders a page.

## Emails

If the operator configured SMTP, the system sends email to you or to the desk when:

- a ticket is created, acknowledged, set to pending, closed, or reopened
- a message is posted on a ticket
- a magic link is created for you
- someone signs in to your account with a password

Ticket emails contain your name and the ticket title. They do not contain message text. Magic link emails contain the link. Sign-in alert emails contain the date, the time, and the IP address of the sign-in. They are sent through the email provider the operator configured. If that provider processes data outside Switzerland or the EU, this is a cross-border transfer. Ask the operator which provider they use if this matters to you.

## Your rights

You have the following rights regarding your personal data. To exercise any of them, contact the operator at the address above.

- Access: the desk can generate an export, a JSON file. It holds your name, email address, creation date, your tickets with decrypted messages, and your invoices. It does not contain your address, PIN number, contact person, phone, internal notes, or attachment files.
- Rectification: if your name or email address is incorrect, you may ask the desk to correct it. The desk can change your name, email address, and profile fields. You can change your own name and email address after signing in.
- Erasure: you may ask for your account and all associated data to be permanently deleted. The desk archives the account, which starts a 30-day recovery window, and later deletes it permanently. Permanent deletion needs an earlier export, and the system writes a final export first. Invoices that are not drafts stay for the statutory bookkeeping period described in the retention table, even after account deletion. This is a legal obligation, not discretion. Draft invoices are deleted with your account.
- Portability: you may ask for a machine-readable export of your data. It is the same JSON export described under Access.
- Objection: if you have concerns about how your data is processed, contact the operator. If you are not satisfied with the response, you may contact the relevant data protection supervisory authority in your jurisdiction.

## Changes to this notice

If this notice changes in a way that materially affects your rights, the operator will inform you. The current version is available from the operator on request.
