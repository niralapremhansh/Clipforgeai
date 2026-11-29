// User controller handles profile view and update.

const bcrypt = require("bcryptjs");
const User = require("../models/User");

function getProfile(request, response) {
  // request.user comes from auth middleware.
  response.json(request.user);
}

async function updateProfile(request, response) {
  const { fullName, phone, profileImage, address } = request.body;

  const user = await User.findByIdAndUpdate(
    request.user._id,
    { fullName, phone, profileImage, address },
    { new: true }
  ).select("-password");

  response.json({ message: "Profile updated", user });
}

async function changePassword(request, response) {
  const { oldPassword, newPassword } = request.body;
  const user = await User.findById(request.user._id);

  const isPasswordCorrect = await bcrypt.compare(oldPassword, user.password);
  if (!isPasswordCorrect) {
    return response.status(400).json({ message: "Old password is wrong" });
  }

  user.password = await bcrypt.hash(newPassword, 10);
  await user.save();

  response.json({ message: "Password changed successfully" });
}

module.exports = { getProfile, updateProfile, changePassword };
