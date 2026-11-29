// This file controls the cart page.

const cartItems = document.getElementById("cart-items");
const cartTotal = document.getElementById("cart-total");

function renderCart() {
  // Show every item saved in browser cart.
  const cart = getCart();
  let total = 0;

  cartItems.innerHTML = cart
    .map((item, index) => {
      total += item.price * item.quantity;

      return `
        <div class="cart-row">
          <img src="${item.image}" alt="${item.name}">
          <div>
            <h3>${item.name}</h3>
            <p>₹${item.price}</p>
            <input type="number" min="1" value="${item.quantity}" onchange="updateQuantity(${index}, this.value)">
          </div>
          <button onclick="removeItem(${index})">Remove</button>
        </div>
      `;
    })
    .join("");

  if (cart.length === 0) {
    cartItems.innerHTML = "<p>Your cart is empty.</p>";
  }

  cartTotal.textContent = total;
}

function updateQuantity(index, quantity) {
  // Change quantity of one cart item.
  const cart = getCart();
  cart[index].quantity = Number(quantity);
  saveCart(cart);
  renderCart();
}

function removeItem(index) {
  // Remove one cart item.
  const cart = getCart();
  cart.splice(index, 1);
  saveCart(cart);
  renderCart();
}

renderCart();
