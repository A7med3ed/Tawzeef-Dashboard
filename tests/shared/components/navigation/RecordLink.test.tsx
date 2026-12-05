import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it } from "vitest";
import { BackLink, DetailLink } from "@/shared/components/navigation/RecordLink";

afterEach(cleanup);
it("uses consistent accessible links with directional arrows", () => {
  render(<MemoryRouter><DetailLink to="/admin/users/1">Inspect</DetailLink><BackLink to="/admin/users">Back to users</BackLink></MemoryRouter>);
  expect(screen.getByRole("link", { name: "Inspect" }).querySelector(".lucide-arrow-right")).toHaveAttribute("aria-hidden", "true");
  expect(screen.getByRole("link", { name: "Back to users" }).querySelector(".lucide-arrow-left")).toHaveAttribute("aria-hidden", "true");
});
