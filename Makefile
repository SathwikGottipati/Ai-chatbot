.PHONY: setup api web check

setup:
	cd backend && uv sync --extra dev --extra voice --python 3.12
	cd web && npm ci

api:
	cd backend && uv run uvicorn support.api:create_app --factory --reload --host 127.0.0.1 --port 8000

web:
	cd web && npm run dev

check:
	cd backend && uv run ruff check support tests && uv run pytest -q
	cd web && npm run build
