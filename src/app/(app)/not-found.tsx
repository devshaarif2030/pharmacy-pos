import { ButtonLink } from "@/components/ui";
export default function NotFound() {
  return (
    <div className="py-20 text-center">
      <h1 className="text-xl font-semibold">Not found</h1>
      <p className="mt-2 text-sm text-muted">This item may have been removed.</p>
      <div className="mt-6"><ButtonLink href="/stock">Back to stock</ButtonLink></div>
    </div>
  );
}
