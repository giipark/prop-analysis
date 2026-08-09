import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ErrorPage from "./error";

describe("application error boundaries", () => {
  it("retries a route segment with the Next.js 16 callback", () => {
    const retry = vi.fn();
    render(<ErrorPage error={Object.assign(new Error("failed"), { digest: "safe-id" })} retry={retry} />);
    fireEvent.click(screen.getByRole("button", { name: "다시 시도" }));
    expect(retry).toHaveBeenCalledOnce();
  });
});
