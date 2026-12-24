"use strict";

// Form controls
const form = document.querySelector("#checker");
const message = document.querySelector("#message");
const count = document.querySelector("#count");
const error = document.querySelector("#error");
const clear = document.querySelector("#clear");
const submit = document.querySelector("#submit");
const examples = document.querySelectorAll("[data-example]");
const panel = document.querySelector("#panel");
const info = document.querySelector("#info");
const paste = document.querySelector("#paste");
const statusViews = panel.querySelectorAll(".status > div");
const localFile = location.protocol === "file:";
let activeRequest = null;

function showPanel(name, state = name) {
    for (const section of statusViews) {
        section.hidden = section.id !== name;
    }
    panel.dataset.state = state;
    window.mailScene?.setState(state);
    submit.disabled = name === "loading";
    submit.querySelector("span").textContent =
        submit.disabled ? "Checking…" : "Check message";
}

function showError(text, invalidInput = false) {
    error.textContent = text;
    error.hidden = !text;
    message.setAttribute("aria-invalid", String(invalidInput));
}

// Editing the message invalidates the previous result.
function updateInput() {
    if (activeRequest) activeRequest.abort();
    activeRequest = null;
    showPanel("ready");
    window.mailScene?.setFilled(Boolean(message.value.trim()));
    const length = Array.from(message.value.trim()).length;
    count.textContent = length.toLocaleString("en-US") + " / 5,000";
    clear.disabled = !message.value;
    for (const button of examples) {
        button.classList.toggle("active", button.dataset.example === message.value);
    }
    const tooLong = length > 5000;
    showError(tooLong ? "Shorten your message to 5,000 characters or fewer." : "", tooLong);
}

function setMessage(text) {
    message.value = text;
    updateInput();
    message.focus({ preventScroll: true });
}

// FastAPI returns a label and a percentage string, e.g. " 97.47%".
function displayResult(data) {
    const score = String(data?.spam_probability).trim();
    const percent = Number(score.slice(0, -1));
    if (!["ham", "spam"].includes(data?.prediction) ||
        !/^\d+(\.\d+)?%$/.test(score) || percent > 100) {
        throw new Error("Unexpected API response");
    }
    const spam = data.prediction === "spam";
    document.querySelector("#meter").style.setProperty("--score", score);
    document.querySelector("#score").textContent = score;
    document.querySelector("#verdict").textContent = spam ? "Likely spam" : "Likely legitimate";
    document.querySelector("#explanation").textContent = spam
        ? "Avoid suspicious links and requests for personal details."
        : "Still verify unexpected requests before responding.";
    showPanel("result", data.prediction);

    if (panel.getBoundingClientRect().bottom > window.innerHeight) {
        panel.scrollIntoView({ block: "nearest" });
    }
}

form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (activeRequest) return;
    const text = message.value.trim();
    if (!text || Array.from(text).length > 5000) {
        showError(text ? "Shorten your message to 5,000 characters or fewer."
            : "Enter a message or choose an example first.", true);
        message.focus();
        return;
    }
    if (localFile) {
        showError("Open this page through FastAPI at http://127.0.0.1:8000/ui/ to check messages.");
        return;
    }

    showError("");
    showPanel("loading");
    const request = new AbortController();
    activeRequest = request;
    const timeout = setTimeout(() => request.abort(), 30000);

    try {
        const response = await fetch("/predict", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text }),
            signal: request.signal
        });
        if (request !== activeRequest) return;
        if (!response.ok) {
            const errors = {
                422: "Check the message length and try again.",
                503: "The model is unavailable. Check that the trained pipeline is installed.",
                404: "Prediction endpoint missing. Open this page from your FastAPI server.",
                405: "Open this page through FastAPI to check messages.",
                501: "Open this page through FastAPI to check messages."
            };
            showPanel("ready");
            showError(errors[response.status] || "The server could not check this message. Please try again.");
            return;
        }
        const data = await response.json();
        if (request === activeRequest) displayResult(data);
    } catch (err) {
        if (request !== activeRequest) return;
        showPanel("ready");
        if (err.name === "AbortError") showError("The request timed out. Please try again.");
        else if (err instanceof TypeError) showError("Cannot reach the classifier. Check that FastAPI is running.");
        else showError("The classifier returned an unexpected result. Check the API response.");
    } finally {
        clearTimeout(timeout);
        if (request === activeRequest) activeRequest = null;
    }
});

message.addEventListener("input", updateInput);
clear.addEventListener("click", () => setMessage(""));
for (const button of examples) {
    button.addEventListener("click", () => setMessage(button.dataset.example));
}
message.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        form.requestSubmit();
    }
});
document.querySelector("#help").addEventListener("click", () => info.showModal());
document.querySelector("#close").addEventListener("click", () => info.close());
// Clipboard access is only requested when the user chooses Paste.
paste.addEventListener("click", async () => {
    const before = message.value;
    try {
        const text = await navigator.clipboard.readText();
        if (before !== message.value) return;
        if (!text) {
            showError("There’s no text on your clipboard.");
            return;
        }
        message.setRangeText(text, message.selectionStart, message.selectionEnd, "end");
        updateInput();
        message.focus({ preventScroll: true });
    } catch {
        message.focus();
        showError("Paste directly into the message box using your keyboard or touch menu.");
    }
});

if (/Mac|iPhone|iPad/.test(navigator.platform)) {
    submit.querySelector("kbd").textContent = "⌘ ↵";
}
if (localFile) document.querySelector("#docs").hidden = true;
updateInput();
