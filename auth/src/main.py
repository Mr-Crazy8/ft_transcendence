from fastapi import FastAPI
from fastapi.responses import HTMLResponse

app = FastAPI()

# @app.get("/")
@app.get("/", response_class=HTMLResponse)
def root():
    return """
    <!DOCTYPE html>
    <html>
    <head>
        <title>World II</title>
    </head>
    <body>
        <h1>World War III</h1>
    </body>
    </html>
    """

# check if ther user exist
def User(str) -> bool:
    