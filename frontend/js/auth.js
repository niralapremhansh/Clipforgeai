// This file controls login and register forms.

const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");
const message = document.getElementById("message");

if (loginForm) {
  // Login form submit event.
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const response = await fetch(`${apiBaseUrl}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: document.getElementById("email").value,
        password: document.getElementById("password").value
      })
    });

    const data = await response.json();
    message.textContent = data.message;

    if (data.token) {
      saveLogin(data.token, data.user);
      window.location.href = "dashboard.html";
    }
  });
}

if (registerForm) {
  // Register form submit event.
  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const response = await fetch(`${apiBaseUrl}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: document.getElementById("name").value,
        email: document.getElementById("email").value,
        password: document.getElementById("password").value
      })
    });

    const data = await response.json();
    message.textContent = data.message;

    if (data.token) {
      saveLogin(data.token, data.user);
      window.location.href = "dashboard.html";
    }
  });
}
