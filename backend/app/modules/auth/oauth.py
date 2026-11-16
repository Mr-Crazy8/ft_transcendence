import httpx
from urllib.parse import urlencode
from l_env import GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI


AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN_URL = "https://oauth2.googleapis.com/token"
ME_URL = "https://openidconnect.googleapis.com/v1/userinfo"

def build_aut_url(state: str) -> str:
    params = {
        "client_id": GOOGLE_CLIENT_ID,
        "redirect_uri": GOOGLE_REDIRECT_URI,
        "response_type": "code",
        "scope": "openid email profile",
        "state": state,
        "prompt": "select_account"
    }
    return f"{AUTHORIZE_URL}?{urlencode(params)}"

def ex_code_for_token(code: str) ->str:
    response = httpx.post(TOKEN_URL, data={ "grant_type": "authorization_code", "client_id": GOOGLE_CLIENT_ID, "client_secret": GOOGLE_CLIENT_SECRET, "code": code, "redirect_uri": GOOGLE_REDIRECT_URI}, timeout=9)
    response.raise_for_status()
    return response.json()["access_token"]

def fetch_user(access_token: str) -> dict:
    response = httpx.get(ME_URL, headers={"Authorization":f"Bearer {access_token}"}, timeout=9)
    response.raise_for_status()
    data = response.json()
    return {"google_id": str(data["sub"]), "email": data["email"], "name": data.get("name") or data["email"].split("@")[0]}
