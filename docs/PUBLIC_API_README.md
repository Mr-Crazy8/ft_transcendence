# Verity Public API Reference

The Verity Public API exposes programmatic access to platform posts under `/api/v1/*`, authenticated via personal API keys and protected by per-user rate limits.

Interactive OpenAPI / Swagger documentation is also available at `https://localhost:8443/docs` (and ReDoc at `https://localhost:8443/redoc`).

---

## Authentication

All `/api/v1/*` endpoints require an active API key passed in the `X-API-Key` HTTP header:

```http
X-API-Key: fdt_<your_api_key>
```

- Keys are generated from **Settings → API Keys** or via the JWT-authenticated `/api-keys` endpoints below.
- The raw key is returned **once** upon creation. Only its prefix (`fdt_...`) and SHA-256 hash are stored in the database.
- Each user can hold up to **5 active API keys** at a time.
- Write operations (`POST`, `PUT`, `DELETE`) require the key owner to have passed the verification interview (failed/unverified users receive `403`).

### Key Management Endpoints (JWT Bearer Auth)

| Method | Endpoint | Description | Rate Limit |
|---|---|---|---|
| `POST` | `/api-keys` | Create a new API key (`name`, optional `expires_in_days` 1–365). Returns raw `api_key` once (`201`). | 10 / min |
| `GET` | `/api-keys` | List your API keys (prefix, active status, `created_at`, `last_used_at`, `expires_at`). | — |
| `DELETE` | `/api-keys/{key_id}` | Permanently revoke/delete an API key (`204`). | — |

---

## Public API Endpoints (`/api/v1`)

Base URL: `https://localhost:8443/api/v1`

| Method | Endpoint | Summary | Rate Limit | Auth |
|---|---|---|---|---|
| `GET` | `/api/v1/posts` | List paginated posts | 60 / min | `X-API-Key` |
| `GET` | `/api/v1/posts/{post_id}` | Retrieve a single post by ID | 60 / min | `X-API-Key` |
| `POST` | `/api/v1/posts` | Create a new post | 30 / min | `X-API-Key` (verified) |
| `PUT` | `/api/v1/posts/{post_id}` | Update an existing post (author only) | 30 / min | `X-API-Key` (verified) |
| `DELETE` | `/api/v1/posts/{post_id}` | Delete a post (author only) | 30 / min | `X-API-Key` (verified) |

---

### `GET /api/v1/posts`

Retrieve paginated posts ordered newest-first.

**Query Parameters**
- `limit` (integer, optional, default `20`, range `1–100`)
- `offset` (integer, optional, default `0`, min `0`)

**Response (`200 OK`)**
```json
{
  "items": [
    {
      "id": 1,
      "content": "Hello from the Public API!",
      "author_id": 42,
      "created_at": "2026-12-14T18:00:00Z",
      "edited_at": null
    }
  ],
  "limit": 20,
  "offset": 0
}
```

---

### `GET /api/v1/posts/{post_id}`

Retrieve a single post by positive integer ID.

**Response (`200 OK`)**
```json
{
  "id": 1,
  "content": "Hello from the Public API!",
  "author_id": 42,
  "created_at": "2026-12-14T18:00:00Z",
  "edited_at": null
}
```

---

### `POST /api/v1/posts`

Create a new post authored by the API key owner.

**Request Body (`application/json`)**
```json
{
  "content": "Hello from the Public API!"
}
```
- `content`: required string, 1–5000 characters.

**Response (`201 Created`)**: returns the created post object.

---

### `PUT /api/v1/posts/{post_id}`

Replace the content of an existing post. Only the post's author can update it.

**Request Body (`application/json`)**
```json
{
  "content": "Updated post content"
}
```

**Response (`200 OK`)**: returns the updated post object with `edited_at` set.

---

### `DELETE /api/v1/posts/{post_id}`

Delete an existing post. Only the post's author can delete it.

**Response (`204 No Content`)**

---

## Error Responses

All errors return JSON with a `detail` field:

| Status | Meaning |
|---|---|
| `400 Bad Request` | Maximum API keys (5) reached when creating a key |
| `401 Unauthorized` | Missing, invalid, revoked, or expired `X-API-Key` |
| `403 Forbidden` | Attempted to edit/delete another user's post, or account is in read-only mode |
| `404 Not Found` | Post or API key does not exist |
| `422 Unprocessable Entity` | Validation error (e.g. blank content, out-of-range `limit`/`post_id`) |
| `429 Too Many Requests` | Per-user rate limit exceeded |

---

## Quick `curl` Examples

```bash
export API_KEY="fdt_your_api_key_here"

# List posts
curl -k -H "X-API-Key: $API_KEY" "https://localhost:8443/api/v1/posts?limit=10&offset=0"

# Create a post
curl -k -X POST https://localhost:8443/api/v1/posts \
  -H "X-API-Key: $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"content": "Hello from the Public API!"}'

# Get a single post
curl -k -H "X-API-Key: $API_KEY" https://localhost:8443/api/v1/posts/1

# Update a post
curl -k -X PUT https://localhost:8443/api/v1/posts/1 \
  -H "X-API-Key: $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"content": "Edited via Public API"}'

# Delete a post
curl -k -i -X DELETE -H "X-API-Key: $API_KEY" https://localhost:8443/api/v1/posts/1
```
