import { NextRequest, NextResponse } from "next/server";
import { getPublicStorePayload } from "@/lib/db";

export const dynamic = "force-dynamic";

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function csvCell(val: string): string {
  return `"${String(val || "").replace(/"/g, '""')}"`;
}

function mapAgeGroup(ageGroup: string): string {
  if (ageGroup === "BABY") return "infant";
  if (ageGroup === "TODDLER") return "toddler";
  return "kids";
}

function mapGender(gender: string): string {
  if (gender === "BOYS") return "male";
  if (gender === "GIRLS") return "female";
  return "unisex";
}

export async function GET(req: NextRequest) {
  const format = (req.nextUrl.searchParams.get("format") || "xml").toLowerCase();
  const payload = getPublicStorePayload();
  const origin = req.nextUrl.origin;
  const currency = payload.brand.currency || "NGN";
  const brandName = payload.brand.brand_name || "Julz Kiddies";

  if (format === "csv") {
    const header = [
      "id",
      "title",
      "description",
      "availability",
      "condition",
      "price",
      "link",
      "image_link",
      "brand",
      "age_group",
      "gender",
      "product_type",
    ].join(",");

    const rows = payload.products.map((p) => {
      const priceStr = `${(p.price_cents / 100).toFixed(2)} ${currency}`;
      return [
        csvCell(`julz_${p.id}`),
        csvCell(p.name),
        csvCell(p.description || p.selling_points || `${p.name} from ${brandName}`),
        csvCell(p.in_stock ? "in stock" : "out of stock"),
        csvCell("new"),
        csvCell(priceStr),
        csvCell(`${origin}/store/${p.id}`),
        csvCell(`${origin}/api/media/${p.image_path}`),
        csvCell(brandName),
        csvCell(mapAgeGroup(p.age_group)),
        csvCell(mapGender(p.gender)),
        csvCell(`Kids > ${p.category}`),
      ].join(",");
    });

    return new NextResponse([header, ...rows].join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'inline; filename="julz-kiddies-meta-catalog.csv"',
      },
    });
  }

  // Default: Meta Commerce Manager / Advantage+ Shopping RSS 2.0 XML
  const itemsXml = payload.products
    .map((p) => {
      const priceStr = `${(p.price_cents / 100).toFixed(2)} ${currency}`;
      const desc = p.description || p.selling_points || `${p.name} — Stylish kids fashion without breaking the bank.`;
      return `    <item>
      <g:id>${escapeXml(`julz_${p.id}`)}</g:id>
      <g:title>${escapeXml(p.name)}</g:title>
      <g:description>${escapeXml(desc)}</g:description>
      <g:link>${escapeXml(`${origin}/store/${p.id}`)}</g:link>
      <g:image_link>${escapeXml(`${origin}/api/media/${p.image_path}`)}</g:image_link>
      <g:brand>${escapeXml(brandName)}</g:brand>
      <g:condition>new</g:condition>
      <g:availability>${p.in_stock ? "in stock" : "out of stock"}</g:availability>
      <g:price>${escapeXml(priceStr)}</g:price>
      <g:age_group>${mapAgeGroup(p.age_group)}</g:age_group>
      <g:gender>${mapGender(p.gender)}</g:gender>
      <g:product_type>${escapeXml(`Kids > ${p.category}`)}</g:product_type>
    </item>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0">
  <channel>
    <title>${escapeXml(brandName)} Product Catalog</title>
    <link>${escapeXml(`${origin}/store`)}</link>
    <description>${escapeXml(payload.brand.brand_description)}</description>
${itemsXml}
  </channel>
</rss>`;

  return new NextResponse(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
    },
  });
}
