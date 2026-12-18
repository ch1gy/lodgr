# Privacy notice template

This is a template. The deployer fills in the controller and contact details and adapts the text to the law that applies to them. It is not legal advice. Ask a qualified data protection lawyer before you rely on it.

## Who runs this system

This support desk is operated by **[deployer name]**. The operator decides why and how personal data is processed.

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
| Invoices: billed-to name, role, address, PIN, email, phone, line items, amounts, dates | Bookkeeping | Plain text |
| Sessions | Keep you signed in | The server stores a SHA-256 hash of the token |
| Sign-in log lines | Security monitoring | Plain text in log files: IP address, and the email address for failed attempts |
| Sign-in events | Record of logins, logouts, and magic link use | Event type and time, linked to your account |

The database has no columns for dates of birth or payment cards.

## How long data is kept

| Data | Retention |
|---|---|
| Your account, tickets, messages, notes, and sub-clients | Kept until the desk deletes your account. Archiving starts a 30-day recovery window. After that, the account is deleted automatically only if the operator turned on `AUTO_PURGE_ARCHIVED_CLIENTS`. Otherwise the desk deletes it by hand. |
| Attachments | Deleted with the account. |
| Draft invoices | Deleted with the account. |
| Invoices that are not drafts | Kept after the account is deleted, with no link to a login account. The software has no job that deletes them. The design follows a 10-year period under Swiss Code of Obligations Art. 958f and a 5-year period under the Kenya Tax Procedures Act. The operator confirms the period that applies. |
| Sessions | Expired and revoked sessions are deleted daily. |
| Log files | Deleted by a daily job once they have not changed for 30 days. |
| Export files | Deleted after download. An hourly job deletes export files older than 24 hours. |

## Who can see your data

- You, through your own sign-in or a magic link. A magic link for one ticket shows that ticket only.
- The desk operator, who can see and manage all tickets, notes, invoices, and profiles, and can create tickets for you and export your data.
- The email server the operator configured in `SMTP_HOST`, for the emails listed below.

The software contains no analytics and no third-party scripts. The PDF worker blocks every network request while it renders a page.

## Emails

If the operator configured SMTP, the system sends email to you or to the desk when:

- a ticket is created, acknowledged, set to pending, closed, or reopened
- a message is posted on a ticket
- a magic link is created for you
- someone signs in to your account with a password

Ticket emails contain your name and the ticket title. They do not contain message text. Magic link emails contain the link. Sign-in alert emails contain the date, the time, and the IP address of the sign-in. Ask the operator which email provider they use.

## Your rights

Contact the operator at the address above.

- Access and portability: the desk can generate an export. It is a JSON file with your name, email address, creation date, your tickets with decrypted messages, and your invoices. It does not contain your address, PIN number, contact person, phone, internal notes, or attachment files.
- Correction: the desk can change your name, email address, and profile fields. You can change your own name and email address after signing in.
- Deletion: the desk can archive your account, and later delete it permanently. Permanent deletion needs an earlier export, and the system writes a final export first. Invoices that are not drafts stay, as described above.
- Objection and complaints: contact the operator. You can also contact the data protection authority in your jurisdiction.

## Changes to this notice

The operator informs you of changes that affect your rights.
