---
name: cloudflare-workers-ai-image
description: Generate, transform, and inpaint images through the custom Cloudflare Workers AI POST / endpoint using Bearer authentication, JSON base64 payloads, or multipart/form-data uploads.
---

# Cloudflare Workers AI Image API

Use this skill to call or integrate with the custom Cloudflare Worker image endpoint (`POST /`). It supports text-to-image generation, image-to-image (`img2img`), and masked editing (`inpainting`) across configurable Workers AI models.

## Endpoint & Auth

- **Method & Path:** `POST /`
- **Headers:**
  - `Authorization: Bearer <API_KEY>` (required; missing or unset `env.API_KEY` returns `401`)
  - `Content-Type`: `application/json` or `multipart/form-data`
- **Response:** `200 OK` with `Content-Type: image/png` binary bytes (or `502` debug JSON if an unexpected model output shape is returned).

## Request Parameters

| Field | Type | Required | Notes |
| :--- | :--- | :--- | :--- |
| `prompt` | `string` | Yes | Generation or editing instruction |
| `model` | `string` | No | Defaults to `@cf/black-forest-labs/flux-1-schnell` |
| `image` | `string` (base64/data URL) or `File` | For `img2img` / `inpainting` | Source image in JSON or `multipart/form-data` |
| `mask` | `string` (base64/data URL) or `File` | For `inpainting` | Mask image defining editable regions |
| `strength` | `number` | No | Transformation strength |
| `guidance` | `number` | No | Classifier-free guidance scale |
| `num_steps` | `number` | No | Inference step count |
| `seed` | `number` | No | Deterministic seed |

## Supported Model Families

- **Text-to-image:** `@cf/black-forest-labs/flux-1-schnell`, `@cf/bytedance/stable-diffusion-xl-lightning`, `@cf/lykon/dreamshaper-8-lcm`, `@cf/stabilityai/stable-diffusion-xl-base-1.0`
- **Image-to-image:** `@cf/runwayml/stable-diffusion-v1-5-img2img` (requires `image`)
- **Inpainting:** `@cf/runwayml/stable-diffusion-v1-5-inpainting` (requires `image` and `mask`)

## Examples

### Text-to-image (JSON)

```bash
curl -X POST "https://<your-worker>.workers.dev/" \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "minimalist studio product photo of a ceramic mug",
    "num_steps": 4
  }' \
  --output out.png

```

### Image-to-image (multipart/form-data)

```bash
curl -X POST "https://<your-worker>.workers.dev/" \
  -H "Authorization: Bearer $API_KEY" \
  -F "model=@cf/runwayml/stable-diffusion-v1-5-img2img" \
  -F "prompt=watercolor painting, soft daylight" \
  -F "strength=0.65" \
  -F "image=@input.png" \
  --output img2img.png

```

### Inpainting (multipart/form-data)

```bash
curl -X POST "https://<your-worker>.workers.dev/" \
  -H "Authorization: Bearer $API_KEY" \
  -F "model=@cf/runwayml/stable-diffusion-v1-5-inpainting" \
  -F "prompt=a sunlit indoor fern" \
  -F "image=@room.png" \
  -F "mask=@mask.png" \
  --output inpainted.png

```

## Error Handling & Constraints

* `400`: Missing `prompt`, missing `image` on `img2img`/`inpainting`, or missing `mask` on `inpainting`.
* `401`: Invalid or missing `Authorization` header / `env.API_KEY`.
* `405`: Any method other than `POST` or path other than `/`.
* `500`: Invalid JSON/form input, unsupported image format, or Workers AI runtime error.
* `502`: Unrecognized response structure from `env.AI.run()`.
* Note that `toBytes()` converts image inputs to a plain number array (`Array.from(...)`); if a specific Workers AI model expects `Uint8Array` or a different schema, adjust the worker before deploying.
