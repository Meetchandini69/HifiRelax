import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import { createTestApp } from "./helpers/app.js";
import { pool } from "@workspace/db";

const JWT_SECRET = process.env.SESSION_SECRET || "fallback-secret-change-me";
const app = createTestApp();
const mockQuery = vi.mocked(pool.query);

function adminToken() {
  return jwt.sign({ id: 1, role: "admin" }, JWT_SECRET, { expiresIn: "1h" });
}
function userToken() {
  return jwt.sign({ id: 2, role: "user" }, JWT_SECRET, { expiresIn: "1h" });
}

beforeEach(() => {
  mockQuery.mockReset();
});

describe("GET /api/classifieds/page-content (public)", () => {
  it("returns null when page_key is missing", async () => {
    const res = await request(app).get("/api/classifieds/page-content");
    expect(res.status).toBe(200);
    expect(res.body).toBeNull();
  });

  it("returns null when page_key has no content", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [] } as any);
    const res = await request(app).get("/api/classifieds/page-content?page_key=area_nonexistent");
    expect(res.status).toBe(200);
    expect(res.body).toBeNull();
  });

  it("returns editable locality copy with localized keywords and internal destinations", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [{
      template_area: "RS Puram", template_slug: "rs-puram", id: 9,
      meta_title: "Gandhipuram guide", faq_json: [{ q: "Where in Gandhipuram?", a: "Gandhipuram" }],
      content_sections: [{ placement: "sidebar", heading: "Gandhipuram guide",
        content_html: '<a href="/escorts/coimbatore/gandhipuram?view=list#guide">Gandhipuram</a><a href="https://example.org/escorts/gandhipuram">External</a>' }],
    }] } as any);
    const { body } = await request(app).get("/api/classifieds/page-content?page_key=area_rs-puram").expect(200);
    expect(body.page_key).toBe("area_rs-puram");
    expect(body.id).toBeUndefined();
    expect(body.meta_title).toBe("RS Puram guide");
    expect(body.faq_json[0].a).toBe("RS Puram");
    expect(body.content_sections[0].heading).toBe("RS Puram guide");
    expect(body.content_sections[0].content_html).toContain('href="/escorts/rs-puram?view=list#guide"');
    expect(body.content_sections[0].content_html).toContain('href="https://example.org/escorts/gandhipuram"');
  });

  it.each([
    ["area_adyar", "Adyar", "adyar", "Adyar, Chennai"],
    ["city_chennai", "Chennai", "chennai", "Chennai"],
  ])("localizes inherited content for %s", async (key, area, slug, heading) => {
    mockQuery.mockResolvedValueOnce({ rows: [{
      template_area: area, template_slug: slug, template_city: "Chennai", template_city_slug: "chennai",
      content_heading: "Gandhipuram, Coimbatore",
      content_html: '<a href="/escorts/coimbatore#areas">Coimbatore</a>',
    }] } as any);
    const { body } = await request(app).get("/api/classifieds/page-content").query({ page_key: key }).expect(200);
    expect(body.content_heading).toBe(heading);
    expect(body.page_type).toBe(key.split("_")[0]);
    expect(body.content_html).toContain('href="/escorts/chennai#areas"');
  });

  it("returns content for a known page_key", async () => {
    const mockContent = {
      id: 1, page_key: "area_peelamedu", page_type: "area",
      content_heading: "Escorts in Peelamedu",
      content_html: "<p>Great escorts here</p>",
      faq_json: [{ q: "Q1", a: "A1" }],
    };
    mockQuery.mockResolvedValueOnce({ rows: [mockContent] } as any);
    const res = await request(app).get("/api/classifieds/page-content?page_key=area_peelamedu");
    expect(res.status).toBe(200);
    expect(res.body.content_heading).toBe("Escorts in Peelamedu");
    expect(res.body.faq_json).toHaveLength(1);
  });
});

