import { describe, expect, it } from "vitest";
import { parsePensionReportCsv } from "@/lib/pension-report-csv";

const header =
  "asOf,member,source,totalSavings,type,name,provider,policyNumber,balance,feeDeposit,feeBalance,employer,status,joinDate,lastDeposit,regularDeposit,insuredSalary,expectedAnnuity,expectedAnnuityWithDeposits";

describe("parsePensionReportCsv", () => {
  it("turns rows into the same report shape as the JSON import", () => {
    const report = parsePensionReportCsv(
      [
        header,
        "2026-06-30,דנה,CSV,150000,pension,קרן פנסיה,מגדל,12345,100000,1.5,0.15,סופר טק,active,2018-01-01,2026-06-01,1500,12000,4500,4300",
        "2026-06-30,דנה,CSV,150000,keren_hishtalmut,השתלמות,הראל,67890,50000,1,0.1,סופר טק,active,2020-01-01,2026-06-01,500,,,",
      ].join("\n"),
    );

    expect(typeof report).not.toBe("string");
    if (typeof report === "string") return;
    expect(report.products).toHaveLength(2);
    expect(report.products[0]).toMatchObject({
      type: "pension",
      name: "קרן פנסיה",
      provider: "מגדל",
      balance: 100000,
      feeDeposit: 1.5,
    });
    expect(report.products[1]).toMatchObject({
      type: "keren_hishtalmut",
      balance: 50000,
      feeBalance: 0.1,
    });
    expect(report.totalSavings).toBe(150000);
  });

  it("requires the header and a product row", () => {
    expect(parsePensionReportCsv("asOf,totalSavings\n2026-06-30,0")).toContain("missing");
    expect(parsePensionReportCsv(`${header}\n`)).toContain("at least one product row");
  });

  it("keeps the report total check", () => {
    const report = parsePensionReportCsv(
      [header, "2026-06-30,דנה,CSV,999999,pension,קרן פנסיה,מגדל,12345,100000,1.5,0.15,,,,,,"].join(
        "\n",
      ),
    );
    expect(typeof report).toBe("string");
    expect(report).toContain("check the extraction");
  });

  it("refuses rows with a different asOf or total", () => {
    const report = parsePensionReportCsv(
      [
        header,
        "2026-06-30,דנה,CSV,150000,pension,קרן פנסיה,מגדל,12345,100000,1.5,0.15,,,,,,",
        "2026-05-31,דנה,CSV,150000,pension,קרן פנסיה,מגדל,12345,100000,1.5,0.15,,,,,,",
      ].join("\n"),
    );
    expect(typeof report).toBe("string");
    expect(report).toContain("row 3");
  });
});
