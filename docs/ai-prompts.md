# AI prompts and corrections

AI assistance was used during implementation, debugging, UI review and documentation. The developer reviewed the generated changes, applied them incrementally, and manually exercised the affected flows.

> This is a selected working log reconstructed from the project conversations, not a complete export of every prompt. Before submission, add any important prompts from other tools or chats that are missing. The assignment asks for prompts in order, including one that produced a wrong result.

## 1. Backend implementation and debugging

### Prompt excerpts

- “How should I proceed after checking the invoice API?”
- “Here is my invoice controller code, schema validations, Zod schemas, Prisma usage and Express routes. Help me proceed incrementally.”
- “Check the bulk invoice generation and receivables export implementation.”
- “Help me implement overdue alerts and the Admin dismissal behavior.”

### What the assistance produced

Implementation guidance and code reviews for invoice validation, role-scoped queries, lifecycle transitions, transactional history writes, bulk generation, CSV export and overdue alerts.

### What was verified or corrected

The API behavior was exercised with Admin and Account Manager users. Permission checks, duplicate-period handling, bulk result reporting and alert dismissal behavior were tested during development. Any endpoint or behavior not manually verified should remain marked as pending in the final checklist.

## 2. Frontend integration

### Prompt excerpts

- “Create the frontend pages and connect them to the backend.”
- “The search bar should be extreme left and active subscription to extreme right.”
- “What features should I check here?”
- “Nothing happening.”

### What the assistance produced

Step-by-step guidance for React pages, filters, invoice details, alerts, navigation, and UI layout changes.

### Incorrect output and correction

An initial suggestion for the invoice-list `useEffect` dependency array did not include the `search` state. The search input changed in the UI, but no new API request was triggered. After the user reported “nothing happening,” the dependency list was corrected to include `search`. The user then searched for “Demo QA Services” and verified that the list returned one matching invoice.

This is an example of why generated code was checked in the running application rather than accepted without testing.

## 3. Manual verification and UI review

### Prompt excerpts

- “Tell me the UI changes simultaneously instead.”
- “What is this next and previous at bottom?”
- “Help me first create the other required files like docs and GitHub and live link.”

### What the assistance produced

A step-by-step manual test sequence for invoice filters, sorting, editing, lifecycle transitions, notes, credit notes and overdue alerts, along with UI polish recommendations.

### What the developer checked

The developer shared screenshots from the running application and confirmed observed results. For example, status filter counts, sorting order, invoice state transitions, credit-note over-credit rejection, and overdue alert creation/dismissal were checked visually.

## 4. Accountability

AI assistance was used as a coding and review aid, not as a substitute for understanding. Before the review call, the developer should be able to explain:

- Why money columns use `Decimal(12,2)`.
- How owner and collaborator access is enforced on the server.
- Why invoice state changes create history records.
- Why a paid invoice is corrected with a credit note rather than edited.
- How due-date-scoped alert dismissal permits a later alert to reappear.
- Which suggestions were tested and which remain unverified.
