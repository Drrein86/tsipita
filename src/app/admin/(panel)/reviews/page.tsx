import { ReviewsManager } from "@/components/admin/reviews-manager";
import { listReviews } from "@/lib/store";

export default async function AdminReviewsPage() {
  const reviews = await listReviews();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-bone text-4xl leading-none">ביקורות</h1>
        <p className="text-ash mt-2">ביקורות אמיתיות בלבד, בהסכמת הלקוח.</p>
      </div>

      <ReviewsManager reviews={reviews} />
    </div>
  );
}
