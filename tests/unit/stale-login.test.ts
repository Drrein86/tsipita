import { describe, expect, it } from "vitest";

import { extractStaleLoginCredentials } from "@/lib/auth/stale-login";

describe("extractStaleLoginCredentials", () => {
  it("reads React Server Action field names from a stale login page", () => {
    const form = new FormData();
    form.set("1_$ACTION_ID_60d992861533e4e30673cf72378f51b2524a5fb702", "");
    form.set("1_email", "owner@example.com");
    form.set("1_password", "secret-pass-1");
    form.set("0", '["$@1"]');
    expect(extractStaleLoginCredentials(form)).toEqual({
      email: "owner@example.com",
      password: "secret-pass-1",
    });
  });

  it("reads plain field names", () => {
    const form = new FormData();
    form.set("email", "owner@example.com");
    form.set("password", "secret-pass-1");
    expect(extractStaleLoginCredentials(form)?.email).toBe("owner@example.com");
  });

  it("returns null when credentials are missing", () => {
    const form = new FormData();
    form.set("1_email", "owner@example.com");
    expect(extractStaleLoginCredentials(form)).toBeNull();
  });
});
