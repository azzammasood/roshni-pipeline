import { expect, test } from "vitest";
import national from "../../fixtures/v1/national.json";
import type { National } from "@/types/v1";
import { nationalAverage } from "./nationalAverage";

const row = (company: string, fiscal_year: string, reported_hours_per_day: number) =>
  ({ company, fiscal_year, reported_hours_per_day }) as National["series"][number];

test("the NEPRA figures on file give 3.2 hours for 2024-25, over ten companies", () => {
  expect(nationalAverage(national.data.series as National["series"])).toEqual({
    year: "2024-25",
    hours: 3.2,
    companies: 10,
  });
});

test("a year some companies have not reported yet is not used", () => {
  const series = [row("A", "2023-24", 1), row("B", "2023-24", 2), row("A", "2024-25", 9)];
  expect(nationalAverage(series)).toEqual({ year: "2023-24", hours: 1.5, companies: 2 });
});

test("no rows, no average", () => expect(nationalAverage([])).toBeNull());
