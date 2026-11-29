// Simple input validators for beginner-friendly backend.

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function isValidEmail(email) {
  if (typeof email !== "string") return false;
  // Basic email regex (sufficient for beginner projects)
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function isValidPhone(phone) {
  if (typeof phone !== "string") return false;
  return phone.replace(/\D/g, "").length >= 8;
}

function isValidOtpString(otp) {
  return typeof otp === "string" && /^\d{6}$/.test(otp);
}

function isStrongEnoughPassword(password) {
  // Beginner-friendly minimal rule: 8+ chars
  return typeof password === "string" && password.length >= 8;
}

module.exports = {
  isNonEmptyString,
  isValidEmail,
  isValidPhone,
  isValidOtpString,
  isStrongEnoughPassword
};

