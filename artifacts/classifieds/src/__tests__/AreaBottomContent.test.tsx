import { expect, it } from "vitest";
import { localizeSection } from "../components/AreaBottomContent";

it("localizes headings, nested text and area links while preserving city and external destinations", () => {
  const row = localizeSection({
    heading: "Gandhipuram guide",
    content_html: '<p><strong>gandhipuram</strong> <a href="https://www.vipnightqueens.com/escorts/gandhipuram?view=list#guide">Gandhipuram</a> <a href="/escorts/coimbatore">City</a> <a href="https://other.example/escorts/gandhipuram">External</a></p>',
  }, { area: "RS Puram", area_slug: "rs-puram", city_slug: "coimbatore" }, "https://vipnightqueens.com");
  expect(row.heading).toBe("RS Puram guide");
  expect(row.content_html).toContain("<strong>RS Puram</strong>");
  expect(row.content_html).toContain('href="/escorts/rs-puram?view=list#guide">RS Puram');
  expect(row.content_html).toContain('href="/escorts/coimbatore"');
  expect(row.content_html).toContain('href="https://other.example/escorts/gandhipuram"');
});
