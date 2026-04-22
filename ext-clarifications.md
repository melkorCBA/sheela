# Extension Implementation Clarifications

## Q1 — Folder name
You wrote `"extentions"` — should I use `extensions` (correct spelling) or preserve the typo?
Yes

## Q2 — MV3 + Speech Recognition (critical)
In Manifest V3, background scripts are **service workers** — they have no DOM and cannot use `webkitSpeechRecognition`. The spec says "Background/Side Panel Script." Should I put the audio engine **entirely in the side panel** (which is a real HTML page and can use the Speech API)? This is the standard MV3 approach. 
Yes, use the standard approach

## Q3 — Drop Zone folder
The spec says the JSON is saved to "a specific local folder (the Drop Zone)". The `chrome.downloads` API can suggest a path but can't force a specific folder without a user prompt. Options:
- a) Save to the default Downloads folder with filename `kt_session_data.json`
- b) Let the user configure the path in an options page
- c) Always prompt the user with a Save dialog


Which do you prefer?
go with option a) for now

## Q4 — JSON output schema
The spec doesn't define the exact shape of each event. Is this format acceptable?

```json
{
  "session_id": "...",
  "events": [
    { "type": "dom", "timestamp": 1712345678000, "event": "click", "selector": "#btn", "testid": "submit-btn", "aria_label": "Submit" },
    { "type": "speech", "timestamp": 1712345679000, "text": "now I click the submit button" }
  ]
}
```
This is good for now.

## Q5 — Element selector priority
For the DOM observer, when extracting element identity, what priority order should be used?
- Suggested: `data-testid` → ARIA label → CSS selector (most specific first)
go with this.

## Q6 — Side panel feed display
Should the real-time feed in the side panel show DOM events and speech **interleaved** in one timeline, or in separate columns, or speech only?
2 separate sections. one show the event. once show the speech text
