# Architecture

ClaimGuard is an [Electron](https://www.electronjs.org) desktop app with three parts.

```mermaid
flowchart TB
    subgraph Renderer["Interface (app/index.html, sandboxed)"]
        UI[Case builder, outputs, tabs]
        RULES[Rule engine<br/>Etsy policy checks]
        PROMPT[Prompt builder]
        NUM[Number check]
        LOG[Decision log]
    end
    subgraph Preload["Bridge (app/preload.js)"]
        API[window.claudeAPI<br/>hasKey · setKey · clearKey · call]
    end
    subgraph Main["Main process (app/main.js)"]
        KEY[(macOS Keychain<br/>safeStorage)]
        CALL[POST api.anthropic.com/v1/messages]
    end
    UI --> RULES --> PROMPT --> API --> CALL
    KEY --> CALL
    CALL --> API --> NUM --> UI --> LOG
```

## Components

| File | Responsibility |
|---|---|
| `app/main.js` | Creates the window. Stores the API key encrypted with Electron `safeStorage` (backed by the macOS Keychain). Makes every Claude API call, so the key never reaches the interface. Opens external links in the default browser and blocks other navigation. |
| `app/preload.js` | Exposes four functions to the interface through `contextBridge`: `hasKey`, `setKey`, `clearKey`, `call`. The interface has no Node.js access (`contextIsolation`, `sandbox`, no `nodeIntegration`). |
| `app/index.html` | The whole interface: case builder, rule engine, prompt builder, response parsing, number check, model comparison, fairness test, decision log. A Content Security Policy blocks all network access from the page (`connect-src 'none'`). |

## Request flow

1. The seller loads a sample or fills in the case builder and clicks **Run agent**.
2. **Rule engine** (code) evaluates the 48-hour reply window, processing time, tracking or Etsy label, estimated delivery date, listing match, damage coverage this year and the $250 limit, then produces the Purchase Protection verdict and the earliest date a case can open.
3. **Prompt builder** combines the rule results, the verdict, the case facts, the shop policy and the output format (see [prompt-design.md](prompt-design.md)). If a buyer photo is attached, it is downscaled to at most 1568 px and sent as a base64 image block.
4. **Main process** sends the request to the Claude Messages API with the selected model and returns the text and token usage.
5. The interface **parses the JSON**, runs the **number check** on the draft, and shows the recommendation with confidence, reasoning, evidence and the editable draft.
6. The **seller** approves, edits or overrides. Below the review threshold, or with a number-check flag, approval is locked until the seller edits the draft or ticks "I checked". Every action is written to the **decision log**.

## Error handling

- Invalid key: the setup screen makes a 5-token test call with Haiku and shows Anthropic's error message if it fails.
- API errors or unparseable output: the sample cases fall back to saved Claude responses and say so; custom cases show a cautious placeholder.
- Model comparison runs the three models in parallel and shows an error row for any that fail.
