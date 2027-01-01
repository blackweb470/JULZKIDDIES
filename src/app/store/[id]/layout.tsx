import type { Metadata } from "next";
import { getPublicProductById } from "@/lib/db";
import { hydrateProductsFromSupabase } from "@/lib/supabase-products";

const SITE_URL = "https://www.julzkiddies.com";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const numId = Number(id);
  await hydrateProductsFromSupabase();
  const product = Number.isFinite(numId) ? getPublicProductById(numId) : null;

  if (!product) {
    return {
      title: "Product Not Found",
      robots: { index: false, follow: true },
    };
  }

  const priceText =
    product.price_cents > 0
      ? `₦${Math.round(product.price_cents / 100).toLocaleString("en-NG")}`
      : product.price_display;
  const imgUrl = `${SITE_URL}/api/media/${product.image_path}`;
  const desc = `${product.name} (${priceText}) — ${product.category} for ${product.age_group}. ${product.selling_points || product.description || "Order online from Julz Kiddies Store Lagos with Paystack & fast TShip Nigeria delivery."}`;

  return {
    title: `${product.name} (${priceText})`,
    description: desc.slice(0, 160),
    alternates: { canonical: `${SITE_URL}/store/${product.id}` },
    openGraph: {
      type: "website",
      url: `${SITE_URL}/store/${product.id}`,
      title: `${product.name} — ${priceText} | Julz Kiddies Store`,
      description: desc.slice(0, 160),
      images: [{ url: imgUrl, alt: product.name }],
    },
    robots: { index: true, follow: true },
  };
}

export default async function ProductDetailLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const numId = Number(id);
  await hydrateProductsFromSupabase();
  const product = Number.isFinite(numId) ? getPublicProductById(numId) : null;

  const productJsonLd = product
    ? {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "Product",
            "@id": `${SITE_URL}/store/${product.id}#product`,
            name: product.name,
            image: [`${SITE_URL}/api/media/${product.image_path}`],
            description:
              product.description ||
              product.selling_points ||
              `${product.name} from Julz Kiddies Store Lagos.`,
            category: product.category,
            brand: {
              "@type": "Brand",
              name: "Julz Kiddies Store",
            },
            offers: {
              "@type": "Offer",
              url: `${SITE_URL}/store/${product.id}`,
              priceCurrency: "NGN",
              price:
                product.price_cents > 0
                  ? Math.round(product.price_cents / 100)
                  : undefined,
              availability: product.in_stock
                ? "https://schema.org/InStock"
                : "https://schema.org/OutOfStock",
              itemCondition: "https://schema.org/NewCondition",
              seller: {
                "@type": "Organization",
                name: "Julz Kiddies Store",
              },
              shippingDetails: {
                "@type": "OfferShippingDetails",
                shippingRate: {
                  "@type": "MonetaryAmount",
                  value: "3500",
                  currency: "NGN",
                },
                shippingDestination: {
                  "@type": "DefinedRegion",
                  addressCountry: "NG",
                },
                deliveryTime: {
                  "@type": "ShippingDeliveryTime",
                  handlingTime: {
                    "@type": "QuantitativeValue",
                    minValue: 0,
                    maxValue: 1,
                    unitCode: "DAY",
                  },
                  transitTime: {
                    "@type": "QuantitativeValue",
                    minValue: 1,
                    maxValue: 4,
                    unitCode: "DAY",
                  },
                },
              },
              hasMerchantReturnPolicy: {
                "@type": "MerchantReturnPolicy",
                applicableCountry: "NG",
                returnPolicyCategory:
                  "https://schema.org/MerchantReturnFiniteReturnWindow",
                merchantReturnDays: 7,
                returnMethod: "https://schema.org/ReturnByMail",
                returnFees: "https://schema.org/FreeReturn",
              },
            },
          },
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              {
                "@type": "ListItem",
                position: 1,
                name: "Store",
                item: `${SITE_URL}/store`,
              },
              {
                "@type": "ListItem",
                position: 2,
                name: "Shop",
                item: `${SITE_URL}/store/shop`,
              },
              {
                "@type": "ListItem",
                position: 3,
                name: product.name,
                item: `${SITE_URL}/store/${product.id}`,
              },
            ],
          },
        ],
      }
    : null;

  return (
    <>
      {productJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
        />
      )}
      {children}
    </>
  );
}
