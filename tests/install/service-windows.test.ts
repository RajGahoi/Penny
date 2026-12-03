import { describe, expect, it } from "vitest";
import { parseNetstat } from "../../scripts/service/windows.mjs";

const line = (local: string, state = "LISTENING") =>
  `  TCP    ${local}          0.0.0.0:0              ${state}       4242`;

describe("parseNetstat", () => {
  it("accepts only a loopback listener on the exact port", () => {
    expect(parseNetstat(line("127.0.0.1:41234"), 41234)).toEqual({
      listening: true,
      onLoopback: true,
      onWildcard: false,
    });
  });

  it("does not confuse a longer port with the configured one", () => {
    expect(parseNetstat(line("127.0.0.1:412340"), 41234)).toEqual({
      listening: false,
      onLoopback: false,
      onWildcard: false,
    });
    expect(parseNetstat(line("127.0.0.1:4123"), 41234)).toEqual({
      listening: false,
      onLoopback: false,
      onWildcard: false,
    });
  });

  it("reports a wildcard IPv4 or IPv6 bind as exposed", () => {
    expect(parseNetstat(line("0.0.0.0:41234"), 41234)).toEqual({
      listening: true,
      onLoopback: false,
      onWildcard: true,
    });
    expect(parseNetstat(line("[::]:41234"), 41234)).toEqual({
      listening: true,
      onLoopback: false,
      onWildcard: true,
    });
  });

  it("treats IPv6 loopback and IPv4-mapped loopback as loopback", () => {
    expect(parseNetstat(line("[::1]:41234"), 41234).onLoopback).toBe(true);
    expect(parseNetstat(line("[::ffff:127.0.0.1]:41234"), 41234).onLoopback).toBe(true);
  });

  it("ignores non-listening rows and a LAN address is exposed", () => {
    expect(parseNetstat(line("127.0.0.1:41234", "ESTABLISHED"), 41234).listening).toBe(false);
    expect(parseNetstat(line("192.168.1.7:41234"), 41234)).toEqual({
      listening: true,
      onLoopback: false,
      onWildcard: true,
    });
  });

  it("survives empty or malformed output", () => {
    expect(parseNetstat("", 41234)).toEqual({
      listening: false,
      onLoopback: false,
      onWildcard: false,
    });
    expect(parseNetstat("garbage\nLISTENING", 41234).listening).toBe(false);
  });
});
