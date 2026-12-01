import { describe, expect, it } from "vitest"

import { checkOptions, COMMAND_LIMIT, DEFAULT_OPTIONS } from "./options"

const ok = (value: unknown) => {
  const checked = checkOptions(value)
  if (!checked.ok) {
    throw new Error(checked.problem)
  }
  return checked.options
}
const problem = (value: unknown) => {
  const checked = checkOptions(value)
  return checked.ok ? "" : checked.problem
}

describe("what the user may choose", () => {
  it("is the system's own when nothing is chosen", () => {
    expect(ok(undefined)).toEqual(DEFAULT_OPTIONS)
    expect(ok(null)).toEqual(DEFAULT_OPTIONS)
    expect(ok({})).toEqual({ command: "", attempts: null, error: 1, timeout: null, tokens: null })
  })

  it("takes the command, the attempts and the error, and drops everything else", () => {
    expect(ok({ command: "pytest -x", attempts: 3, error: 2, apply: true, path: "/" })).toEqual({
      command: "pytest -x",
      attempts: 3,
      error: 2,
      timeout: null,
      tokens: null,
    })
  })

  it("cleans the space around the command", () => {
    expect(ok({ command: "  python -m pytest tests  " }).command).toBe("python -m pytest tests")
    expect(ok({ command: "   " }).command).toBe("")
  })

  it("takes numbers written in a field", () => {
    expect(ok({ attempts: "4", error: "2" })).toMatchObject({ attempts: 4, error: 2 })
    expect(ok({ attempts: "" }).attempts).toBeNull()
  })

  it("accepts the limits and refuses what is just beyond them", () => {
    expect(ok({ attempts: 1 }).attempts).toBe(1)
    expect(ok({ attempts: 10 }).attempts).toBe(10)
    expect(problem({ attempts: 0 })).toContain("from 1 to 10")
    expect(problem({ attempts: 11 })).toContain("from 1 to 10")
    expect(ok({ error: 100 }).error).toBe(100)
    expect(problem({ error: 0 })).toContain("from 1 to 100")
    expect(problem({ error: 101 })).toContain("from 1 to 100")
    expect(ok({ command: `p${"x".repeat(COMMAND_LIMIT - 1)}` }).command).toHaveLength(COMMAND_LIMIT)
    expect(problem({ command: `p${"x".repeat(COMMAND_LIMIT)}` })).toContain("at most 200")
  })

  it.each([
    ["an option", "--json"],
    ["a short option", "-x"],
    ["two lines", "pytest\nrm -rf /"],
    ["a carriage return inside", "pytest\rx"],
    ["a null character", "pytest\u0000"],
    ["a tab", "pytest\tx"],
    ["the delete character", "pytest\u007f"],
  ])("refuses a command that is %s", (_what, command) => {
    expect(problem({ command })).toContain("one line")
  })

  it.each([
    ["a text for the attempts", { attempts: "many" }],
    ["decimals for the attempts", { attempts: 2.5 }],
    ["a negative number of attempts", { attempts: -1 }],
    ["an exponent for the attempts", { attempts: "1e1" }],
    ["a number with a sign", { attempts: "+3" }],
    ["a boolean for the error", { error: true }],
    ["a text for the error", { error: "first" }],
    ["a list for the attempts", { attempts: [3] }],
    ["a command that is not text", { command: ["pytest"] }],
  ])("refuses %s", (_what, value) => {
    expect(problem(value)).not.toBe("")
  })

  it("takes a time limit and a token limit, empty meaning the system's own", () => {
    expect(ok({ timeout: 90, tokens: 20_000 })).toMatchObject({ timeout: 90, tokens: 20_000 })
    expect(ok({ timeout: " 90 ", tokens: "20000" })).toMatchObject({ timeout: 90, tokens: 20_000 })
    expect(ok({ timeout: "", tokens: "  " })).toMatchObject({ timeout: null, tokens: null })
    expect(ok({ timeout: null, tokens: null })).toMatchObject({ timeout: null, tokens: null })
  })

  it("accepts the limits of the time and the tokens and refuses what is just beyond them", () => {
    expect(ok({ timeout: 1 }).timeout).toBe(1)
    expect(ok({ timeout: 3600 }).timeout).toBe(3600)
    expect(problem({ timeout: 0 })).toContain("from 1 to 3600")
    expect(problem({ timeout: 3601 })).toContain("from 1 to 3600")
    expect(ok({ tokens: 1000 }).tokens).toBe(1000)
    expect(ok({ tokens: 1_000_000 }).tokens).toBe(1_000_000)
    expect(problem({ tokens: 999 })).toContain("from 1000 to 1000000")
    expect(problem({ tokens: 1_000_001 })).toContain("from 1000 to 1000000")
  })

  it.each([
    ["a text for the time limit", { timeout: "soon" }],
    ["decimals for the time limit", { timeout: 2.5 }],
    ["a negative time limit", { timeout: -1 }],
    ["an exponent for the time limit", { timeout: "1e2" }],
    ["a boolean for the time limit", { timeout: true }],
    ["a list for the time limit", { timeout: [30] }],
    ["a text for the token limit", { tokens: "many" }],
    ["decimals for the token limit", { tokens: 1000.5 }],
    ["an exponent for the token limit", { tokens: "1e5" }],
    ["an object for the token limit", { tokens: { max: 5000 } }],
  ])("refuses %s", (_what, value) => {
    expect(problem(value)).not.toBe("")
  })

  it("refuses choices that are not a list of choices", () => {
    for (const value of ["pytest", 3, true, ["pytest"]]) {
      expect(problem(value)).toBe("The options are not a list of choices.")
    }
  })
})
