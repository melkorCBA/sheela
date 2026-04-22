Specification 1: The Browser Extension (kt-recorder-ext)

Purpose: Act as the "eyes and ears" during the human walkthrough. It records DOM interactions and spoken explanations, merging them into a synchronized timeline.

Architecture: Chrome Manifest V3 Extension.
Core Components

    The UI (Side Panel):

        Uses the chrome.sidePanel API.

        Controls: "Start Session", "Pause", "End Session & Export".

        Display: A real-time scrolling feed showing transcribed text and captured browser actions so the user knows it's working.

    The DOM Observer (Content Script):

        Injected into every page the user navigates to during a session.

        Listens for click, change (inputs), and submit events.

        Extracts the CSS selector, data-testid, or ARIA label of the interacted element.

        Tags each event with a Unix timestamp (Date.now()).

    The Audio Engine (Background/Side Panel Script):

        Uses the native browser webkitSpeechRecognition API.

        Captures continuous speech, transcribes it to text chunks, and tags each chunk with a Unix timestamp.

    The Data Exporter:

        When "End Session" is clicked, it merges the DOM events and Speech events into a single array, sorted by time.

        Uses the chrome.downloads API to automatically save the final payload as kt_session_data.json into a specific local folder (the "Drop Zone").