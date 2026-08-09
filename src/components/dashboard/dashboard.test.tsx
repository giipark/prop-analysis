import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DailyPnlChart } from "./daily-pnl-chart";

describe("dashboard charts", () => {
  it("renders an explanatory empty state", () => {
    render(<DailyPnlChart data={[]} />);
    expect(screen.getByText("선택한 조건에 해당하는 매매 데이터가 없습니다.")).toBeInTheDocument();
  });
});
