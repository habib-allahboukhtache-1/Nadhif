import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "@/components/ui/button";
import { SeverityBadge, StatusBadge } from "@/components/ui/badge";

describe("Button", () => {
  it("renders an accessible native button", () => {
    render(<Button>Report a site</Button>);
    const button = screen.getByRole("button", { name: "Report a site" });
    expect(button).toBeInTheDocument();
    expect(button).toBeEnabled();
  });

  it("supports asChild rendering as a link", () => {
    render(
      <Button asChild variant="secondary">
        <a href="#map">Explore map</a>
      </Button>,
    );
    const link = screen.getByRole("link", { name: "Explore map" });
    expect(link).toHaveAttribute("href", "#map");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("reflects the disabled state", () => {
    render(<Button disabled>Save</Button>);
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });
});

describe("Badges", () => {
  it("renders a severity badge with the level color token", () => {
    render(<SeverityBadge level={4} label="High" />);
    const badge = screen.getByText("High");
    expect(badge).toHaveStyle({ color: "var(--severity-4)" });
  });

  it("renders a status badge label", () => {
    render(<StatusBadge status="claimed" label="Claimed" />);
    expect(screen.getByText("Claimed")).toBeInTheDocument();
  });
});
