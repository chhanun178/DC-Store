# Lambda Plan

- **Team:** Team 11
- **Project name:** DC Store
- **Team repository URL:** https://github.com/chhanun178/DC-Store.git
- **Lab session date:** 2026-12-15
- **Members present:** Noy Chhanun, Sek Thorn, Et Ancchy, Rin Nairith
- **Report written by:** Noy Chhanun

---

## 1. Our app and where Lambda fits

**DC Store** is a multi-vendor online marketplace and services platform where vendors manage product and service listings, orders, and payouts, while customers browse the catalog, save favorites, manage pet profiles, and place orders. Tasks where the user should not wait on the web server—such as validating uploaded product images, recording media metadata, checking uploaded customer/pet avatars, and sending asynchronous order notifications or daily sales summaries—fit AWS Lambda well because they run automatically in the background in response to events.

![DC Store AWS architecture and where Lambda fits](./images/00-dc-store-lambda-architecture.png)

## 2. Event inventory

| #   | When \_\_\_ happens (the event)                   | Event source (service and event type)                                                 | Function name                 | Then \_\_\_ (what the function does)                                                                                                                                                          | Result goes to                                                         | Now / Later |
| --- | ------------------------------------------------- | ------------------------------------------------------------------------------------- | ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ----------- |
| 1   | A vendor uploads a product or service image       | S3 `team11-uploads-<Account ID>`, `ObjectCreated:Put` with prefix `incoming/products/` | `team11-check-product-image`  | Checks file type (`.jpg`, `.jpeg`, `.png`, `.webp`) and size (≤ 5 MB), moves valid files to `products/` and invalid ones to `rejected/`, deletes from `incoming/products/`, and logs one line | `products/` or `rejected/` in the same S3 bucket, plus CloudWatch Logs | Now         |
| 2   | A validated product image is saved in `products/` | S3 `team11-uploads-<Account ID>`, `ObjectCreated:Put` with prefix `products/`         | `team11-record-product-image` | Saves the image object key, file size, and upload timestamp using the object key as the fixed primary key                                                                                     | `team11-media` DynamoDB table                                          | Now         |
| 3   | A customer uploads a profile photo or pet photo   | S3 `team11-uploads-<Account ID>`, `ObjectCreated:Put` with prefix `incoming/avatars/` | `team11-check-avatar`         | Checks file type (`.jpg`, `.jpeg`, `.png`, `.webp`) and size (≤ 2 MB), moves valid photos to `avatars/` and invalid ones to `rejected/`, and deletes from `incoming/avatars/`                 | `avatars/` or `rejected/` in the same S3 bucket, plus CloudWatch Logs  | Now         |
| 4   | A customer completes an order checkout            | API / SQS `OrderCreated` event                                                        | `team11-notify-vendor`        | Sends an order summary notification to the vendor                                                                                                                                             | Vendor notification inbox / email                                      | Later       |
| 5   | Every night at 00:00 UTC                          | EventBridge scheduled rule (`cron(0 0 * * ? *)`)                                      | `team11-summarize-daily-sales` | Aggregates completed orders from the day into per-vendor payout totals                                                                                                                        | `team11-payout-summaries` DynamoDB table                               | Later       |

## 3. The first function we will build

| Item                              | Our answer                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Function name                     | `team11-check-product-image`                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| User story it serves              | "As a vendor, I want to upload a photo for my product or service listing so that customers can preview it in the marketplace."                                                                                                                                                                                                                                                                                                                                                 |
| Trigger                           | Bucket: `team11-uploads-<Account ID>` · Event type: `PUT` (`ObjectCreated:Put`) · Prefix filter: `incoming/products/` · Suffix filter: None (the function checks allowed extensions itself so invalid files are routed to `rejected/`)                                                                                                                                                                                                                                         |
| What it reads from the event      | Bucket name (`record['s3']['bucket']['name']`) and URL-decoded object key (`record['s3']['object']['key']`) from `event['Records']`                                                                                                                                                                                                                                                                                                                                            |
| What it does, step by step        | 1. Verify the key starts with `incoming/products/`. 2. Call `head_object` to get `ContentLength` (if missing, log `already handled` and skip so duplicate deliveries are harmless). 3. Check that the filename ends with `.jpg`, `.jpeg`, `.png`, or `.webp` and size is between 1 byte and 5 MB. 4. Copy the object to `products/<filename>` if valid, or `rejected/<filename>` if invalid. 5. Delete the original object from `incoming/products/`. 6. Log one summary line. |
| What it writes, and where         | Copies the file to `products/<filename>` or `rejected/<filename>` in `team11-uploads-<Account ID>`, deletes `incoming/products/<filename>`, and writes one log line to CloudWatch Logs                                                                                                                                                                                                                                                                                         |
| Runtime                           | Python 3.12                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Execution role                    | `LabRole`                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Memory and timeout                | 128 MB, 10 seconds (a `head_object`, `copy_object`, and `delete_object` call finish in well under 1 second)                                                                                                                                                                                                                                                                                                                                                                    |
| What it writes to CloudWatch Logs | `accepted incoming/products/collar.jpg (52310 bytes) -> products/collar.jpg` (or `rejected ... -> rejected/...`)                                                                                                                                                                                                                                                                                                                                                               |
| What happens if it fails          | Lambda retries failed asynchronous S3-triggered invocations; if the object has not been moved yet it stays in `incoming/products/` until a retry succeeds, and if it was already moved, `head_object` skips it cleanly                                                                                                                                                                                                                                                         |

