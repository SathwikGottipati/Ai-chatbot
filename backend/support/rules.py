"""Fixed replies for common chat messages. No AI is needed for these.

A rule matches only when the whole message is one of its phrases (after removing
punctuation and polite filler words), so "hi, I forgot my password" still goes
to the help-article search.
"""

import re

TOPICS = (
    "passwords and sign-in, team members, invoices and payments, subscriptions, "
    "integrations like Salesforce and monday.com, imports and exports, and notifications"
)

FILLER = {
    "please",
    "pls",
    "plz",
    "kindly",
    "sir",
    "madam",
    "mam",
    "maam",
    "ji",
    "team",
    "august",
    "bot",
    "there",
    "dear",
    "again",
    "so",
    "very",
    "much",
    "a",
    "lot",
    "to",
    "you",
    "u",
    "all",
    "the",
    "me",
    "i",
    "want",
    "would",
    "like",
    "can",
    "could",
}

RULES: list[tuple[str, set[str], str]] = [
    (
        "greeting",
        {
            "hi",
            "hii",
            "hiii",
            "hello",
            "helo",
            "hey",
            "hiya",
            "namaste",
            "namaskar",
            "good morning",
            "good afternoon",
            "good evening",
            "gm",
            "yo",
            "hola",
        },
        f"Hello! I can help with {TOPICS}. What do you need help with today?",
    ),
    (
        "thanks",
        {
            "thanks",
            "thank",
            "thankyou",
            "thx",
            "ty",
            "tq",
            "thanks it worked",
            "it worked",
            "that worked",
            "solved",
            "done",
            "great thanks",
            "ok thanks",
            "okay thanks",
            "thank you",
            "got it",
            "perfect",
        },
        "Glad I could help! Is there anything else you need?",
    ),
    (
        "bye",
        {
            "bye",
            "goodbye",
            "good bye",
            "see ya",
            "see you",
            "tata",
            "ok bye",
            "thats all",
            "that is all",
            "nothing else",
            "no thanks",
            "nothing",
        },
        "Thank you for contacting August support. Have a good day!",
    ),
    (
        "identity",
        {
            "who are",
            "who are you",
            "what are you",
            "are you a bot",
            "are human",
            "are you human",
            "are you a human",
            "what is your name",
            "whats your name",
            "your name",
            "are you ai",
            "are you real",
        },
        "I am August's support assistant. I answer from our help articles. "
        "If I can't solve your problem, I can help you send a support request to our team.",
    ),
    (
        "capabilities",
        {
            "help",
            "what do",
            "what can do",
            "what can you do",
            "how can help",
            "how can you help",
            "help me",
            "menu",
            "options",
            "what do you do",
            "need help",
            "i need help",
            "start",
        },
        f"I can help with {TOPICS}. Type your question in your own words, "
        'for example: "I forgot my password" or "How do I download an invoice?"',
    ),
    (
        "acknowledge",
        {
            "ok",
            "okay",
            "k",
            "kk",
            "fine",
            "cool",
            "alright",
            "yes",
            "yeah",
            "yep",
            "no",
            "nope",
            "hmm",
            "hmmm",
            "sure",
        },
        "Okay. Tell me what you need help with, and I'll check our help articles.",
    ),
]

HUMAN = {
    "human",
    "agent",
    "talk to human",
    "talk to a human",
    "speak to human",
    "speak to a human",
    "talk to agent",
    "talk to an agent",
    "speak to agent",
    "real person",
    "talk to someone",
    "speak to someone",
    "talk to person",
    "customer care",
    "customer support",
    "contact support",
    "support team",
    "raise ticket",
    "raise a ticket",
    "create ticket",
    "create a ticket",
    "open ticket",
    "open a ticket",
    "log a ticket",
    "complaint",
    "raise complaint",
    "raise a complaint",
    "call me",
    "callback",
    "call back",
    "escalate",
}


def normalise(text: str) -> str:
    words = re.findall(r"[a-z]+", text.lower().replace("'", ""))
    return " ".join(word for word in words if word not in FILLER)


def match(text: str) -> dict | None:
    """Return a fixed reply, or None when the message needs the help-article search."""
    raw = " ".join(re.findall(r"[a-z]+", text.lower().replace("'", "")))
    if len(raw) > 60:
        return None
    phrase = normalise(text)
    if raw in HUMAN or phrase in HUMAN:
        return {
            "kind": "handoff",
            "rule": "human",
            "text": "Sure. Please review the support request below and send it to our team. "
            "Add a few details so they can help you faster.",
        }
    for name, phrases, reply in RULES:
        if raw in phrases or phrase in phrases:
            return {"kind": "smalltalk", "rule": name, "text": reply}
    return None
