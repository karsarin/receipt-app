import { Hono } from "hono";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import * as store from "./store.js";
import { extractReceipt } from "./upstage.js";

const app = new Hono()
  .use(
    "*",
    cors({
      origin: process.env.WEB_ORIGIN ?? "http://localhost:3000",
      allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
      allowHeaders: ["Content-Type", "Authorization"],
    }),
  )
  .onError((err, c) => {
    const status = err instanceof HTTPException ? err.status : 500;
    const message =
      err instanceof HTTPException
        ? err.message
        : err instanceof Error
          ? err.message
          : "internal error";
    if (status >= 500) console.error(err);
    return new Response(JSON.stringify({ error: message }), {
      status,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin":
          process.env.WEB_ORIGIN ?? "http://localhost:3000",
        Vary: "Origin",
      },
    });
  })
  .get("/health", (c) => c.json({ ok: true, ts: new Date().toISOString() }))

  // OCR: 영수증 이미지 → 구조화된 데이터
  .post("/receipts/ocr", async (c) => {
    const apiKey = process.env.UPSTAGE_API_KEY;
    if (!apiKey) {
      throw new HTTPException(500, { message: "UPSTAGE_API_KEY missing" });
    }
    const form = await c.req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      throw new HTTPException(400, { message: "file field required" });
    }
    const result = await extractReceipt(file, apiKey);
    return c.json(result);
  })

  .get("/receipts", async (c) => {
    const rows = await store.list();
    return c.json(rows);
  })

  .get("/receipts/:id", async (c) => {
    const row = await store.get(c.req.param("id"));
    if (!row) throw new HTTPException(404, { message: "not found" });
    return c.json(row);
  })

  .post("/receipts", async (c) => {
    const body = (await c.req.json()) as store.CreateInput;
    if (!body.merchant || !body.txAt || body.totalAmount == null) {
      throw new HTTPException(400, {
        message: "merchant, txAt, totalAmount required",
      });
    }
    const created = await store.create(body);
    return c.json(created, 201);
  })

  .patch("/receipts/:id", async (c) => {
    const id = c.req.param("id");
    const body = (await c.req.json()) as store.PatchInput;
    if (Object.keys(body).length === 0) {
      throw new HTTPException(400, { message: "no fields to update" });
    }
    const updated = await store.update(id, body);
    if (!updated) throw new HTTPException(404, { message: "not found" });
    return c.json(updated);
  })

  .delete("/receipts/:id", async (c) => {
    const id = c.req.param("id");
    const ok = await store.remove(id);
    if (!ok) throw new HTTPException(404, { message: "not found" });
    return c.json({ ok: true });
  });

export type AppType = typeof app;
export default app;
