import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const testDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "steplux-auth-test-"));
process.env.MOCK_DATA_DIR = testDataDir;
process.env.OTP_BYPASS_CODE = "000000";

async function run() {
  const { OTPRepository, RefreshSessionRepository } = await import("../models/authModel");

  await OTPRepository.create({
    userId: "user_1",
    email: "jane@example.com",
    purpose: "email_verification",
    code: "111222",
    ttlMinutes: 5,
  });

  assert.equal(
    await OTPRepository.verify({
      email: "jane@example.com",
      purpose: "email_verification",
      code: "111222",
    }),
    true,
    "fresh OTP should verify"
  );

  assert.equal(
    await OTPRepository.verify({
      email: "jane@example.com",
      purpose: "email_verification",
      code: "111222",
    }),
    false,
    "consumed OTP should not be reusable"
  );

  await OTPRepository.create({
    userId: "user_1",
    email: "jane@example.com",
    purpose: "password_reset",
    code: "333444",
    ttlMinutes: -1,
  });

  assert.equal(
    await OTPRepository.verify({
      email: "jane@example.com",
      purpose: "password_reset",
      code: "333444",
    }),
    false,
    "expired OTP should fail"
  );

  const refreshToken = "refresh-token-for-test";
  const session = await RefreshSessionRepository.create({
    id: "sess_test",
    userId: "user_1",
    rawToken: refreshToken,
    ttlDays: 30,
    ipAddress: "127.0.0.1",
    userAgent: "node-test",
    deviceName: "node-test",
  });

  assert.equal(await RefreshSessionRepository.matches(session, refreshToken), true);
  assert.equal(RefreshSessionRepository.revoke("sess_test", "unit_test"), true);

  const revokedSession = RefreshSessionRepository.getById("sess_test");
  assert.ok(revokedSession?.revokedAt, "revoked session should have revokedAt");
  assert.equal(await RefreshSessionRepository.matches(revokedSession!, refreshToken), false);
}

run()
  .then(() => {
    fs.rmSync(testDataDir, { recursive: true, force: true });
    console.log("Auth repository tests passed.");
  })
  .catch((error) => {
    fs.rmSync(testDataDir, { recursive: true, force: true });
    console.error(error);
    process.exit(1);
  });
