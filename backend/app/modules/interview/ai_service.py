import os
import json
from urllib.request import Request, urlopen
from urllib.error import URLError
from fastapi import HTTPException


def _validate_questions(raw) -> list[str]:
    if not isinstance(raw, list):
        raise ValueError("Expected a list of question")
    if len(raw) != 3:
        raise ValueError("Expected exactly three questions")
    cleaned = []
    for question in raw:
        if not isinstance(question, str):
            raise ValueError("Each questions must be a string")
        question = question.strip()
        if not question:
            raise ValueError("Questions cannot be blank")
        cleaned.append(question)
    if len({question.casefold() for question in cleaned}) != 3:
        raise ValueError("Expected three distinct questions") 
    return cleaned

def evaluate_answers(field: str, qa_pairs: list[tuple[str, str]]) -> bool:
    account_id = os.getenv("CLOUDFLARE_ACCOUNT_ID")
    token = os.getenv("CLOUDFLARE_API_TOKEN")
    if not account_id or not token:
        raise HTTPException(status_code=503, detail="Answer evaluation is not configured.")
    model = "@cf/meta/llama-3.1-8b-instruct"
    url = f"https://api.cloudflare.com/client/v4/accounts/{account_id}/ai/run/{model}"

    formatted = "\n\n".join(
        f"Q{i}: {q}\nA{i}: {a}" for i, (q, a) in enumerate(qa_pairs, start=1)
    )
    prompt = (
        f"You are evaluating a candidate's technical interview for {field}.\n"
        "Determine if the candidate demonstrated genuine, accurate knowledge overall "
        "(fail nonsense, blank/off-topic, or mostly wrong answers).\n\n"
        f"{formatted}\n\n"
        'Return only a JSON object: {"passed": true} or {"passed": false}.'
    )
    body = json.dumps({"prompt": prompt}).encode("utf-8")
    request = Request(
        url,
        data=body,
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urlopen(request, timeout=15) as response:
            payload = json.load(response)
        raw = payload["result"]["response"]
        if isinstance(raw, dict):
            parsed = raw
        elif isinstance(raw, str):
            start = raw.find("{")
            if start == -1:
                raise ValueError("No JSON object found in AI evaluation")
            parsed, _ = json.JSONDecoder().raw_decode(raw, start)
        else:
            raise ValueError("Unexpected AI evaluation type")
        if not isinstance(parsed, dict):
            raise ValueError("AI evaluation is not a JSON object")
        passed = parsed.get("passed")
        if isinstance(passed, str):
            if passed.strip().lower() == "true":
                passed = True
            elif passed.strip().lower() == "false":
                passed = False
        if not isinstance(passed, bool):
            raise ValueError("Missing boolean 'passed' field")
        return passed
    except (TimeoutError, URLError) as exc:
        raise HTTPException(status_code=503, detail="Answer evaluation is unavailable, please try again.") from exc
    except (KeyError, TypeError, ValueError) as exc:
        print(f"[AI evaluation error] {exc!r} | payload={locals().get('payload')!r}")
        raise HTTPException(status_code=502, detail="The AI provider returned an invalid evaluation.") from exc



def _parse_questions_response(raw_response) -> list[str]:
    if isinstance(raw_response, list):
        return _validate_questions(raw_response)
    if not isinstance(raw_response, str):
        raise ValueError("Unexpected AI response type")
    start = raw_response.find("[")
    if start == -1 :
        raise ValueError("No JSON array found in AI response")
    parsed, _ = json.JSONDecoder().raw_decode(raw_response, start)
    return _validate_questions(parsed)


def generate_questions(field: str) -> list[str]:
    account_id = os.getenv("CLOUDFLARE_ACCOUNT_ID")
    token = os.getenv("CLOUDFLARE_API_TOKEN")
    if not account_id or not token:
        raise HTTPException(status_code=503, detail="Question generation is not configured.")
    model = "@cf/meta/llama-3.1-8b-instruct"
    url = f"https://api.cloudflare.com/client/v4/accounts/{account_id}/ai/run/{model}"
    headers = {"Authorization": f"Bearer {token}"}
    prompt = (
        f"Write exactly three distinct interview questions about {field}. "
        "Return only a JSON array of three strings, one question per string. "
        "Do not include numbering, Markdown, or surrounding text."
    )
    body = json.dumps({"prompt": prompt}).encode("utf-8")
    headers["Content-Type"] = "application/json"
    request = Request(url, data=body, headers=headers, method="POST")
    raw_response = None
    try:
        with urlopen(request, timeout=15) as response:
            pyload = json.load(response)

        raw_response = pyload["result"]["response"]
        return _parse_questions_response(raw_response)
    except(TimeoutError, URLError) as exc:
        raise HTTPException(
            status_code=503,
            detail="Question generation is unavailable, Pleas try again later.",
        ) from exc
    except(KeyError, TypeError, ValueError) as exc:
        print(f"[WARN] Invalid AI response ({exc}): {raw_response!r}")
        raise HTTPException(
            status_code=502,
            detail="The Ai provider returned an invalid set of questions.",
        ) from exc