# Karne

[Français](README.fr.md)

Quotes and invoices for Mauritian tradespeople, on a phone, with no account and no connection. A quote takes a couple of minutes, goes out as a PDF, then turns into an invoice when the client says yes.

**[Try the demo](https://karne.guillaumejuste.com)**

![Home, a quote being written, and the quote turning into an invoice, on a phone](docs/portfolio/telephones.png)

> **Demo.** "Atelier Zetwal", its clients, its prices and all its numbers are made up. A banner and the word "DEMONSTRATION" on every document say so.

## What it does

- **Quotes**: clients, saved services, discount, deposit, live document beside the form. Sending gives a final number.
- **Invoices**: made from an accepted quote with nothing typed again, or directly. An issued invoice can no longer be changed or deleted.
- **Payments and credit notes**: partial payments, refunds, and credit notes that follow the invoice's discount and VAT to the cent.
- **PDF**: A4, in English or French, with selectable text, over several pages if needed. Shared from the phone's menu, or downloaded.
- **Home**: what you are owed, what is overdue, which quotes have no answer yet.
- **Backup**: to a folder after every change where the browser allows it, or as a file, with an optional password.

The interface is in English by default, with French one tap away.

**Deliberately left out:** online payment, accounts, sync between devices, bookkeeping, stock, several currencies, automatic reminders, electronic signature, and sending anything to the MRA.

## Everything stays with the user

There is no server, no remote database and no analytics. A security policy blocks requests to any other site, and a test checks it, PDF engine included.

That choice has a cost, and the app says so: devices do not sync, two devices can create two invoices with the same number, and clearing the browser erases whatever was not backed up. On iPhone, Karne asks to be added to the home screen first, because Safari can erase the data of a site that has not been opened for a while.

## Rules the code keeps

- Amounts are whole cents, never decimals. One function does all the rounding.
- A number is given only when a document is issued, in the same transaction as the document. Two open tabs cannot create a duplicate or a gap.
- An issued document keeps a copy of the business, the client, the prices and the VAT rate of that day.
- A business that is not registered for VAT never sees VAT on its documents.
- "Backed up" appears only after the file has been read back and checked.
- Bank card numbers in their usual forms are refused everywhere.

## Not a compliance claim

Karne helps prepare documents. It does not guarantee that they meet Mauritian law, and it is not an e-invoicing system registered with the MRA. The rules it follows, their official sources and what could not be confirmed are listed in the [design document](docs/conception.md#3-règles-mauriciennes-appliquées) (in French). Check with an accountant before relying on it.

## Run it

Node 22 or later.

```bash
npm install
npm run dev        # http://localhost:5190
```

```bash
npm test             # rules, storage, backup and PDF
npm run test:chrome  # full journeys in Google Chrome, which must be installed
npm run build        # static site in dist/, for any host, in a subfolder too
```

The browser ties the data to the site's address. Choose the final address before entering real clients.

## How it is built

React, TypeScript, Vite, Tailwind and IndexedDB, with [@react-pdf/renderer](https://react-pdf.org) for the PDF.

| Folder | Role |
| --- | --- |
| `src/domaine` | Amounts, numbers, statuses, dates and backup format, as pure functions |
| `src/donnees` | IndexedDB, encryption (Web Crypto), backup folder and files |
| `src/documents`, `src/pdf` | One description of the document, drawn on screen and as a PDF |
| `src/ecrans` | Screens |
| `src/hors-ligne` | Installation, offline use and updates |

398 automated tests and 72 journeys in Chrome. Lighthouse on a phone, measured locally on 29 December 2026: 99 to 100 for performance and 100 for accessibility on the welcome screen (first visit), the home screen and an invoice (second visit).

Not tried yet: a real phone (sharing, on-screen keyboard, installation), Safari and Firefox.

The code and its documentation are written in French.

## Licence

[MIT](LICENSE). The Work Sans typeface is under the [SIL Open Font License](src/polices/WorkSans-OFL.txt).
