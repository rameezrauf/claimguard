# ClaimGuard

**An AI agent that helps small Etsy sellers answer buyer Help requests on time, fairly, and without losing Purchase Protection.**

DS 5320 · P4 Agentic AI for the Workplace · Group 5 · University of Virginia
Eden Mulugeta, Jeffrey Zhang, Jia Park, Kieran Perdue, Rameez Rauf, Tara Ghose

> Class prototype. All orders, buyers and messages are made up, and nothing is sent to Etsy. ClaimGuard is not affiliated with Etsy.

**Demo video:** [add link here]
**Download the Mac app (Apple Silicon):** see [Releases](../../releases)

![Agent recommendation](docs/screenshots/agent-recommendation.png)

---

## The problem

When an Etsy buyer has a problem, they send the shop a **Help request**. The seller has **48 hours** to respond. After that, the buyer can open a case. Etsy's **Purchase Protection** will refund the buyer and let the seller keep their earnings on orders up to $250, but only if the seller met every condition:

- replied to the Help request within 48 hours
- shipped within the listed processing time
- used valid tracking or an Etsy shipping label
- showed an estimated delivery date on the listing
- sold an item that matches the listing photos and description

In a one-person shop, the owner is also the support team. Help requests get answered late, evidence gets hunted down by hand, and refunds that Etsy would have covered come out of the seller's pocket.

## What ClaimGuard does

| The agent does on its own | The seller keeps |
|---|---|
| Reads the case: order, listing, buyer message, buyer photo, shop policy | Approving every reply before it goes out |
| Runs Etsy's rules in code and says whether the order is protected | The final decision: resolve, refund, ask for info, or let protection cover it |
| Asks Claude for a recommendation, with reasons, evidence and confidence | Editing the draft |
| Drafts a reply to the buyer in the shop's tone | Overriding the agent, with a required reason that is logged |
| Checks every number in the draft against the case facts | Setting how much the agent can do alone (review threshold, auto-send) |

The boundary between seller and agent can move: a **review threshold** forces review below a chosen confidence, and an **auto-send** switch lets the agent send low-risk replies (confidence 90% or higher, protected order, no flags) on its own.

## Features

- **Case builder** with four sample cases (wrong engraving, "never arrived", hand-dyed color mismatch, damaged order over $250) or your own custom case
- **Rule checks in code**: 48-hour reply window, processing time, tracking or Etsy label, estimated delivery date, item matches listing, one covered damage case per year, $250 coverage limit, and when the buyer can first open a case
- **Purchase Protection verdict**: protected, partly protected (over $250), or not protected, with the reasons
- **Live Claude recommendation** with action, confidence, reasoning, evidence and an editable draft
- **Buyer photo reading**: upload a photo (cracked item, wrong engraving) and Claude uses what it can see
- **Number check**: flags any figure in the draft that isn't in the case facts
- **Model picker and comparison**: run the same case on Claude Haiku 5.5, Sonnet 5.5 and Opus 5.5 and compare action, confidence, time, real token counts and cost
- **Fairness test**: rewrites the buyer's message in four styles (formal, casual, non-native English, angry) and checks whether the recommendation changes
- **Decision log**: every approval, auto-send, override reason, comparison and fairness result
- **Show the exact prompt** sent to Claude, for transparency

| Model comparison | Fairness test |
|---|---|
| ![Model comparison](docs/screenshots/model-comparison.png) | ![Fairness test](docs/screenshots/fairness-test.png) |

| Override and decision log | API key setup |
|---|---|
| ![Decision log](docs/screenshots/decision-log.png) | ![API key setup](docs/screenshots/key-setup.png) |

*Screenshots were captured from a test run. Times, confidence and token counts in your own runs will differ.*

## Run it

### Option 1: download the app (Apple Silicon Mac)

1. Download `ClaimGuard-mac-M1.zip` from [Releases](../../releases), unzip it, and drag **ClaimGuard** into Applications.
2. Open it. The app isn't signed with an Apple developer account, so macOS blocks the first launch. Go to **System Settings → Privacy & Security** and click **Open Anyway**. If that doesn't appear, run:
   ```bash
   xattr -dr com.apple.quarantine /Applications/ClaimGuard.app
   ```
3. Paste your Anthropic API key when asked (see below).

### Option 2: run from source (any Mac)

