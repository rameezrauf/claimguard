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
| Investigates as an agent: Claude chooses which tools to call (order, tracking, rules, policy, history, photo) and in what order | Editing the draft |
| Saves a recommendation with reasons, evidence and confidence | |
| Drafts a reply to the buyer in the shop's tone | Overriding the agent, with a required reason that is logged |
| Checks every number in the draft against the case facts | Setting how much the agent can do alone (review threshold, auto-send) |

The boundary between seller and agent can move: a **review threshold** forces review below a chosen confidence, and an **auto-send** switch lets the agent send low-risk replies (confidence 90% or higher, protected order, no flags) on its own.

## Features

- **Case builder** with four sample cases (wrong engraving, "never arrived", hand-dyed color mismatch, damaged order over $250) or your own custom case
- **Rule checks in code**: 48-hour reply window, processing time, tracking or Etsy label, estimated delivery date, item matches listing, one covered damage case per year, $250 coverage limit, and when the buyer can first open a case
- **Purchase Protection verdict**: protected, partly protected (over $250), or not protected, with the reasons
- **Agent loop with tools**: Claude investigates each case by calling seven read-only tools, scoped to that one case, and decides the order itself
- **Agent trace**: every tool call is listed under the recommendation, including any step the code blocked
- **Guards in code, not the prompt**: the save tool rejects a recommendation that skips the rule check, relies on Purchase Protection for an unprotected order, or cites numbers that are not in the case
- **Live Claude recommendation** with action, confidence, reasoning, evidence and an editable draft
- **Buyer photo reading**: upload a photo (cracked item, wrong engraving) and Claude uses what it can see
- **Number check**: flags any figure in the draft that isn't in the case facts
- **Model picker and comparison**: run the same case on Claude Haiku 5.5, Sonnet 5.5 and Opus 5.5 and compare action, confidence, time, real token counts and cost
- **Fairness test**: rewrites the buyer's message in four styles (formal, casual, non-native English, angry) and checks whether the recommendation changes
- **Evaluation tab**: 20 labeled Help requests with known acceptable actions, scored per model on correct action, number check, rule-guard catches, tool calls and cost, with repeats
- **Decision log**: every approval, auto-send, override reason, comparison, fairness and evaluation result. Approvals and overrides also feed the agent's `get_shop_history` tool
- **Show the agent's instructions and tools**, for transparency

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

The browser version still uses the earlier single-call design. The agent loop, trace and Evaluation tab are in the Mac app.

### API key

ClaimGuard calls the [Claude API](https://platform.claude.com/docs/en/api/overview) with your own Anthropic API key (create one in the Anthropic Console under API keys).

- The key is entered once in the app and stored **encrypted in the macOS Keychain** (Electron `safeStorage`). It is never written to disk in plain text and never appears in this repo.
- Calls to Anthropic are made from the app's main process, so the key never reaches the interface code.
- Use **API key** in the top bar to replace or remove it.
- Without a key, the sample cases still work using saved Claude responses.

## How it works

```mermaid
flowchart LR
    A[Help request<br/>buyer message] --> B{Claude agent loop}
    B -->|calls| T1[get_order]
    B -->|calls| T2[get_tracking]
    B -->|calls| T3[check_protection_rules<br/>Etsy policy in code]
    B -->|calls| T4[get_shop_policy / get_shop_history]
    B -->|calls| T5[view_buyer_photo]
    T1 & T2 & T3 & T4 & T5 -->|results| B
    B --> S[save_recommendation<br/>guards in code]
    S -->|blocked: fix and retry| B
    S --> E{Seller review}
    E -->|approve or edit| F[Reply copied to Etsy Messages]
    E -->|override + reason| G[Decision log<br/>read back by get_shop_history]
```

| Step | What happens | Who does it |
|---|---|---|
| 1. Intake | A buyer's Help request arrives (case builder) | Person |
| 2. Investigate | Claude calls tools to read the order, tracking, shop policy, shop history and photo, in the order it chooses | Agent |
| 3. Check rules | Purchase Protection checks: 48-hour window, ship time, tracking, delivery estimate, listing match, damage limit, $250 cap | Code, called by the agent |
| 4. Recommend | Action, confidence, reasons, evidence and a draft, saved through a fixed schema | Agent |
| 5. Guard | The save tool rejects a recommendation that skips the rule check, relies on protection for an unprotected order, or cites numbers not in the case | Code |
| 6. Decide | Approve, edit or override with a reason | Person |
| 7. Act | Reply copied into Etsy Messages; decision logged | Person and code |

The agent's power is limited by code, not by the prompt: all seven tools are read-only and tied to the one case, and none can send a message or move money. Auto-send is the only thing the agent can do alone, it is off by default, and it only applies to protected orders at 90%+ confidence with no flags.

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

An agent run makes several Claude calls (usually 3 to 5 turns), so a case is roughly 8,000 to 15,000 input tokens and a few hundred output tokens: about $0.001 to $0.002 on Haiku and about $0.02 to $0.04 on Sonnet. **Compare models** and the **Evaluation** tab show the measured tokens and cost for each run. Source: [Claude API pricing](https://platform.claude.com/docs/en/about-claude/pricing).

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
