import { Request, Response } from "express";
import { ProductRepository, ProductType } from "../models/productModel";
import { analyzeSentiment, generateAIDescription } from "../utils/helpers";
import { AuthenticatedRequest } from "../middleware/authMiddleware";

export class ProductController {
  static getAllProducts(req: Request, res: Response) {
    try {
      const { category, subcategory, brand, minPrice, maxPrice, rating, search, sortBy } = req.query;
      let products = ProductRepository.getAll().filter((p) => p.status === "approved" || !p.status);

      // Category filter
      if (category) {
        products = products.filter(
          (p) => p.category.toLowerCase() === (category as string).toLowerCase()
        );
      }

      // Subcategory filter
      if (subcategory) {
        products = products.filter(
          (p) => p.subcategory.toLowerCase() === (subcategory as string).toLowerCase()
        );
      }

      // Brand filter
      if (brand) {
        const brands = (brand as string).split(",");
        products = products.filter((p) =>
          brands.some((b) => p.brand.toLowerCase() === b.toLowerCase().trim())
        );
      }

      // Price filters
      if (minPrice) {
        products = products.filter((p) => p.price >= parseFloat(minPrice as string));
      }
      if (maxPrice) {
        products = products.filter((p) => p.price <= parseFloat(maxPrice as string));
      }

      // Rating filter
      if (rating) {
        products = products.filter((p) => p.rating >= parseFloat(rating as string));
      }

      // Search query (name, brand, category, description)
      if (search) {
        const query = (search as string).toLowerCase().trim();
        products = products.filter(
          (p) =>
            p.name.toLowerCase().includes(query) ||
            p.brand.toLowerCase().includes(query) ||
            p.category.toLowerCase().includes(query) ||
            p.description.toLowerCase().includes(query)
        );
      }

      // Sorting
      if (sortBy) {
        switch (sortBy) {
          case "price-asc":
            products.sort((a, b) => a.price - b.price);
            break;
          case "price-desc":
            products.sort((a, b) => b.price - a.price);
            break;
          case "rating":
            products.sort((a, b) => b.rating - a.rating);
            break;
          case "newest":
          default:
            products.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
            break;
        }
      }

      res.status(200).json(products);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static getSuggestions(req: Request, res: Response) {
    try {
      const { q } = req.query;
      if (!q) {
        return res.status(200).json([]);
      }

      const query = (q as string).toLowerCase().trim();
      const products = ProductRepository.getAll().filter((p) => p.status === "approved" || !p.status);
      
      // Extract unique names, brands, categories
      const suggestions = new Set<string>();

      products.forEach((p) => {
        if (p.name.toLowerCase().includes(query)) suggestions.add(p.name);
        if (p.brand.toLowerCase().includes(query)) suggestions.add(p.brand);
        if (p.category.toLowerCase().includes(query)) suggestions.add(p.category);
      });

      res.status(200).json(Array.from(suggestions).slice(0, 8));
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static getProductById(req: Request, res: Response) {
    try {
      const product = ProductRepository.getById(req.params.id);
      if (!product) {
        return res.status(404).json({ message: "Product not found." });
      }
      res.status(200).json(product);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static addReview(req: AuthenticatedRequest, res: Response) {
    try {
      const { rating, comment } = req.body;
      const productId = req.params.id;

      if (!req.user) {
        return res.status(401).json({ message: "Auth required." });
      }

      const product = ProductRepository.getById(productId);
      if (!product) {
        return res.status(404).json({ message: "Product not found." });
      }

      const sentiment = analyzeSentiment(comment);

      const newReview = {
        id: Math.random().toString(36).substring(2, 11),
        userId: req.user.id,
        userName: req.user.email.split("@")[0],
        rating: parseFloat(rating),
        comment,
        sentiment,
        createdAt: new Date().toISOString(),
      };

      product.reviews = product.reviews || [];
      product.reviews.push(newReview);
      product.reviewsCount = product.reviews.length;
      
      // Re-calculate average rating
      const sum = product.reviews.reduce((acc, r) => acc + r.rating, 0);
      product.rating = parseFloat((sum / product.reviews.length).toFixed(1));
      product.ratingAvg = product.rating;
      product.ratingCount = product.reviews.length;

      ProductRepository.save(product);

      res.status(201).json({ message: "Review posted successfully.", review: newReview, averageRating: product.rating });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static addQuestion(req: AuthenticatedRequest, res: Response) {
    try {
      const { question } = req.body;
      const productId = req.params.id;

      if (!req.user) {
        return res.status(401).json({ message: "Auth required." });
      }

      const product = ProductRepository.getById(productId);
      if (!product) {
        return res.status(404).json({ message: "Product not found." });
      }

      const newQna = {
        id: Math.random().toString(36).substring(2, 11),
        question,
        askedBy: req.user.email.split("@")[0],
        createdAt: new Date().toISOString(),
      };

      product.qna = product.qna || [];
      product.qna.push(newQna);

      ProductRepository.save(product);

      res.status(201).json({ message: "Question submitted successfully.", qna: newQna });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static answerQuestion(req: AuthenticatedRequest, res: Response) {
    try {
      const { answer } = req.body;
      const { id: productId, qnaId } = req.params;

      const product = ProductRepository.getById(productId);
      if (!product) {
        return res.status(404).json({ message: "Product not found." });
      }

      const item = product.qna.find((q) => q.id === qnaId);
      if (!item) {
        return res.status(404).json({ message: "Question not found." });
      }

      item.answer = answer;
      item.answeredBy = req.user?.role === "seller" ? "Seller (Verified)" : "Admin Staff";
      
      ProductRepository.save(product);

      res.status(200).json({ message: "Question answered.", qna: item });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static generateDescription(req: Request, res: Response) {
    try {
      const { name, brand, category } = req.body;
      if (!name || !brand || !category) {
        return res.status(400).json({ message: "Name, brand, and category are required." });
      }

      const desc = generateAIDescription(name, brand, category);
      res.status(200).json({ description: desc });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static compareProducts(req: Request, res: Response) {
    try {
      const { ids } = req.query;
      if (!ids) {
        return res.status(400).json({ message: "Product IDs are required." });
      }

      const idList = (ids as string).split(",");
      const products = idList.map((id) => ProductRepository.getById(id)).filter(Boolean);

      res.status(200).json(products);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }
}