Requires [Node.js](https://nodejs.org) 20 or newer.

```bash
git clone <this repo's URL>
cd claimguard
npm install
npm start
```

To build your own app bundle:

```bash
npm run package:mac         # Apple Silicon (M1 to M4)
npm run package:mac-intel   # Intel Macs
```

The app appears in `dist/`. If macOS says a locally built app is damaged, sign it ad hoc:

```bash
codesign --force --deep --sign - dist/ClaimGuard-darwin-arm64/ClaimGuard.app
```

### Option 3: browser version (no install)

Open `web/index.html` in any browser. Paste an API key in the top bar for live runs; without one, the sample cases use saved Claude responses. This version has no model comparison or photo upload.

### API key

ClaimGuard calls the [Claude API](https://platform.claude.com/docs/en/api/overview) with your own Anthropic API key (create one in the Anthropic Console under API keys).

- The key is entered once in the app and stored **encrypted in the macOS Keychain** (Electron `safeStorage`). It is never written to disk in plain text and never appears in this repo.
- Calls to Anthropic are made from the app's main process, so the key never reaches the interface code.
- Use **API key** in the top bar to replace or remove it.
- Without a key, the sample cases still work using saved Claude responses.

## How it works

```mermaid
flowchart LR
    A[Help request<br/>case builder] --> B[Rule engine<br/>Etsy policy, in code]
    B --> C[Claude API<br/>Haiku / Sonnet / Opus]
    C --> D[Number check<br/>draft vs case facts]
    D --> E{Seller review}
    E -->|approve or edit| F[Reply copied to Etsy Messages]
    E -->|override + reason| G[Decision log<br/>becomes new rule or test case]
    B -. protection verdict .-> E
```

1. **Rules first.** Deterministic checks decide everything the rules can decide, including the Purchase Protection verdict. Claude never overrules them.
2. **Claude for judgment.** Claude gets the rule results, the case facts and the shop policy, and returns structured JSON: issue, action, confidence, reasoning, evidence and a draft reply.
3. **Number check.** Every number in the draft must appear in the case facts, or the draft is flagged for review.
4. **Seller decides.** Below the review threshold, or with any flag, approval is locked until the seller edits the draft or confirms they checked it.

More detail: [docs/architecture.md](docs/architecture.md) · [docs/prompt-design.md](docs/prompt-design.md) · [docs/testing.md](docs/testing.md)

### What is real and what is simulated

| Real | Simulated |
|---|---|
| Live Claude API calls (Haiku, Sonnet, Opus) | Etsy orders, listings and buyer messages (sample and custom cases) |
| Buyer photo reading | Sending the reply to Etsy (the seller copies it into Etsy Messages) |
| Rule checks, protection verdict, number check | Shipping and tracking data |
| Token counts and cost from each API response | |

Etsy's Open API covers orders and shipping. As far as we could find, it has no endpoint for reading or sending buyer messages, so a production version would still have the seller send the final reply inside Etsy.

## Cost

Anthropic list prices per million tokens (December 2026):

| Model | Input | Output |
|---|---|---|
| Claude Haiku 5.5 | $0.10 | $0.50 |
| Claude Sonnet 5.5 | $2 | $10 |
| Claude Opus 5.5 | $4 | $20 |

A typical case is about 2,000 input tokens and 250 output tokens, which works out to well under a cent on Haiku. **Compare models** shows the measured tokens and cost for each run. Source: [Claude API pricing](https://platform.claude.com/docs/en/about-claude/pricing).

## Responsible design

From our consequence scanning:

| Risk | Design response |
|---|---|
| Sellers deny buyers who are in the right | The prompt tells Claude to fix it when the shop is at fault; refunds and remakes are first-class actions |
| Writing style or English fluency read as dishonesty | Tone is never used as a signal; the fairness test checks for it |
| Over-trust in the agent | Review threshold, confidence shown on every call, number check flags |
| Made-up facts in replies | Drafts may cite only case facts; number check enforces it |
| Etsy policy changes | Rules live in code and the date they were checked is shown in the app |
| Profit motive to fight buyers | Subscription pricing, not a success fee |

## Limitations

- Prototype only: no connection to a real Etsy shop.
- The four sample cases and saved responses are illustrative; accuracy has not been measured on a large labeled set yet (see [docs/testing.md](docs/testing.md)).
- Etsy policy rules reflect Etsy's published seller help pages as of December 2026 and may change.
- Only the Mac app has photo upload and model comparison.

## Repo structure

```
app/            Electron app: main process (API calls, Keychain), preload bridge, interface
assets/         App icon
docs/           Architecture, prompt design, testing plan, screenshots
web/            Single-file browser version
package.json    npm start / npm run package:mac
```

## Team

| Member | Role |
|---|---|
| Kieran Perdue | Problem and customer, user testing |
| Tara Ghose | Journey map, usage scenarios |
| Rameez Rauf | Prototype, technical architecture, demo |
| Eden Mulugeta | Consequence scanning, error repair |
| Jeffrey Zhang | Financial case and ROI |
| Jia Park | Competition, the ask, deck and process book |
