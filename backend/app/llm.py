import logging
from collections.abc import Iterator

from .config import settings

log = logging.getLogger("llm")

class LLMError(Exception):
    pass

def _models():
    if settings.google_api_key:
        from langchain_google_genai import ChatGoogleGenerativeAI
        yield ChatGoogleGenerativeAI(model=settings.gemini_model, google_api_key=settings.google_api_key, timeout=60, max_retries=1)
    if settings.groq_api_key:
        from langchain_groq import ChatGroq
        yield ChatGroq(model=settings.groq_model, api_key=settings.groq_api_key, timeout=60, max_retries=1)

def stream(system: str, user: str) -> Iterator[str]:
    """Stream text, falling back to the next provider only if nothing was sent yet."""
    for model in _models():
        sent = False
        try:
            for chunk in model.stream([("system", system), ("human", user)]):
                if text := str(chunk.text):
                    sent = True
                    yield text
            if sent:
                return
        except Exception as exc:
            log.warning("provider %s failed: %s", type(model).__name__, type(exc).__name__)
            if sent:
                raise LLMError("The answer was interrupted. Please retry.") from exc
    raise LLMError("No LLM provider responded. Check API keys and quota.")
