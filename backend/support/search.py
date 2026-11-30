import json
import math
import re
from collections import Counter
from pathlib import Path

STOP_WORDS = set(
    "a an the i my me we our you your how do does to is are of for in on and "
    "it this that can please help with have has am not what why "
    "hi hello hey namaste thanks thank kindly sir madam ji team "
    # Filler that shows up in spoken (and translated) questions.
    "um umm uh hmm so just like actually basically really very too much many also "
    "ok okay want wanted need get getting got make able where which there here "
    "some someone something it its m s t be been was were will would should could "
    "know tell last month new back mistake by from after about".split()
)
ALIASES = {
    "login": "signin",
    "log": "signin",
    "passwords": "password",
    "invoices": "invoice",
    "payments": "payment",
    "syncing": "sync",
    "synchronization": "sync",
    "integrations": "integration",
    # Common word forms, mostly from translated voice questions.
    "forgotten": "forgot",
    "forget": "forgot",
    "resetting": "reset",
    "downloading": "download",
    "inviting": "invite",
    "remember": "forgot",
    "add": "invite",
    "bill": "invoice",
    "bills": "invoice",
    "charged": "charge",
    "charges": "charge",
    "failing": "failed",
    "fails": "failed",
    "fail": "failed",
    "disconnected": "connection",
    "slowly": "slow",
    "errors": "error",
}


def tokens(text: str) -> list[str]:
    return [
        ALIASES.get(word, word)
        for word in re.findall(r"[a-z0-9]+", text.lower())
        if word not in STOP_WORDS
    ]


class KnowledgeBase:
    """BM25 ranking, with conservative lexical coverage and ambiguity gates.

    Scores are ranking signals, not calibrated confidence probabilities.
    """

    def __init__(self, path: Path):
        self.articles = json.loads(path.read_text())
        self.documents = [
            tokens(f"{a['title']} {a['keywords']} {a['body']}") for a in self.articles
        ]
        self.counts = [Counter(document) for document in self.documents]
        self.average_length = sum(map(len, self.documents)) / max(len(self.documents), 1)
        self.frequency = Counter(word for document in self.documents for word in set(document))

    def search(self, text: str) -> dict:
        query = set(tokens(text))
        if not query:
            return {"matched": False, "articles": []}
        ranked = []
        count = len(self.documents)
        for article, document, frequencies in zip(
            self.articles, self.documents, self.counts, strict=True
        ):
            score = 0.0
            for word in query:
                frequency = frequencies[word]
                idf = math.log(
                    1 + (count - self.frequency[word] + 0.5) / (self.frequency[word] + 0.5)
                )
                denominator = frequency + 1.5 * (0.25 + 0.75 * len(document) / self.average_length)
                score += idf * frequency * 2.5 / denominator
            coverage = len(query & set(document)) / len(query)
            ranked.append({**article, "score": round(score, 3), "coverage": coverage})
        if not ranked:
            return {"matched": False, "articles": []}
        ranked.sort(key=lambda item: item["score"], reverse=True)
        top = ranked[0]
        gap = top["score"] - ranked[1]["score"] if len(ranked) > 1 else top["score"]
        matched = top["coverage"] >= 0.55 and top["score"] >= 2.0 and gap >= 0.65
        return {"matched": matched, "articles": [a for a in ranked[:3] if a["score"] > 0]}