### Loop check

- Does it write into the bucket that triggers it? **Yes**
- If yes, what stops its own output from starting it again? The S3 trigger has a **prefix filter** set to `incoming/products/`, whereas the function only writes outputs to `products/` and `rejected/`. Because neither output prefix matches `incoming/products/`, the function's output never triggers it again.

## 4. Event flow

![Event flow for the first function](./images/01-event-flow.png)

## 5. Test plan

| #   | What we do                                                                | What we expect to see                                                                                                                                                             |
| --- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Upload `collar.jpg` (under 5 MB) to `incoming/products/`                  | `collar.jpg` is moved to `products/collar.jpg`, removed from `incoming/products/`, and CloudWatch Logs shows `accepted incoming/products/collar.jpg (...) -> products/collar.jpg` |
| 2   | Upload `notes.pdf` or an oversized image (> 5 MB) to `incoming/products/` | The file is moved to `rejected/`, removed from `incoming/products/`, and CloudWatch Logs shows `rejected incoming/products/... -> rejected/...`                                   |
| 3   | Upload `photo.jpg` to `other-folder/` (outside `incoming/products/`)      | The S3 prefix filter ignores it, so `team11-check-product-image` does not run                                                                                                     |

## 6. Evidence (if you built a prototype today)

No AWS console prototype was deployed yet; the function code is prepared in [`lambda/team11-check-product-image/lambda_function.py`](../../lambda/team11-check-product-image/lambda_function.py) and ready to deploy and test in the lab.

## 7. Who did what

| Member      | Part of the work                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Noy Chhanun | <ul><li>Designed the Vendor UI and built the Vendor Portal (Dashboard, Products/Inventory Catalog with image uploads, Sales, Orders, Analytics, Messages, Payouts, Settings)</li><li>Built the Customer & Vendor Sign-In pages and Nest.js backend foundation for accounts and products</li><li>Designed `team11-check-product-image`, wrote the Python handler, created the event flow diagram, and compiled the Lambda Plan report</li></ul>     |
| Sek Thorn   | <ul><li>Implemented frontend & backend security</li><li>Redesigned Sign-In/Register to be unscrollable (customer-only registration, developer-managed vendor accounts, removed Vendor Partner tab and Demo)</li><li>Built the web Messages feature (frontend & backend), updated app entry logic to homepage-first guest browsing, and cleaned static data from Cart</li><li>Reviewed the Lambda event inventory and loop-check security</li></ul> |
| Et Ancchy   | <ul><li>Built the Customer Homepage (frontend & backend)</li><li>Built the Product Details page (frontend & backend)</li><li>Built the Customer Profile page (full-stack, including profile and pet photo uploads)</li><li>Contributed customer photo upload event requirements (`team11-check-avatar`) and test cases</li></ul>                                                                                                                   |
| Rin Nairith | <ul><li>Built the Cart & Favorites pages (static UI and full backend)</li><li>Applied smooth reveal animations (`modern-web-guidance`) and Tailwind CSS styling across the application</li><li>Contributed order/sales event ideas (`team11-notify-vendor`, `team11-summarize-daily-sales`) and reviewed the report</li></ul>                                                                                                                      |

## 8. Questions

1. **Why is the work of your first function better done by a Lambda function than by the code on your EC2 web server?**
   Validating and sorting uploaded product images happens after the file reaches S3, so the vendor does not need to wait on an HTTP request while the server inspects and moves files. Running this in Lambda keeps the EC2/Nuxt web server focused on serving marketplace and vendor pages, scales automatically if many vendors upload images at once, and incurs no idle compute cost when no uploads are happening.

2. **Choose one event from your table that would not suit Lambda, or that you marked Later. Why not, or what is missing?**
   Live customer-vendor chat (`/chat` and `/messages`) and synchronous marketplace page/API requests are not suited to Lambda because users expect immediate responses and persistent WebSocket connections. Similarly, `team11-notify-vendor` and `team11-summarize-daily-sales` are marked **Later** because they depend on API/SQS order events and EventBridge scheduled rules rather than the S3 `PUT` triggers covered so far.

3. **Fifty users upload a file in the same minute. What does Lambda do, and what would your EC2 web server have to do to handle the same work itself?**
   Lambda automatically scales out by running many isolated copies of `team11-check-product-image` concurrently—one per upload event—without manual intervention. An EC2 web server handling all 50 uploads itself would need an internal background job queue, worker threads or processes, and enough provisioned CPU/memory to absorb the burst without slowing down page requests for other shoppers.

---

## Before the leader sends

- [x] Every name follows the naming rules above.
- [x] The event inventory has at least four rows from at least two user stories.
- [x] Section 3 is complete, including the loop check.
- [ ] Every picture shows in the Workspace tab of the course website.
- [ ] The pull request is merged into `main`.
- [ ] The Lab 6 resources are deleted, and any prototype function and bucket are either deleted or named by the rules above.
