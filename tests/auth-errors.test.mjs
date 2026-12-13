import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getEmailRateLimitMessage,
  isEmailSendRateLimited,
  parseEmailRateLimitSeconds,
} from "../src/lib/auth-errors.ts";

describe("parseEmailRateLimitSeconds", () => {
  it("reads the seconds from a Supabase rate-limit message", () => {
    assert.equal(
      parseEmailRateLimitSeconds(
        "For security purposes, you can only request this after 42 seconds.",
      ),
      42,
    );
  });

  it("falls back to 60 when the message has no number", () => {
    assert.equal(
      parseEmailRateLimitSeconds("Too many requests. Try again later."),
      60,
    );
  });

  it("falls back to 60 for empty or missing messages", () => {
    assert.equal(parseEmailRateLimitSeconds(""), 60);
    assert.equal(parseEmailRateLimitSeconds(null), 60);
    assert.equal(parseEmailRateLimitSeconds(undefined), 60);
  });
});

describe("getEmailRateLimitMessage", () => {
  it("uses the live countdown seconds", () => {
    assert.equal(
      getEmailRateLimitMessage(42),
      "We've just sent you an email. You can ask for another in 42s.",
    );
  });
});

describe("isEmailSendRateLimited", () => {
  it("prefers over_email_send_rate_limit and 429", () => {
    assert.equal(
      isEmailSendRateLimited({ code: "over_email_send_rate_limit" }),
      true,
    );
    assert.equal(isEmailSendRateLimited({ status: 429 }), true);
    assert.equal(isEmailSendRateLimited({ message: "ok" }), false);
  });
});
