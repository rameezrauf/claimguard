# Architecture

ClaimGuard is an [Electron](https://www.electronjs.org) desktop app with three parts.

```mermaid
flowchart TB
    subgraph Renderer["Interface (app/index.html, sandboxed)"]
        UI[Case builder, outputs, tabs]
        RULES[Rule engine<br/>Etsy policy checks]
        AGENT[Agent loop<br/>7 read-only tools, trace, guards]
        NUM[Number check]
        LOG[Decision log]
    end
    subgraph Preload["Bridge (app/preload.js)"]
        API[window.claudeAPI<br/>hasKey · setKey · clearKey · call · messages]
    end
    subgraph Main["Main process (app/main.js)"]
        KEY[(macOS Keychain<br/>safeStorage)]
        CALL[POST api.anthropic.com/v1/messages]
    end
    UI --> AGENT --> API --> CALL
    AGENT -->|check_protection_rules| RULES
    KEY --> CALL
    CALL --> API --> NUM --> UI --> LOG
```

## Components

| File | Responsibility |
|---|---|
| `app/main.js` | Creates the window. Stores the API key encrypted with Electron `safeStorage` (backed by the macOS Keychain). Makes every Claude API call, so the key never reaches the interface. Opens external links in the default browser and blocks other navigation. |
| `app/preload.js` | Exposes five functions to the interface through `contextBridge`: `hasKey`, `setKey`, `clearKey`, `call` (one structured call, used for the fairness rewrite and key test) and `messages` (one agent turn with tools). The interface has no Node.js access (`contextIsolation`, `sandbox`, no `nodeIntegration`). |
| `app/index.html` | The whole interface: case builder, rule engine, agent loop and tools, trace, number check, model comparison, fairness test, evaluation, decision log. A Content Security Policy blocks all network access from the page (`connect-src 'none'`). |

## Request flow

1. The seller loads a sample or fills in the case builder and clicks **Run agent**.
2. The **agent loop** sends Claude only the buyer's message, the hours since the request, the agent instructions and seven tool definitions (see [prompt-design.md](prompt-design.md)).
3. Each turn, Claude replies with one or more **tool calls**. The interface runs them locally against this one case and sends back the results: `get_order`, `get_tracking`, `check_protection_rules` (the rule engine, in code), `get_shop_policy`, `get_shop_history` (damage cases this year plus the seller's recent approvals and overrides), and `view_buyer_photo` (the photo, downscaled to 1568 px, as an image block). Every call is added to the **trace**.
4. Claude finishes by calling `save_recommendation`. **Guards in code** send it back with an error if it skipped `check_protection_rules`, chose "let Purchase Protection cover it" for an unprotected order, or (once) cited numbers that are not in the case. The loop stops after 8 turns, and the last turn forces `save_recommendation`.
5. **Main process** (`messages`) makes each Messages API call with the key from the Keychain and returns the content blocks and token usage; it retries once on a failed call.
6. The interface runs the **number check** on the draft and shows the recommendation, the trace, total tokens and cost.
6. The **seller** approves, edits or overrides. Below the review threshold, or with a number-check flag, approval is locked until the seller edits the draft or ticks "I checked". Every action is written to the **decision log**.

## Error handling

- Invalid key: the setup screen makes a 5-token test call with Haiku and shows Anthropic's error message if it fails.
- API errors, or an agent that does not finish in 8 turns: the sample cases fall back to saved responses (with a saved trace, labeled as such); custom cases show a cautious placeholder.
- Model comparison runs the three models in parallel and shows an error row for any that fail.
