# Case heuristics (cases seat)

For the cases seat only. Each row says, for one kind of change the diff makes, in which states a case shows it. A case exists only for a behaviour the diff adds or changes, and its `Behaviour:` line names it. A row may sharpen a case (the state its screenshots frame) or replace it with a sharper one, never add one. A case shows; it judges nothing.

| The diff changes | Show it | For example |
|---|---|---|
| A form | each changed field empty, at its limit, with an invalid value, with very long text, with accents and special characters; the message a refused value shows; the value entered, read back where the app shows it again (a list, an export, an email) | the invoice form with a 200-character customer reference, read back in the invoices list |
| A list or a table | empty, one row, many rows; a search with no result; the last page | the orders list with no order, then with one |
| Roles and rights | each role the change concerns, signed in as that role: what it sees; a role not allowed: no button, and the page it gets at the direct URL | an accountant sees Refund on an invoice; a sales rep does not |
| A shared component | the other screens that use it, as screenshots of the same case; its loading, error and empty states | the totals panel on the invoice page and on the order page |
| Layout | mobile (375 px); long text and translations that overflow | the order summary at 375 px with a long product name |
