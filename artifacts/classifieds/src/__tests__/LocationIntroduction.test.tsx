import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import LocationIntroduction from "../components/LocationIntroduction";

const place = { area: "RS Puram", city: "Coimbatore", state: "Tamil Nadu", listing_count: 3, verified_count: 1, popular_services: ["Massage"] };

it("uses local totals and the guide range for an area", () => {
  render(<LocationIntroduction place={place} />);
  expect(screen.getByText(/Browse 3 RS Puram/)).toHaveTextContent("1 verified profile includes photos");
  expect(screen.getByText("Massage").tagName).toBe("STRONG");
  expect(screen.getByText(/local price guide/)).toHaveTextContent("₹3,000–₹5,000");
});

it("expands a saved Top section in place of the default", () => {
  render(<LocationIntroduction place={place} contentPlacement="top" content_sections={[
    { placement: "top", content_html: "<p>{{area}} has <strong>{{profileCount}}</strong> profiles.</p>" }
  ]} />);
  expect(screen.getByText(/RS Puram has/)).toHaveTextContent("RS Puram has 3 profiles.");
  expect(screen.queryByText(/local price guide/)).toBeNull();
});

it("totals state listings across cities without area pricing", () => {
  render(<LocationIntroduction place={{ state: "Tamil Nadu", cities: [{ listing_count: "2" }, { listing_count: "8" }] }} />);
  expect(screen.getByText(/Explore the VNQ directory/)).toHaveTextContent("10 profiles");
  expect(screen.queryByText(/per hour/)).toBeNull();
});
