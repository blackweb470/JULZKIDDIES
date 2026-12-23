import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createProductReview,
  findStoreOrderByRefOrTracking,
  getPublicProductById,
  listProductReviews,
} from "@/lib/db";

export const dynamic = "force-dynamic";

const ReviewSchema = z.object({
  product_id: z.number().int().positive(),
  order_ref: z.string().trim().max(40).optional().default(""),
  customer_name: z.string().trim().min(2, "Name is required").max(80),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional().default(""),
  body: z.string().trim().min(5, "Please write a short review").max(1000),
});

export async function GET(req: NextRequest) {
  const productIdRaw = req.nextUrl.searchParams.get("product_id");
  const productId = productIdRaw ? Number(productIdRaw) : undefined;
  const reviews = listProductReviews(
    productId && Number.isInteger(productId) && productId > 0 ? productId : undefined,
    50
  ).map((r) => ({
    id: r.id,
    product_id: r.product_id,
    customer_name: r.customer_name,
    rating: r.rating,
    title: r.title,
    body: r.body,
    verified_purchase: r.verified_purchase,
    created_at: r.created_at,
  }));

  const avgRating =
    reviews.length > 0
      ? Number((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1))
      : 0;

  return NextResponse.json({ reviews, avg_rating: avgRating, count: reviews.length });
}

export async function POST(req: NextRequest) {
  try {
    const parsed = ReviewSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid review" },
        { status: 400 }
      );
    }
    const d = parsed.data;
    const product = getPublicProductById(d.product_id);
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    let verified = false;
    if (d.order_ref) {
      const ord = findStoreOrderByRefOrTracking(d.order_ref);
      if (ord && (ord.status === "PAID" || ord.status === "SHIPPED")) {
        verified = true;
      }
    }

    const review = createProductReview({
      product_id: d.product_id,
      order_ref: d.order_ref,
      customer_name: d.customer_name,
      rating: d.rating,
      title: d.title,
      body: d.body,
      verified_purchase: verified,
    });

    return NextResponse.json(
      {
        ok: true,
        review: {
          id: review.id,
          product_id: review.product_id,
          customer_name: review.customer_name,
          rating: review.rating,
          title: review.title,
          body: review.body,
          verified_purchase: review.verified_purchase,
          created_at: review.created_at,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to submit review" },
      { status: 500 }
    );
  }
}
