const DEFAULT_MODEL = "@cf/black-forest-labs/flux-1-schnell";

export default {
    async fetch(request, env) {
        const API_KEY = env.API_KEY;
        const url = new URL(request.url);
        const auth = request.headers.get("Authorization");

        if (!API_KEY || auth !== `Bearer ${API_KEY}`) {
            return json({ error: "Unauthorized" }, 401);
        }

        if (request.method !== "POST" || url.pathname !== "/") {
            return json({ error: "Not allowed" }, 405);
        }

        try {
            const {
                prompt,
                model = DEFAULT_MODEL,
                image,
                mask,
                strength,
                guidance,
                num_steps,
                seed,
            } = await parseInput(request);

            if (!prompt) {
                return json({ error: "Prompt is required" }, 400);
            }

            const isInpainting = model.includes("inpainting");
            const isImg2Img = model.includes("img2img");

            if ((isImg2Img || isInpainting) && !image) {
                return json({ error: "image is required for img2img/inpainting models" }, 400);
            }
            if (isInpainting && !mask) {
                return json({ error: "mask is required for inpainting models" }, 400);
            }

            const inputs = { prompt };

            if (image) {
                inputs.image = toBytes(image);
            }
            if (mask) {
                inputs.mask = toBytes(mask);
            }
            if (typeof strength === "number") inputs.strength = strength;
            if (typeof guidance === "number") inputs.guidance = guidance;
            if (typeof num_steps === "number") inputs.num_steps = num_steps;
            if (typeof seed === "number") inputs.seed = seed;

            const result = await env.AI.run(model, inputs);

            const b64 =
                typeof result === "string"
                    ? result
                    : result?.image || result?.base64 || result?.result?.image;

            if (typeof b64 === "string" && b64.length > 100) {
                const bytes = base64ToBytes(b64);
                return new Response(bytes, {
                    headers: { "Content-Type": "image/png" },
                });
            }

            if (
                result instanceof ArrayBuffer ||
                ArrayBuffer.isView(result) ||
                result instanceof ReadableStream
            ) {
                return new Response(result, {
                    headers: { "Content-Type": "image/png" },
                });
            }

            return json(
                { debugType: typeof result, keys: result ? Object.keys(result) : null, result },
                502
            );
        } catch (err) {
            return json({ error: "Failed to generate image", details: err.message }, 500);
        }
    },
};

async function parseInput(request) {
    const contentType = request.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
        const form = await request.formData();
        const imageFile = form.get("image");
        const maskFile = form.get("mask");

        return {
            prompt: form.get("prompt")?.toString(),
            model: form.get("model")?.toString() || DEFAULT_MODEL,
            image: imageFile instanceof File ? new Uint8Array(await imageFile.arrayBuffer()) : undefined,
            mask: maskFile instanceof File ? new Uint8Array(await maskFile.arrayBuffer()) : undefined,
            strength: parseOptionalNumber(form.get("strength")),
            guidance: parseOptionalNumber(form.get("guidance")),
            num_steps: parseOptionalNumber(form.get("num_steps")),
            seed: parseOptionalNumber(form.get("seed")),
        };
    }

    const body = await request.json();
    return {
        prompt: body.prompt,
        model: body.model || DEFAULT_MODEL,
        image: body.image,
        mask: body.mask,
        strength: body.strength,
        guidance: body.guidance,
        num_steps: body.num_steps,
        seed: body.seed,
    };
}

function parseOptionalNumber(value) {
    if (value === null || value === undefined || value === "") return undefined;
    const num = Number(value);
    return Number.isFinite(num) ? num : undefined;
}

function toBytes(input) {
    if (input instanceof Uint8Array) return Array.from(input);
    if (Array.isArray(input)) return input;
    if (typeof input === "string") return Array.from(base64ToBytes(input));
    throw new Error("Unsupported image format");
}

function base64ToBytes(b64) {
    const clean = b64.replace(/^data:image\/\w+;base64,/, "");
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

function json(data, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: { "Content-Type": "application/json" },
    });
}
