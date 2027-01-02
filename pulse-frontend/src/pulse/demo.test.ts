import { describe, expect, it, vi } from "vitest";

vi.mock("./apiClient", async importOriginal => ({
  ...await importOriginal<typeof import("./apiClient")>(),
  portfolioDemo: true,
}));

import { academyRepository, copyTradingRepository, portfolioRepository, tradingRepository } from "./repositories";
import { usePulseStore } from "./store";

describe("portfolio demo", () => {
  it("keeps lesson progress after fetching courses again", async () => {
    const [course] = await academyRepository.getCourses();
    await academyRepository.completeLesson(course.id, course.completed);
    const [updated] = await academyRepository.getCourses();
    expect(updated.completed).toBe(course.completed + 1);
    await expect(academyRepository.completeLesson(course.id, course.completed)).rejects.toThrow();
  });

  it("keeps fixed sizing until the user stops following", async () => {
    const settings = { mode: "FIXED" as const, fixedAmount: 50, maxLoss: 100, maxPositionSize: 0.2 };
    await copyTradingRepository.followTrader("demo", settings);
    const [copy] = await copyTradingRepository.subscriptions();
    expect(copy).toMatchObject(settings);
    await copyTradingRepository.unfollow(copy.id);
    expect(await copyTradingRepository.subscriptions()).toEqual([]);
  });

  it("releases margin and books net profit when closing the demo position", async () => {
    const [position] = usePulseStore.getState().positions;
    const before = await portfolioRepository.getSummary();
    await tradingRepository.closePosition(position.id);
    const after = await portfolioRepository.getSummary();
    expect(after.marginUsed).toBe(0);
    expect(after.balance).toBeCloseTo(before.equity - 2 * position.quantity);
    expect(await portfolioRepository.getStats()).toMatchObject({ closedTrades: 1, winRate: 100, profitFactor: null });
  });
});
