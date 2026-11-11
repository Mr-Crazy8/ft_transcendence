import httpx
from urllib.parse import urlencode
from l_env import FORTYTWO_CLIENT_ID, FORTYTWO_CLIENT_SECRET, FORTYTWO_REDIRECT_URI, FRONTEND_URL


AUTHORIZE_URL = "https://api.intra.42.fr/oauth/authorize"
TOKEN_URL = "https://api.intra.42.fr/oauth/token"
ME_URL = "https://api.intra.42.fr/v2/me"

def build_aut_url(state: str) -> str:
    params = {
        "client_id": FORTYTWO_CLIENT_ID,
        "redirect_uri": FORTYTWO_REDIRECT_URI,
        "response_type": "code",
        "scope": "public",
        "state": state,
    }
    return f"{AUTHORIZE_URL}?{urlencode(params)}"

def ex_code_for_token(code: str) ->str:
    response = httpx.post(TOKEN_URL, data={ "grant_type": "authorization_code", "client_id": FORTYTWO_CLIENT_ID, "client_secret": FORTYTWO_CLIENT_SECRET, "code": code, "redirect_uri": FORTYTWO_REDIRECT_URI,}, timeout=9)
    response.raise_for_status()
    return response.json()["access_token"]

def fetch_user(access_token: str) -> dict:
    response = httpx.get(ME_URL, headers={"Authorization":f"Bearer {access_token}"}, timeout=9)
    response.raise_for_status()
    data = response.json()
    return {"fortytwo_id": str(data["id"]), "email": data["email"], "login": data["login"],}