describe("POST /api/classifieds/page-content/admin/upsert", () => {
  it("returns 401 without auth", async () => {
    const res = await request(app).post("/api/classifieds/page-content/admin/upsert").send({
      page_key: "area_test",
    });
    expect(res.status).toBe(401);
  });

  it("returns 403 for non-admin user", async () => {
    const res = await request(app)
      .post("/api/classifieds/page-content/admin/upsert")
      .set("Authorization", `Bearer ${userToken()}`)
      .send({ page_key: "area_test" });
    expect(res.status).toBe(403);
  });

  it("returns 400 if page_key is missing", async () => {
    const res = await request(app)
      .post("/api/classifieds/page-content/admin/upsert")
      .set("Authorization", `Bearer ${adminToken()}`)
      .send({ content_heading: "No Key" });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/page_key/i);
  });

  it("upserts and returns the page content record", async () => {
    const mockRecord = {
      id: 5, page_key: "area_peelamedu", page_type: "area",
      content_heading: "Escorts in Peelamedu",
      content_html: "<p>Content</p>",
      faq_json: [],
    };
    mockQuery.mockResolvedValueOnce({ rows: [mockRecord] } as any);
    const res = await request(app)
      .post("/api/classifieds/page-content/admin/upsert")
      .set("Authorization", `Bearer ${adminToken()}`)
      .send({
        page_key: "area_peelamedu",
        page_type: "area",
        content_heading: "Escorts in Peelamedu",
        content_html: "<p>Content</p>",
        faq_json: [],
      });
    expect(res.status).toBe(200);
    expect(res.body.page_key).toBe("area_peelamedu");
    expect(res.body.content_heading).toBe("Escorts in Peelamedu");
  });

  it("defaults faq_json to empty array when not provided", async () => {
    const mockRecord = { id: 6, page_key: "state_tamilnadu", faq_json: [] };
    mockQuery.mockResolvedValueOnce({ rows: [mockRecord] } as any);
    const res = await request(app)
      .post("/api/classifieds/page-content/admin/upsert")
      .set("Authorization", `Bearer ${adminToken()}`)
      .send({ page_key: "state_tamilnadu" });
    expect(res.status).toBe(200);
    const call = mockQuery.mock.calls[0];
    expect(call[1]).toContain("[]");
  });

  it("rejects custom pages with invalid URL slugs", async () => {
    const res = await request(app)
      .post("/api/classifieds/page-content/admin/upsert")
      .set("Authorization", `Bearer ${adminToken()}`)
      .send({ page_key: "custom_Privacy", page_type: "custom", page_name: "Privacy", slug_ref: "Privacy" });
    expect(res.status).toBe(400);
    expect(mockQuery).not.toHaveBeenCalled();
  });

  it("creates a custom page with a valid slug", async () => {
    mockQuery.mockResolvedValueOnce({
      rows: [{ id: 7, page_key: "custom_privacy-policy", page_type: "custom", page_name: "Privacy Policy", slug_ref: "privacy-policy" }],
    } as any);
    const res = await request(app)
      .post("/api/classifieds/page-content/admin/upsert")
      .set("Authorization", `Bearer ${adminToken()}`)
      .send({
        page_key: "custom_privacy-policy",
        page_type: "custom",
        page_name: "Privacy Policy",
        slug_ref: "privacy-policy",
      });
    expect(res.status).toBe(200);
    expect(res.body.slug_ref).toBe("privacy-policy");
    expect(mockQuery.mock.calls[0][1]).toContain("custom_privacy-policy");
  });
  it("stores custom page metadata and sanitizes HTML source", async () => {
    mockQuery.mockResolvedValueOnce({
      rows: [{
        id: 8, page_key: "custom_terms", page_type: "custom", page_name: "Terms", slug_ref: "terms",
        content_html: "<section><p>Safe</p></section>",
        content_sections: [{ content_html: "<h2>More</h2>" }],
        meta_title: "Terms of service", meta_description: "Terms for using the site.",
      }],
    } as any);
    const res = await request(app)
      .post("/api/classifieds/page-content/admin/upsert")
      .set("Authorization", `Bearer ${adminToken()}`)
      .send({
        page_key: "custom_terms", page_type: "custom", page_name: "Terms", slug_ref: "terms",
        content_html: '<section><p onclick="bad()">Safe</p><script>bad()</script></section>',
        content_sections: [{ content_html: "<h2>More</h2>" }],
        meta_title: "Terms of service", meta_description: "Terms for using the site.",
      });
    expect(res.status).toBe(200);
    expect(res.body.meta_title).toBe("Terms of service");
    expect(res.body.content_html).toBe("<section><p>Safe</p></section>");
    expect(mockQuery.mock.calls[0][0]).toContain("meta_title, meta_description");
    expect(mockQuery.mock.calls[0][1]).toContain("Terms of service");
    expect(mockQuery.mock.calls[0][1]).not.toContain('<script>bad()</script>');
  });
});

describe("GET /api/classifieds/page-content/admin/list", () => {
  it("returns 401 without auth", async () => {
    const res = await request(app).get("/api/classifieds/page-content/admin/list");
    expect(res.status).toBe(401);
  });

  it("returns all page content records for admin", async () => {
    mockQuery.mockResolvedValueOnce({
      rows: [
        { id: 1, page_key: "listings_all" },
        { id: 2, page_key: "state_tamilnadu" },
      ],
    } as any);
    const res = await request(app)
      .get("/api/classifieds/page-content/admin/list")
      .set("Authorization", `Bearer ${adminToken()}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
  });
});

describe("GET /api/classifieds/page-content/admin/all-pages", () => {
  it("includes custom pages for the footer page picker", async () => {
    mockQuery
      .mockResolvedValueOnce({ rows: [] } as any)
      .mockResolvedValueOnce({ rows: [] } as any)
      .mockResolvedValueOnce({
        rows: [{ page_key: "custom_privacy-policy", page_type: "custom", page_name: "Privacy Policy", slug_ref: "privacy-policy", faq_json: [] }],
      } as any);
    const res = await request(app)
      .get("/api/classifieds/page-content/admin/all-pages")
      .set("Authorization", `Bearer ${adminToken()}`);
    expect(res.status).toBe(200);
    expect(res.body).toContainEqual(expect.objectContaining({
      page_type: "custom",
      page_name: "Privacy Policy",
      slug_ref: "privacy-policy",
    }));
  });
});

describe("DELETE /api/classifieds/page-content/admin/:id", () => {
  it("returns 403 for non-admin", async () => {
    const res = await request(app)
      .delete("/api/classifieds/page-content/admin/1")
      .set("Authorization", `Bearer ${userToken()}`);
    expect(res.status).toBe(403);
  });

  it("deletes a page content record", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [] } as any);
    const res = await request(app)
      .delete("/api/classifieds/page-content/admin/1")
      .set("Authorization", `Bearer ${adminToken()}`);
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});
