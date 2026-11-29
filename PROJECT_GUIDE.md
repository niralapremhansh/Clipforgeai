# StepLux Footwear E-Commerce Project Guide

This project is a beginner-friendly premium footwear e-commerce website inspired by modern new-arrivals pages.

## Folder Structure

```text
beginner-footwear-ecommerce/
├── Frontend/
│   ├── index.html
│   ├── login.html
│   ├── signup.html
│   ├── forgot-password.html
│   ├── profile.html
│   ├── cart.html
│   ├── wishlist.html
│   ├── css/
│   │   └── style.css
│   └── js/
│       └── script.js
└── Backend/
    ├── server.js
    ├── package.json
    ├── .env.example
    ├── config/
    │   └── database.js
    ├── controllers/
    │   ├── authController.js
    │   ├── cartController.js
    │   ├── userController.js
    │   └── wishlistController.js
    ├── middleware/
    │   └── authMiddleware.js
    ├── models/
    │   ├── Cart.js
    │   ├── Order.js
    │   ├── User.js
    │   └── Wishlist.js
    └── routes/
        ├── authRoutes.js
        ├── cartRoutes.js
        ├── userRoutes.js
        └── wishlistRoutes.js
```

## What Each Frontend File Does

`Frontend/index.html` is the main shopping page. It has the top announcement bar, sticky header, search, mega menu, mobile menu, hero slider, products, filters, details section, brands, newsletter, and footer.

`Frontend/login.html` shows the login form. It sends email and password to the backend.

`Frontend/signup.html` shows the registration form. It sends full name, email, phone, password, and confirm password to MongoDB through the backend.

`Frontend/forgot-password.html` shows the forgot password email UI.

`Frontend/profile.html` is a protected user profile page. It loads profile data, updates address, changes password, and logs out.

`Frontend/cart.html` shows cart items, quantity update, remove button, order summary, and coupon input.

`Frontend/wishlist.html` shows wishlist products saved for the logged in user.

`Frontend/css/style.css` contains all website styling, responsive design, sticky header, mega menu animation, product cards, auth pages, cart, and mobile layout.

`Frontend/js/script.js` contains product data, live search, recent searches, mega menu logic, mobile menu logic, hero slider, filters, product quick view, cart, wishlist, login, signup, forgot password, profile update, and change password logic.

## What Each Backend File Does

`Backend/server.js` starts Express, connects routes, enables JSON, and runs the API server.

`Backend/config/database.js` connects the project to MongoDB using Mongoose.

`Backend/models/User.js` creates the Users collection with full name, email, phone, password, profile image, address, and timestamps.

`Backend/models/Cart.js` creates the Cart collection with user id, product id, product name, image, price, and quantity.

`Backend/models/Wishlist.js` creates the Wishlist collection with user id and product information.

`Backend/models/Order.js` creates the Orders collection with user id, products, total price, order status, and created date.

`Backend/middleware/authMiddleware.js` checks JWT tokens and protects private routes.

`Backend/controllers/authController.js` handles register, login, logout, forgot password, and reset password.

`Backend/controllers/userController.js` handles profile view, profile update, and password change.

`Backend/controllers/cartController.js` handles cart list, add item, and remove item.

`Backend/controllers/wishlistController.js` handles wishlist list, add item, and remove item.

`Backend/routes/*.js` files connect API endpoint URLs to controller functions.

## MongoDB Collections

Users:
`_id`, `fullName`, `email`, `phone`, `password`, `profileImage`, `address`, `createdAt`, `updatedAt`

Wishlist:
`userId`, `productId`, `productName`, `productImage`, `productPrice`, `createdAt`

Cart:
`userId`, `productId`, `productName`, `productImage`, `productPrice`, `quantity`, `createdAt`

Orders:
`userId`, `products`, `totalPrice`, `orderStatus`, `createdAt`

## API Endpoints

`POST /api/auth/register` creates a new user.

`POST /api/auth/login` logs in a user and returns JWT token.

`POST /api/auth/logout` returns logout success message.

`POST /api/auth/forgot-password` returns demo forgot password message.

`POST /api/auth/reset-password` returns demo reset password message.

`GET /api/user/profile` gets logged in user profile.

`PUT /api/user/profile` updates logged in user profile.

`PUT /api/user/change-password` changes logged in user password.

`GET /api/cart` gets logged in user cart.

`POST /api/cart/add` adds a product to cart.

`DELETE /api/cart/remove` removes a product from cart.

`GET /api/wishlist` gets logged in user wishlist.

`POST /api/wishlist/add` adds a product to wishlist.

`DELETE /api/wishlist/remove` removes a product from wishlist.

## Installation Guide

1. Open terminal in `beginner-footwear-ecommerce/Backend`.
2. Run `npm install`.
3. Copy `.env.example` to `.env`.
4. Start MongoDB on your computer.
5. Run `npm run dev`.
6. Open `Frontend/index.html` in your browser.

## Project Setup Guide

The frontend uses simple HTML, CSS, and JavaScript. The product list is demo data in `Frontend/js/script.js`.

The backend uses Express and MongoDB for authentication, profile, cart, and wishlist.

After signup or login, JWT token is saved in browser localStorage. Protected pages send the token in the `Authorization` header.

## Deployment Guide

Frontend deployment:
Upload the `Frontend` folder to Netlify, Vercel static hosting, GitHub Pages, or any static hosting.

Backend deployment:
Deploy the `Backend` folder to Render, Railway, Cyclic, or a VPS. Add environment variables `PORT`, `MONGO_URI`, and `JWT_SECRET`.

Database deployment:
Use MongoDB Atlas for a cloud database. Replace `MONGO_URI` with the Atlas connection string.

Important:
After backend deployment, update `apiBaseUrl` in `Frontend/js/script.js` from `http://localhost:5000/api` to your deployed backend API URL.
