import httpx

from .config import Settings
from .models import TicketDraft


class Jira:
    def __init__(self, settings: Settings):
        self.settings = settings

    def client(self) -> httpx.AsyncClient:
        s = self.settings
        if not all([s.jira_base_url, s.jira_email, s.jira_api_token, s.jira_project_key]):
            raise ValueError("Jira live mode needs URL, email, API token and project key.")
        if not s.jira_base_url.startswith("https://"):
            raise ValueError("Jira requires an HTTPS URL.")
        return httpx.AsyncClient(
            base_url=s.jira_base_url.rstrip("/"), timeout=15, auth=(s.jira_email, s.jira_api_token)
        )

    async def create(self, draft: TicketDraft, request_id: str) -> str:
        fields = {
            "project": {"key": self.settings.jira_project_key},
            "summary": draft.summary,
            "description": {
                "type": "doc",
                "version": 1,
                "content": [
                    {"type": "paragraph", "content": [{"type": "text", "text": line}]}
                    for line in draft.description.splitlines()
                    if line.strip()
                ],
            },
            "issuetype": {"name": self.settings.jira_issue_type},
            "priority": {"name": draft.priority},
            "labels": [
                "support-widget",
                f"category-{draft.category.lower()}",
                f"support-request-{request_id}",
            ],
        }
        if self.settings.jira_component:
            fields["components"] = [{"name": self.settings.jira_component}]
        async with self.client() as client:
            response = await client.post("/rest/api/3/issue", json={"fields": fields})
            response.raise_for_status()
            return response.json()["key"]

    async def status(self, key: str) -> dict:
        async with self.client() as client:
            response = await client.get(
                f"/rest/api/3/issue/{key}", params={"fields": "summary,status,priority,updated"}
            )
            response.raise_for_status()
            fields = response.json()["fields"]
        return {
            "key": key,
            "summary": fields["summary"],
            "status": fields["status"]["name"],
            "updated": fields["updated"],
        }

    async def attach(self, key: str, filename: str, content: bytes, content_type: str):
        async with self.client() as client:
            response = await client.post(
                f"/rest/api/3/issue/{key}/attachments",
                headers={"X-Atlassian-Token": "no-check"},
                files={"file": (filename, content, content_type)},
            )
            response.raise_for_status()
