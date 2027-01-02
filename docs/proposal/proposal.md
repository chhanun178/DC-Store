# Proposal and Architecture Design

- **Team:** Team 11
- **App name:** DC Store
- **Team repository URL:** [github.com/chhanun178/DC-Store](https://github.com/chhanun178/DC-Store)
- **Report written by:** ET Anchhy
- **Date:** 2 January 2027

## 1. The problem and the users

Pet owners often message several shops to check stock and track orders. Sellers can miss requests in separate chats. DC Store gives buyers one cart and each seller a separate order list. Shared cloud storage keeps stock consistent and photos available across servers.

## 2. Features

### Minimum features (we commit to these)

| # | User story | How we will show it works in the demo |
|---|---|---|
| 1 | As a shopper, I want to check a collar’s price and stock before buying. | Compare the collar’s photo, price and stock on the product page with the seller’s listing. |
| 2 | As a buyer, I want one checkout to save time when buying from two shops. | Buy a collar and food from different shops. Check both order numbers and stock counts. |
| 3 | As a vendor, I want to update my orders so buyers know when to collect them. | The collar seller sees only their order. Mark it ready for pickup and check the buyer’s history. |

### Stretch goals (only after the minimum works)

- Send each seller an email when a new order arrives.
- Show vendors a nightly summary of completed sales and expected payouts.

## 3. Architecture

[Explore the architecture in Archboard](https://archboard.rathpisey.site/share/iwzH2gg72fix5onfgfomWQ)

![Architecture diagram](../architecture/architecture.svg)

### How a request moves through it

1. The browser sends `GET /api/v1/products/{id}` over HTTPS to `team11-alb`.
2. `team11-alb` selects a healthy server, `team11-app-a` or `team11-app-b`.
3. NestJS reads the price, stock and image URL from `team11-db` and returns them via `team11-alb`.
4. The browser shows the price and stock beside the photo from `team11-cdn`, which fetches uncached photos from `team11-uploads`.

**Event flow.** An S3 PUT under `incoming/products/` in `team11-uploads` triggers `team11-check-product-image`. It checks the extension and size, then moves the file to `products/` or `rejected/`. Only accepted copies trigger `team11-record-product-image` to save metadata in `team11-media`.

### Design decisions

| Decision | Why | What we give up |
|---|---|---|
| Two Availability Zones | A healthy server can take over during a failure. | We pay for a second instance. |
| Private, Single-AZ PostgreSQL | Checkout can update orders and stock in one transaction. Only the app servers need database access. | No standby database during an outage. |
| Check photos after upload | Vendors can continue editing while Lambda runs. | The page needs a placeholder until the photo passes. |

### If one Availability Zone fails

If `us-east-1b` fails, the load balancer routes traffic to `team11-app-a` in `us-east-1a`. If `us-east-1a` fails, `team11-app-b` can serve static pages and CloudFront can serve photos, but catalogue queries and checkout must wait for `team11-db` to recover.

## 4. AWS services

| Service | Block name(s) in the diagram | What it does in our app | Why this service (one line) |
|---|---|---|---|
| VPC | `team11-vpc`, `team11-public-a`, `team11-public-b`, `team11-private-a`, `team11-private-b` | Separates public entry from private servers. | An S3 gateway endpoint lets both servers upload without a NAT gateway. |
| Elastic Load Balancing | `team11-alb` | Accepts HTTPS in both public subnets. | Health checks route requests away from failed servers. |
| EC2 | `team11-app-a`, `team11-app-b` | Runs Nuxt and NestJS. | Supports the existing Node.js apps and persistent connections. |
| RDS for PostgreSQL | `team11-db` | Stores listings, customers, stock and orders. | Works with our Drizzle queries and manages backups. |
| S3 | `team11-uploads` | Stores incoming, accepted and rejected files. | Prefix filters separate uploads from processed files. |
| Lambda | `team11-check-product-image`, `team11-check-avatar`, `team11-record-product-image` | Checks product and profile photos and records accepted product images. | Runs on S3 events without an idle worker. |
| DynamoDB | `team11-media` | Stores one record per product image key. | Repeating a write to the same key avoids duplicate rows. |
| CloudFront | `team11-cdn` | Delivers approved product photos. | Caching reduces repeat reads from S3. |

## 5. Cost estimate

- **Shared link to the estimate:** [DC Store in AWS Pricing Calculator](https://calculator.aws/#/estimate?id=b4bcf57af0c0e821f4be3a9c5a37cbe1fbfed30d)
- **Monthly total (USD):** $71.26 for 730 hours in `us-east-1`, before tax.
- **The three most expensive items:** EC2 with storage, the load balancer and RDS.

| Item | Settings | Monthly cost (USD) |
|---|---|---:|
| EC2 and EBS | Two Linux `t3.small` instances on demand, 10 GB gp3 each | 31.97 |
| Application Load Balancer | One, processing 0.01 GB per hour | 16.49 |
| RDS PostgreSQL | One `db.t3.micro`, Single-AZ, 20 GB gp2 | 15.44 |
| Public IPv4 | Two addresses for the load balancer | 7.30 |
| S3 Standard | 2 GB, 2,000 writes and 10,000 reads | 0.06 |
| Lambda, DynamoDB and CloudFront | 2,000 calls at 128 MB for 500 ms, 0.01 GB of metadata, one free CDN plan | 0.00 |

![Pricing Calculator estimate summary](images/01-cost-estimate.png)

**$50 lab budget.** Ten four-hour sessions cost about $7.65 including monthly storage, before extra traffic, logs or backups. After each session delete the ALB to release its addresses, stop EC2 and RDS, check for restarts and remove unused volumes and snapshots.

## 6. Team and roles

| Member | Student ID | Role | Owns in the diagram | Backup for |
|---|---|---|---|---|
| Noy Chhanun | e20220192 | Infrastructure | VPC, ALB and EC2 | Backend |
| Sek Thorn | e20220341 | Backend | API, RDS, S3, Lambda, DynamoDB | Infrastructure |
| ET Anchhy | e20220608 | Frontend | Nuxt, API calls, CloudFront | Quality and documents |
| Rin Nairith | e20221557 | Quality and documents | Diagram, README, report, tests | Frontend |

## 7. Risks

| Risk | What we will do if it happens |
|---|---|
| Moving photos from Supabase could break links. | Keep old URLs until a test upload loads from S3 and a rejected file stays private. |
| The lab blocks CloudFront or a Lambda permission. | Use signed S3 links for approved files. Test Lambda with a sample event and report any missing permission. |
| Two buyers claim the last item. | Run two checkouts together. Verify one succeeds and the other rolls back. |

## 8. Plan until the next milestone

Our proposed target is a working AWS demo by 8 January 2027.

| Task | Owner | Done when | Due |
|---|---|---|---|
| Deploy servers | Noy Chhanun | Both servers pass ALB health checks. | 5 Jan |
| Test RDS and S3 | Sek Thorn | A listing loads, a JPG passes and a PDF fails. | 6 Jan |
| Connect the UI | ET Anchhy | A buyer sees a photo and orders from both shops. | 7 Jan |
| Rehearse demo | Rin Nairith | A teammate repeats all three tests from the README. | 8 Jan |

## AI note (optional)

We checked the AI-assisted event trace against `copy_object` in the handler. The second trigger uses `ObjectCreated:Copy`.

---

## Before the leader sends

- [x] The read-only Archboard link opens in a private window without signing in and shows the same version as the SVG.
- [x] The diagram was exported from the editor with **Export SVG picture** and is at `docs/architecture/architecture.svg`.
- [x] The SVG reopens in Archboard with editable blocks. The network, compute, data and event paths match our report.
- [ ] GitHub shows the diagram and cost screenshot. Explore the diagram opens in the course workspace.
- [ ] **Check the repository** on the course website shows every file as **Ready**.
- [ ] Every member has read this report and agrees with it.
- [ ] The reviewed pull request is merged. The leader will send the latest commit.
