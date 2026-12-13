// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import Page from "../src/app/page";

void React;

const MSG_NUMBER = "Enter a number such as 12.5";
const MSG_COMMA = "Use a dot as the decimal separator, for example 1.5";
const MSG_NEGATIVE = "Distance cannot be negative";
const MSG_MAX = "Enter a distance of at most 1,000,000,000,000";
const ALL_MESSAGES = [MSG_NUMBER, MSG_COMMA, MSG_NEGATIVE, MSG_MAX];

afterEach(cleanup);

function setup() {
  render(<Page />);
  const field = screen.getByLabelText("Distance") as HTMLInputElement;
  const result = document.querySelector('[aria-live="polite"]');
  if (!result) throw new Error('no aria-live="polite" result region rendered');
  return { field, result };
}

function type(field: HTMLInputElement, value: string) {
  fireEvent.change(field, { target: { value } });
}

function chooseDirection(name: "km → mi" | "mi → km") {
  const radio = screen.queryByRole("radio", { name });
  if (radio) {
    fireEvent.click(radio);
    return;
  }
  const select = screen.getByRole("combobox") as HTMLSelectElement;
  const option = Array.from(select.options).find((o) => o.textContent?.trim() === name);
  if (!option) throw new Error(`no direction option "${name}"`);
  fireEvent.change(select, { target: { value: option.value } });
}

function isDefaultSelected(name: string): boolean {
  const radio = screen.queryByRole("radio", { name });
  if (radio) return (radio as HTMLInputElement).checked;
  const select = screen.getByRole("combobox") as HTMLSelectElement;
  return select.options[select.selectedIndex]?.textContent?.trim() === name;
}

function expectNoError(field: HTMLInputElement) {
  for (const m of ALL_MESSAGES) expect(screen.queryByText(m)).toBeNull();
  expect(field.hasAttribute("aria-invalid")).toBe(false);
}

function expectError(field: HTMLInputElement, result: Element, message: string) {
  const el = screen.getByText(message);
  expect(field.getAttribute("aria-invalid")).toBe("true");
  expect(el.id).not.toBe("");
  expect((field.getAttribute("aria-describedby") ?? "").split(/\s+/)).toContain(el.id);
  expect(result.isConnected).toBe(true);
  expect(result.textContent?.trim()).toBe("");
}

describe("converter page", () => {
  it("AC-1: initial page has heading, Distance text field, km → mi default, empty result, no error", () => {
    const { field, result } = setup();
    expect(screen.getByRole("heading", { level: 1 })).toBeTruthy();
    expect(field.getAttribute("type")).toBe("text");
    expect(field.getAttribute("inputmode")).toBe("decimal");
    expect(isDefaultSelected("km → mi")).toBe(true);
    expect(result.textContent?.trim()).toBe("");
    expectNoError(field);
  });

  it("AC-2: km → mi converts live for 100, ' 100 ' and .5", () => {
    const { field, result } = setup();
    type(field, "100");
    expect(result.textContent?.trim()).toBe("62.137 mi");
    type(field, " 100 ");
    expect(result.textContent?.trim()).toBe("62.137 mi");
    type(field, ".5");
    expect(result.textContent?.trim()).toBe("0.311 mi");
  });

  it("AC-3: mi → km converts 10 to 16.093 km", () => {
    const { field, result } = setup();
    chooseDirection("mi → km");
    type(field, "10");
    expect(result.textContent?.trim()).toBe("16.093 km");
  });

  it("AC-4: switching direction re-converts the entered value", () => {
    const { field, result } = setup();
    type(field, "100");
    expect(result.textContent?.trim()).toBe("62.137 mi");
    chooseDirection("mi → km");
    expect(result.textContent?.trim()).toBe("160.934 km");
    expect(field.value).toBe("100");
  });

  it("AC-7: empty or whitespace-only input shows no result and no error in both directions", () => {
    const { field, result } = setup();
    for (const dir of ["km → mi", "mi → km"] as const) {
      chooseDirection(dir);
      for (const v of ["5", "", "   "]) type(field, v);
      expect(result.isConnected).toBe(true);
      expect(result.textContent?.trim()).toBe("");
      expectNoError(field);
    }
  });

  it("AC-8: non-numeric input shows 'Enter a number such as 12.5' linked via aria-describedby", () => {
    const { field, result } = setup();
    for (const dir of ["km → mi", "mi → km"] as const) {
      chooseDirection(dir);
      for (const v of ["abc", "12abc", "1.2.3", "1e3", "0x10", "Infinity", "NaN", "1,000", "-abc", "."]) {
        type(field, v);
        expectError(field, result, MSG_NUMBER);
      }
    }
  });

  it("AC-9: comma decimals show the dot-separator message", () => {
    const { field, result } = setup();
    for (const dir of ["km → mi", "mi → km"] as const) {
      chooseDirection(dir);
      for (const v of ["1,5", "12,50"]) {
        type(field, v);
        expectError(field, result, MSG_COMMA);
      }
    }
  });

  it("AC-10: negatives are rejected; -0 is accepted as 0 mi", () => {
    const { field, result } = setup();
    for (const v of ["-5", "-0.5"]) {
      type(field, v);
      expectError(field, result, MSG_NEGATIVE);
    }
    type(field, "-0");
    expectNoError(field);
    expect(result.textContent?.trim()).toBe("0 mi");
  });

  it("AC-11: values above 1e12 are rejected; exactly 1e12 is accepted", () => {
    const { field, result } = setup();
    for (const dir of ["km → mi", "mi → km"] as const) {
      chooseDirection(dir);
      for (const v of ["1000000000001", "1000000000000.5"]) {
        type(field, v);
        expectError(field, result, MSG_MAX);
      }
      type(field, "1000000000000");
      expectNoError(field);
      expect(result.textContent?.trim()).not.toBe("");
    }
  });

  it("AC-12: correcting invalid input clears the error and shows the result", () => {
    const { field, result } = setup();
    type(field, "abc");
    expectError(field, result, MSG_NUMBER);
    type(field, "5");
    expectNoError(field);
    expect(result.textContent?.trim()).toBe("3.107 mi");
  });
});
